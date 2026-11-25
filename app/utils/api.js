export function apiFetch(resource, options) {
  return $fetch(`/api/${resource}`, options)
}
