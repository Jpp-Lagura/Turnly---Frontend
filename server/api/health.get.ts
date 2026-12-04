import { getDbSummary } from '../utils/jsonDb'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const { collections, persistence } = await getDbSummary()
  return {
    ok: true,
    status: 'ok',
    service: 'turnly',
    collections: collections.length,
    persistence,
    timestamp: new Date().toISOString(),
  }
})
