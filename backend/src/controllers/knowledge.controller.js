import { civicKnowledgeService as defaultCivicKnowledgeService } from '../services/knowledge/civicKnowledge.service.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export function createKnowledgeController(service = defaultCivicKnowledgeService) {
  return {
    getStatus: asyncHandler(async (_req, res) => {
      const status = await service.getStatus()
      res.status(200).json({ success: true, data: status })
    }),

    ask: asyncHandler(async (req, res) => {
      const result = await service.askDirect(req.body)
      res.status(200).json({ success: true, data: result })
    }),

    listDocuments: asyncHandler(async (_req, res) => {
      const documents = await service.listDocuments()
      res.status(200).json({ success: true, data: { documents } })
    }),

    ingestDocument: asyncHandler(async (req, res) => {
      const document = await service.ingestDocument({
        ...req.civicDocumentInput,
        buffer: req.file.buffer,
        mimetype: req.file.mimetype,
        originalName: req.file.originalname,
        uploadedBy: req.user.id,
      })
      res.status(201).json({ success: true, message: 'Civic knowledge document ingested.', data: { document } })
    }),

    deleteDocument: asyncHandler(async (req, res) => {
      const result = await service.deleteDocument(req.params.id)
      res.status(200).json({ success: true, message: 'Civic knowledge document deleted.', data: result })
    }),
  }
}

const defaultController = createKnowledgeController()

export const {
  getStatus,
  ask,
  listDocuments,
  ingestDocument,
  deleteDocument,
} = defaultController
