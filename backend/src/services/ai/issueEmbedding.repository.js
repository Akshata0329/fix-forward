import IssueEmbedding from '../../models/IssueEmbedding.js'

export const defaultIssueEmbeddingRepository = {
  async findByIssueIds(issueIds, model) {
    const records = await IssueEmbedding.find({
      issue: { $in: issueIds },
      model,
    })
      .select('issue model contentHash +vector')
      .lean()
      .exec()

    return records.map((record) => ({
      issueId: String(record.issue),
      model: record.model,
      contentHash: record.contentHash,
      vector: record.vector,
    }))
  },

  async upsertMany(entries) {
    if (entries.length === 0) return
    await IssueEmbedding.bulkWrite(
      entries.map((entry) => ({
        updateOne: {
          filter: { issue: entry.issueId, model: entry.model },
          update: {
            $set: {
              issue: entry.issueId,
              model: entry.model,
              contentHash: entry.contentHash,
              vector: entry.vector,
            },
          },
          upsert: true,
        },
      })),
      { ordered: true },
    )
  },

  async deleteByIssueId(issueId) {
    await IssueEmbedding.deleteMany({ issue: issueId }).exec()
  },
}
