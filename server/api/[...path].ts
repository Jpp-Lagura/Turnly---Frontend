import {
  createCollectionItem,
  deleteCollectionItem,
  getCollectionItem,
  isValidCollectionName,
  listCollection,
  patchCollectionItem,
  replaceCollectionItem,
} from '../utils/jsonDb'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store, no-cache, must-revalidate')

  const rawPath = String(getRouterParam(event, 'path') || '').replace(/^\/+|\/+$/g, '')
  const segments = rawPath ? rawPath.split('/').filter(Boolean) : []

  if (segments.length < 1 || segments.length > 2) {
    throw createError({ statusCode: 404, statusMessage: 'Resource not found' })
  }

  const [collection, id] = segments
  if (!isValidCollectionName(collection)) {
    throw createError({ statusCode: 404, statusMessage: 'Collection not found' })
  }

  const method = event.method.toUpperCase()

  if (method === 'GET' && !id) {
    const query = getQuery(event)
    const rows = await listCollection(collection, query)
    if (!rows) throw createError({ statusCode: 404, statusMessage: 'Collection not found' })
    return rows
  }

  if (method === 'GET' && id) {
    const item = await getCollectionItem(collection, id)
    if (!item) throw createError({ statusCode: 404, statusMessage: 'Record not found' })
    return item
  }

  if (method === 'POST' && !id) {
    const body = (await readBody(event)) || {}
    const created = await createCollectionItem(collection, body)
    if (!created) throw createError({ statusCode: 404, statusMessage: 'Collection not found' })
    setResponseStatus(event, 201)
    return created
  }

  if (method === 'PATCH' && id) {
    const body = (await readBody(event)) || {}
    const updated = await patchCollectionItem(collection, id, body)
    if (!updated) throw createError({ statusCode: 404, statusMessage: 'Record not found' })
    return updated
  }

  if (method === 'PUT' && id) {
    const body = (await readBody(event)) || {}
    const replaced = await replaceCollectionItem(collection, id, body)
    if (!replaced) throw createError({ statusCode: 404, statusMessage: 'Record not found' })
    return replaced
  }

  if (method === 'DELETE' && id) {
    const removed = await deleteCollectionItem(collection, id)
    if (!removed) throw createError({ statusCode: 404, statusMessage: 'Record not found' })
    return removed
  }

  throw createError({ statusCode: 405, statusMessage: 'Method not allowed' })
})
