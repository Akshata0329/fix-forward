import mongoose from 'mongoose'

const civicKnowledgeDocumentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 200,
    },
    sourceUrl: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
      validate: {
        validator(value) {
          try {
            return ['http:', 'https:'].includes(new URL(value).protocol)
          } catch {
            return false
          }
        },
        message: 'Source URL must be a valid HTTP or HTTPS URL.',
      },
    },
    fileType: {
      type: String,
      enum: ['pdf', 'text'],
      required: true,
    },
    authority: {
      type: String,
      enum: ['verified_official', 'unverified'],
      required: true,
      default: 'unverified',
    },
    publiclyApproved: {
      type: Boolean,
      required: true,
      default: false,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    contentHash: {
      type: String,
      required: true,
      unique: true,
    },
    pageCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    chunkCount: {
      type: Number,
      min: 0,
      required: true,
    },
  },
  { timestamps: true },
)

civicKnowledgeDocumentSchema.index({ createdAt: -1 })
civicKnowledgeDocumentSchema.set('toJSON', {
  transform(_doc, ret) {
    ret.id = ret._id.toString()
    delete ret._id
    delete ret.__v
    return ret
  },
})

const CivicKnowledgeDocument =
  mongoose.models.CivicKnowledgeDocument ||
  mongoose.model('CivicKnowledgeDocument', civicKnowledgeDocumentSchema)

export default CivicKnowledgeDocument
