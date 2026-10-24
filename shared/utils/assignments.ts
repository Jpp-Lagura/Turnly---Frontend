// shared/utils/assignments.ts
export interface Feedback { text: string; by: string; date: string }

export interface AssignmentItem {
  id: number
  title: string
  courseCode: string
  courseName: string
  dueDate: string // ISO
  maxGrade: number
  submittedAt: string | null
  grade: number | null
  feedback: Feedback | null
  fileName: string | null
}

export type Status = 'overdue' | 'due-soon' | 'pending' | 'submitted' | 'graded'

export const STATUS_META: Record<Status, { label: string; badge: string; tone: string }> = {
  overdue: { label: 'Overdue', badge: 'badge-danger', tone: 'danger' },
  'due-soon': { label: 'Due Soon', badge: 'badge-warn', tone: 'warn' },
  pending: { label: 'Pending', badge: 'badge-neutral', tone: 'neutral' },
  submitted: { label: 'Submitted', badge: 'badge-success', tone: 'neutral' },
  graded: { label: 'Graded', badge: 'badge-graded', tone: 'neutral' },
}

const DAY = 86_400_000
const startOfDay = (t: number) => {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function getStatus(a: AssignmentItem, now = Date.now()): Status {
  if (a.grade !== null) return 'graded'
  if (a.submittedAt) return 'submitted'
  const diff = new Date(a.dueDate).getTime() - now
  if (diff < 0) return 'overdue'
  if (diff <= 2 * DAY) return 'due-soon'
  return 'pending'
}

export function dueLabel(dueDate: string, now = Date.now()) {
  const days = Math.round((startOfDay(new Date(dueDate).getTime()) - startOfDay(now)) / DAY)
  if (days === 0) return 'Due today'
  const n = Math.abs(days)
  return `${n} day${n === 1 ? '' : 's'} ${days > 0 ? 'left' : 'overdue'}`
}

export function formatDate(
  iso: string,
  opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' },
) {
  return new Date(iso).toLocaleString('en-US', opts)
}

// "Dr. Elena Brooks" -> "EB"
export function initials(name: string) {
  return name.split(' ').filter((w) => w && !w.endsWith('.')).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')
} 
export const isLate = (a: Pick<AssignmentItem, 'submittedAt' | 'dueDate'>) =>
  !!a.submittedAt && new Date(a.submittedAt) > new Date(a.dueDate)