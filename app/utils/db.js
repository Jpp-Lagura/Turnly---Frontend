import { apiFetch } from '~/utils/api'

export function ensureArray(value, label) {
  if (!Array.isArray(value)) {
    throw new TypeError(`The ${label} API response must be an array.`)
  }
  return value
}

export async function fetchTables(names) {
  const results = await Promise.all(names.map((name) => apiFetch(name)))
  const out = {}
  names.forEach((name, idx) => {
    out[name] = ensureArray(results[idx], name)
  })
  return out
}

export function facultyDisplayName(f) {
  if (!f) return ''
  return [f.title, f.name].filter(Boolean).join(' ').trim()
}

export function initialsOf(name) {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || '?'
}

export function formatDueLabel(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return `${date} · ${time}`
}

export function formatShortDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return `${date} · ${time}`
}

export function formatFullDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return `${date} · ${time}`
}

export function toInstructorSubmissionStatus(status) {
  if (status === 'graded') return 'graded'
  if (['submitted', 'late', 'needs-revision'].includes(status)) return 'needs-review'
  return 'missing'
}

export function resolveStudentRecord(students, userId) {
  if (userId == null) return null
  const key = String(userId)
  return students.find((s) => String(s.userId) === key || String(s.id) === key) ?? null
}

export function resolveInstructorFacultyIds(authUser, faculty = []) {
  if (authUser?.id == null) return new Set()
  return new Set(
    faculty.filter((f) => String(f.userId) === String(authUser.id)).map((f) => String(f.id))
  )
}

export function filterInstructorCourses(courses, authUser, faculty = []) {
  const facIds = resolveInstructorFacultyIds(authUser, faculty)
  if (!facIds.size) return courses
  return courses.filter((c) => facIds.has(String(c.facultyId)))
}

export function pickInstructorCourse(courses, authUser, faculty = []) {
  const active = courses.filter((c) => !c.archived)
  const owned = filterInstructorCourses(active, authUser, faculty)
  if (owned.length) return owned.find((c) => c.section) ?? owned[0]
  return active.find((c) => c.section) ?? active[0] ?? courses[0] ?? null
}

export function formatCourseBanner(course, enrolledCount = 0) {
  if (!course) {
    return { id: null, code: '', title: '', term: '', section: '', students: 0 }
  }
  const section = course.section
    ? (String(course.section).toLowerCase().startsWith('section') ? course.section : `Section ${course.section}`)
    : 'Section A'
  return {
    id: course.id,
    code: course.code,
    title: course.name,
    term: course.semester || 'Fall 2026',
    section,
    students: enrolledCount
  }
}

export function pickFeedback(feedbackList, submissionId, preferredSource) {
  const matches = feedbackList.filter((f) => String(f.submissionId) === String(submissionId))
  if (!matches.length) return null
  return matches.find((f) => f.source === preferredSource) ?? matches[0]
}

export function nextAutoId(list = [], prefix = '', padLength = 0) {
  const rows = Array.isArray(list) ? list : []
  const existing = new Set(rows.map((item) => String(item?.id ?? '')))
  let max = 0
  const pattern = prefix ? new RegExp(`^${prefix}(\\d+)$`) : /^(\d+)$/

  for (const item of rows) {
    const match = String(item?.id ?? '').trim().match(pattern)
    if (!match) continue
    const num = Number(match[1])
    if (Number.isSafeInteger(num) && num < 1e9 && num > max) {
      max = num
    }
  }

  let next = max + 1
  const format = (n) => prefix + (padLength > 0 ? String(n).padStart(padLength, '0') : String(n))
  while (existing.has(format(next))) next += 1
  return format(next)
}
