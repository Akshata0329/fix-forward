import mongoose from 'mongoose'

const civicKnowledgeEmbeddingSchema = new mongoose.Schema(
  {
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CivicKnowledgeDocument',
      required: true,
    },
    chunk: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CivicKnowledgeChunk',
      required: true,
    },
    model: {
      type: String,
      required: true,
      trim: true,
    },
    vector: {
      type: [Number],
      required: true,
      select: false,
      validate: {
        validator(vector) {
          return Array.isArray(vector) && vector.length > 0 && vector.every(Number.isFinite)
        },
        message: 'Embedding vector must contain finite numeric values.',
      },
    },
  },
  { timestamps: true },
)

civicKnowledgeEmbeddingSchema.index({ chunk: 1, model: 1 }, { unique: true })
civicKnowledgeEmbeddingSchema.index({ document: 1, model: 1 })
civicKnowledgeEmbeddingSchema.index({ model: 1 })

const CivicKnowledgeEmbedding =
  mongoose.models.CivicKnowledgeEmbedding ||
  mongoose.model('CivicKnowledgeEmbedding', civicKnowledgeEmbeddingSchema)

export default CivicKnowledgeEmbedding
