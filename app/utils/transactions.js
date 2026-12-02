import { apiFetch } from '~/utils/api'

export function capitalizeRole(role) {
  const val = String(role || '').trim().toLowerCase()
  if (!val) return ''
  return val.charAt(0).toUpperCase() + val.slice(1)
}

export function detectDeviceLabel() {
  if (typeof navigator === 'undefined') return 'Web Workspace'
  const ua = navigator.userAgent || ''
  const browser = ua.includes('Edg/')
    ? 'Edge'
    : ua.includes('Chrome/')
      ? 'Chrome'
      : ua.includes('Firefox/')
        ? 'Firefox'
        : ua.includes('Safari/')
          ? 'Safari'
          : 'Browser'
  const os = ua.includes('Windows')
    ? 'Windows'
    : ua.includes('Mac OS')
      ? 'macOS'
      : ua.includes('Android')
        ? 'Android'
        : ua.includes('iPhone') || ua.includes('iPad')
          ? 'iOS'
          : ua.includes('Linux')
            ? 'Linux'
            : 'Web'
  return `${browser} · ${os}`
}

/**
 * Persists a dynamic audit/activity transaction record to `/api/transactions`.
 * Errors are swallowed so logging never blocks the primary user flow.
 */
export async function recordTransaction({
  type,
  actor,
  actorRole = '',
  actorEmail = '',
  userId = null,
  description = '',
  status = 'Success',
  course = null,
  device = '',
  ip = '127.0.0.1',
  timeline = [],
} = {}) {
  const now = Date.now()
  const nowIso = new Date(now).toISOString()
  const resolvedActor = actor || 'System'
  const steps = Array.isArray(timeline) && timeline.length
    ? timeline.map((step, idx) => ({
        id: step.id || `ev-${idx + 1}`,
        time: step.time || new Date(now + idx * 1000).toISOString(),
        title: step.title || type || 'Activity',
        detail: step.detail || description || '',
        actor: step.actor || resolvedActor,
        status: step.status || status,
      }))
    : [
        {
          id: 'ev-1',
          time: nowIso,
          title: type || 'Activity',
          detail: description || type || '',
          actor: resolvedActor,
          status,
        },
      ]

  const payload = {
    id: `ACT-${String(now).slice(-6)}${Math.floor(Math.random() * 90 + 10)}`,
    time: nowIso,
    type: type || 'Activity',
    actor: resolvedActor,
    actorRole,
    actorEmail,
    userId,
    description: description || type || '',
    activityCount: steps.length,
    status,
    course,
    device: device || detectDeviceLabel(),
    ip,
    timeline: steps,
  }

  return apiFetch('transactions', {
    method: 'POST',
    body: payload,
  }).catch(() => null)
}
