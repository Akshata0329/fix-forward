import mongoose from 'mongoose'

export const ISSUE_CATEGORIES = [
  'Road Damage',
  'Public Lighting',
  'Cleanliness',
  'Water & Drainage',
  'Public Safety',
  'Parks & Trees',
  'Other',
]

export const ISSUE_STATUSES = [
  'reported',
  'under_review',
  'assigned',
  'in_progress',
  'resolved',
  'reopened',
]

export const ISSUE_PRIORITIES = ['low', 'medium', 'high', 'critical']

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator(coords) {
          return (
            Array.isArray(coords) &&
            coords.length === 2 &&
            Number.isFinite(coords[0]) &&
            Number.isFinite(coords[1]) &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90
          )
        },
        message: 'Location coordinates must be [longitude, latitude] within valid bounds.',
      },
    },
  },
  { _id: false },
)

const imageAssetSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String, trim: true, default: '' },
    caption: { type: String, trim: true, maxlength: 200, default: '' },
  },
  { _id: false },
)

const resolutionAiAssessmentSchema = new mongoose.Schema(
  {
    outcome: {
      type: String,
      enum: ['likely_resolved', 'potentially_unresolved', 'inconclusive'],
      required: true,
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      required: true,
    },
    reasoning: {
      type: String,
      required: true,
      maxlength: 1600,
    },
    addressedAspects: {
      type: [String],
      default: [],
      validate: (items) => items.length <= 5,
    },
    missingOrContradictoryEvidence: {
      type: [String],
      default: [],
      validate: (items) => items.length <= 5,
    },
    limitations: {
      type: [String],
      default: [],
      validate: (items) => items.length <= 5,
    },
    imageAnalysisPerformed: {
      type: Boolean,
      required: true,
    },
    analyzedAt: {
      type: Date,
      required: true,
    },
    analyzedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { _id: false },
)

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ISSUE_STATUSES,
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
)

const resolutionEvidenceSchema = new mongoose.Schema(
  {
    images: {
      type: [imageAssetSchema],
      default: [],
    },
    url: { type: String, trim: true, default: '' },
    publicId: { type: String, trim: true, default: '' },
    note: { type: String, trim: true, maxlength: 500, default: '' },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
    reviewStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      required: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    aiAssessment: {
      type: resolutionAiAssessmentSchema,
      default: null,
    },
  },
)

const issueSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [140, 'Title cannot exceed 140 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [15, 'Description must be at least 15 characters'],
      maxlength: [3000, 'Description cannot exceed 3000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: ISSUE_CATEGORIES,
        message: 'Invalid issue category',
      },
      index: true,
    },
    location: {
      type: geoPointSchema,
      default: undefined,
    },
    address: {
      type: String,
      required: [true, 'Address or landmark is required'],
      trim: true,
      minlength: [3, 'Address must be at least 3 characters'],
      maxlength: [240, 'Address cannot exceed 240 characters'],
    },
    images: {
      type: [imageAssetSchema],
      default: [],
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ISSUE_STATUSES,
      default: 'reported',
      index: true,
    },
    priority: {
      type: String,
      enum: ISSUE_PRIORITIES,
      default: 'medium',
      index: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    department: {
      type: String,
      trim: true,
      maxlength: [100, 'Department cannot exceed 100 characters'],
      default: '',
    },
    supporters: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: [],
    },
    resolutionEvidence: {
      type: [resolutionEvidenceSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString()
        delete ret._id
        delete ret.__v
        return ret
      },
    },
  },
)

issueSchema.index({ location: '2dsphere' }, { sparse: true })
issueSchema.index({ title: 'text', description: 'text', address: 'text', category: 'text' })
issueSchema.index({ status: 1, category: 1, createdAt: -1 })

const Issue = mongoose.models.Issue || mongoose.model('Issue', issueSchema)

export default Issue
