import mongoose from 'mongoose'

const civicKnowledgeChunkSchema = new mongoose.Schema(
  {
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CivicKnowledgeDocument',
      required: true,
      index: true,
    },
    chunkIndex: {
      type: Number,
      required: true,
      min: 0,
    },
    pageNumber: {
      type: Number,
      min: 1,
      default: null,
    },
    content: {
      type: String,
      required: true,
      minlength: 1,
      maxlength: 1600,
    },
  },
  { timestamps: true },
)

civicKnowledgeChunkSchema.index({ document: 1, chunkIndex: 1 }, { unique: true })

const CivicKnowledgeChunk =
  mongoose.models.CivicKnowledgeChunk ||
  mongoose.model('CivicKnowledgeChunk', civicKnowledgeChunkSchema)

export default CivicKnowledgeChunk
