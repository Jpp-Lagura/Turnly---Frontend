export function apiFetch(resource, options = {}) {
  const path = String(resource).replace(/^\/+/, '')
  const apiBase = (useRuntimeConfig().public.apiBase || '/api').replace(/\/+$/, '')

  return $fetch(`${apiBase}/${path}`, options)
}
