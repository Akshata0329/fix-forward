import mongoose from 'mongoose'

const issueEmbeddingSchema = new mongoose.Schema(
  {
    issue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Issue',
      required: true,
    },
    model: {
      type: String,
      required: true,
      trim: true,
    },
    contentHash: {
      type: String,
      required: true,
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

issueEmbeddingSchema.index({ issue: 1, model: 1 }, { unique: true })

const IssueEmbedding =
  mongoose.models.IssueEmbedding || mongoose.model('IssueEmbedding', issueEmbeddingSchema)

export default IssueEmbedding
