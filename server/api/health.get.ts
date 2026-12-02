import { getDbSummary } from '../utils/jsonDb'

export default defineEventHandler(async () => {
  const { collections } = await getDbSummary()
  return {
    ok: true,
    status: 'ok',
    collections: collections.length,
    timestamp: new Date().toISOString(),
  }
})
