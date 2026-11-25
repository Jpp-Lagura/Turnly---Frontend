export const STATUS_META = {
  pending: {
    label: 'Pending',
    tone: 'tone-amber',
    badge: 'badge-amber'
  },
  overdue: {
    label: 'Overdue',
    tone: 'tone-red',
    badge: 'badge-red'
  },
  'due-soon': {
    label: 'Due Soon',
    tone: 'tone-orange',
    badge: 'badge-orange'
  },
  submitted: {
    label: 'Submitted',
    tone: 'tone-blue',
    badge: 'badge-blue'
  },
  graded: {
    label: 'Graded',
    tone: 'tone-green',
    badge: 'badge-green'
  }
}

export function formatAssignmentDate(date, options = {}) {
  if (!date) return '-'

  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...options
  })
}

export function dueLabel(date) {
  const now = new Date()
  const due = new Date(date)
  const difference = due.getTime() - now.getTime()

  if (difference < 0) return 'Overdue'

  const days = Math.ceil(difference / (1000 * 60 * 60 * 24))

  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'

  return `Due in ${days} days`
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function isLate(assignment) {
  if (!assignment.submittedAt || !assignment.dueDate) {
    return false
  }

  return new Date(assignment.submittedAt) > new Date(assignment.dueDate)
}
