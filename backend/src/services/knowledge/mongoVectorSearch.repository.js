import mongoose from 'mongoose'
import ApiError from '../../utils/ApiError.js'
import { env } from '../../config/env.js'
import CivicKnowledgeDocument from '../../models/CivicKnowledgeDocument.js'
import CivicKnowledgeChunk from '../../models/CivicKnowledgeChunk.js'
import CivicKnowledgeEmbedding from '../../models/CivicKnowledgeEmbedding.js'
import { cosineSimilarity } from './vectorMath.js'

const MAX_LOCAL_VECTOR_SCAN = 5000

function ensureDatabaseConnected() {
  if (mongoose.connection.readyState !== 1) {
    throw new ApiError(503, 'Civic Knowledge storage is unavailable. Configure MONGODB_URI and connect MongoDB.')
  }
}

function serializeSearchResult(entry, chunk, document) {
  return {
    chunkId: String(chunk._id),
    content: chunk.content,
    pageNumber: chunk.pageNumber ?? null,
    score: entry.score,
    source: {
      id: String(document._id),
      title: document.title,
      sourceUrl: document.sourceUrl,
      authority: document.authority,
      verifiedAt: document.verifiedAt || null,
    },
  }
}

export function createMongoVectorSearchRepository({
  documentModel = CivicKnowledgeDocument,
  chunkModel = CivicKnowledgeChunk,
  embeddingModel = CivicKnowledgeEmbedding,
  atlasVectorIndex = env.knowledge.atlasVectorIndex,
  maxLocalScan = MAX_LOCAL_VECTOR_SCAN,
} = {}) {
  async function attachMetadata(matches) {
    const chunkIds = matches.map((match) => match.chunkId)
    const chunks = await chunkModel.find({ _id: { $in: chunkIds } })
      .select('document content pageNumber')
      .lean()
      .exec()
    const chunkById = new Map(chunks.map((chunk) => [String(chunk._id), chunk]))
    if (chunkById.size !== chunkIds.length) {
      throw new ApiError(500, 'A knowledge embedding references a missing document chunk.')
    }

    const documentIds = [...new Set(chunks.map((chunk) => String(chunk.document)))]
    const documents = await documentModel.find({ _id: { $in: documentIds } })
      .select('title sourceUrl authority verifiedAt')
      .lean()
      .exec()
    const documentById = new Map(documents.map((document) => [String(document._id), document]))

    return matches.map((match) => {
      const chunk = chunkById.get(match.chunkId)
      const document = documentById.get(String(chunk.document))
      if (!document) {
        throw new ApiError(500, 'A knowledge chunk references a missing source document.')
      }
      return serializeSearchResult(match, chunk, document)
    })
  }

  async function searchWithAtlas(queryVector, { model, limit }) {
    const records = await embeddingModel.aggregate([
      {
        $vectorSearch: {
          index: atlasVectorIndex,
          path: 'vector',
          queryVector,
          numCandidates: Math.max(limit * 20, 100),
          limit,
          filter: { model },
        },
      },
      {
        $project: {
          chunk: 1,
          score: { $meta: 'vectorSearchScore' },
        },
      },
      {
        $lookup: {
          from: chunkModel.collection.name,
          localField: 'chunk',
          foreignField: '_id',
          as: 'chunkData',
        },
      },
      { $unwind: { path: '$chunkData', preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: documentModel.collection.name,
          localField: 'chunkData.document',
          foreignField: '_id',
          as: 'documentData',
        },
      },
      { $unwind: { path: '$documentData', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          chunkId: '$chunkData._id',
          content: '$chunkData.content',
          pageNumber: '$chunkData.pageNumber',
          score: 1,
          source: {
            id: '$documentData._id',
            title: '$documentData.title',
            sourceUrl: '$documentData.sourceUrl',
            authority: '$documentData.authority',
            verifiedAt: '$documentData.verifiedAt',
          },
        },
      },
    ]).exec()

    return records.map((record) => {
      if (!record.chunkId || !record.source?.id) {
        throw new ApiError(500, 'A vector-search result references missing civic source data.')
      }
      return {
        chunkId: String(record.chunkId),
        content: record.content,
        pageNumber: record.pageNumber ?? null,
        score: record.score,
        source: {
          ...record.source,
          id: String(record.source.id),
          verifiedAt: record.source.verifiedAt || null,
        },
      }
    })
  }

  async function searchLocally(queryVector, { model, limit, minimumScore }) {
    const vectors = await embeddingModel.find({ model })
      .select('document chunk model +vector')
      .limit(maxLocalScan + 1)
      .lean()
      .exec()

    if (vectors.length > maxLocalScan) {
      throw new ApiError(
        503,
        'The local knowledge vector scan limit was exceeded. Configure an Atlas Vector Search index to scale retrieval.',
      )
    }

    const matches = vectors
      .map((entry) => ({
        chunkId: String(entry.chunk),
        score: cosineSimilarity(queryVector, entry.vector),
      }))
      .filter((entry) => entry.score >= minimumScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)

    return attachMetadata(matches)
  }

  return {
    mode: atlasVectorIndex ? 'atlas_vector_search' : 'bounded_mongo_cosine',
    async upsertMany(entries) {
      ensureDatabaseConnected()
      if (entries.length === 0) return
      await embeddingModel.bulkWrite(
        entries.map((entry) => ({
          updateOne: {
            filter: { chunk: entry.chunkId, model: entry.model },
            update: {
              $set: {
                document: entry.documentId,
                chunk: entry.chunkId,
                model: entry.model,
                vector: entry.vector,
              },
            },
            upsert: true,
          },
        })),
        { ordered: true },
      )
    },
    async deleteByDocumentId(documentId) {
      ensureDatabaseConnected()
      await embeddingModel.deleteMany({ document: documentId }).exec()
    },
    async search(queryVector, { model, limit = 5, minimumScore = 0.35 }) {
      ensureDatabaseConnected()
      if (!Array.isArray(queryVector) || queryVector.length === 0) {
        throw new ApiError(502, 'The AI provider returned an invalid question embedding.')
      }
      const options = { model, limit: Math.min(Math.max(limit, 1), 10), minimumScore }
      const results = atlasVectorIndex
        ? await searchWithAtlas(queryVector, options)
        : await searchLocally(queryVector, options)
      return atlasVectorIndex
        ? results.filter((result) => result.score >= minimumScore)
        : results
    },
  }
}

export const defaultCivicVectorSearchRepository = createMongoVectorSearchRepository()
