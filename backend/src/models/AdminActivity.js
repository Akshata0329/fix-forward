import mongoose from 'mongoose'

export const ADMIN_ACTIVITY_ACTIONS = [
  'assignment',
  'status_change',
  'admin_note',
  'resolution_update',
  'resolution_assessment',
]

const adminActivitySchema = new mongoose.Schema(
  {
    issue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Issue',
      required: true,
      index: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      enum: ADMIN_ACTIVITY_ACTIONS,
      required: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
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

adminActivitySchema.index({ createdAt: -1 })

const AdminActivity =
  mongoose.models.AdminActivity || mongoose.model('AdminActivity', adminActivitySchema)

export default AdminActivity
