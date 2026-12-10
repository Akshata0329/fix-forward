import mongoose from 'mongoose'
import ApiError from '../../utils/ApiError.js'
import CivicKnowledgeDocument from '../../models/CivicKnowledgeDocument.js'
import CivicKnowledgeChunk from '../../models/CivicKnowledgeChunk.js'

function ensureDatabaseConnected() {
  if (mongoose.connection.readyState !== 1) {
    throw new ApiError(503, 'Civic Knowledge storage is unavailable. Configure MONGODB_URI and connect MongoDB.')
  }
}

function serializeDocument(document) {
  const serializePerson = (person) => {
    if (!person) return null
    return {
      id: String(person._id || person),
      name: typeof person.name === 'string' ? person.name : null,
    }
  }

  return {
    id: String(document._id || document.id),
    title: document.title,
    sourceUrl: document.sourceUrl,
    fileType: document.fileType,
    authority: document.authority,
    publiclyApproved: document.publiclyApproved === true,
    uploadedBy: serializePerson(document.uploadedBy),
    verifiedBy: serializePerson(document.verifiedBy),
    verifiedAt: document.verifiedAt || null,
    pageCount: document.pageCount || 0,
    chunkCount: document.chunkCount || 0,
    createdAt: document.createdAt,
  }
}

export const defaultCivicDocumentRepository = {
  async createDocument(data) {
    ensureDatabaseConnected()
    const document = await CivicKnowledgeDocument.create(data)
    return serializeDocument(document)
  },

  async createChunks(documentId, chunks) {
    ensureDatabaseConnected()
    if (chunks.length === 0) return []
    const records = await CivicKnowledgeChunk.insertMany(
      chunks.map((chunk) => ({ ...chunk, document: documentId })),
      { ordered: true },
    )
    return records.map((record) => ({
      id: String(record._id),
      documentId: String(record.document),
      chunkIndex: record.chunkIndex,
      pageNumber: record.pageNumber ?? null,
      content: record.content,
    }))
  },

  async listDocuments(limit = 100) {
    ensureDatabaseConnected()
    const documents = await CivicKnowledgeDocument.find({})
      .sort({ createdAt: -1 })
      .limit(Math.min(Math.max(limit, 1), 100))
      .populate('uploadedBy', 'name')
      .populate('verifiedBy', 'name')
      .lean()
      .exec()
    return documents.map(serializeDocument)
  },

  async countDocuments() {
    ensureDatabaseConnected()
    return CivicKnowledgeDocument.countDocuments({})
  },

  async findDocumentById(documentId) {
    ensureDatabaseConnected()
    const document = await CivicKnowledgeDocument.findById(documentId).lean().exec()
    return document ? serializeDocument(document) : null
  },

  async findByContentHash(contentHash) {
    ensureDatabaseConnected()
    const document = await CivicKnowledgeDocument.findOne({ contentHash }).lean().exec()
    return document ? serializeDocument(document) : null
  },

  async deleteDocumentAndChunks(documentId) {
    ensureDatabaseConnected()
    const document = await CivicKnowledgeDocument.findById(documentId).exec()
    if (!document) return false
    await CivicKnowledgeChunk.deleteMany({ document: documentId }).exec()
    await document.deleteOne()
    return true
  },
}
