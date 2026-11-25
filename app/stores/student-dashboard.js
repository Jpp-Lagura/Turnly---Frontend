import { ref, computed } from 'vue'
import { apiFetch } from '~/utils/api'

const DAY = 86_400_000

// Turns a stored "pending" into overdue / due-soon based on the due date
function resolveStatus(item) {
  if (['submitted', 'graded'].includes(item.status)) return item.status
  const diff = new Date(item.dueDate).getTime() - Date.now()
  if (diff < 0) return 'overdue'
  if (diff <= DAY) return 'due-soon'
  return 'pending'
}

export const useStudentDashboardStore = defineStore('student-dashboard', () => {
  const auth = useAuthStore()

  const allRows = ref([])
  const semester = ref('')
  const loaded = ref(false)

  const activeTab = ref('all')
  const error = ref(null)

  // Only the logged-in student's assignments
  const rows = computed(() => {
    if (!auth.user) return []
    return allRows.value
      .filter(item => String(item.userId) === String(auth.user.id))
      .map(item => ({ ...item, status: resolveStatus(item) }))
  })

  const pending = computed(() =>
    rows.value.filter(item => ['pending', 'overdue', 'due-soon'].includes(item.status))
  )
  const submitted = computed(() => rows.value.filter(item => item.status === 'submitted'))
  const graded = computed(() => rows.value.filter(item => item.status === 'graded'))
  const completed = computed(() =>
    rows.value.filter(item => ['submitted', 'graded'].includes(item.status))
  )

  const courseCount = computed(() => new Set(rows.value.map(item => item.courseCode)).size)

  const averageGrade = computed(() => {
    if (!graded.value.length) return null
    const total = graded.value.reduce((sum, item) => sum + (item.grade / item.maxGrade) * 100, 0)
    return Math.round(total / graded.value.length)
  })

  const progress = computed(() =>
    rows.value.length ? Math.round((completed.value.length / rows.value.length) * 100) : 0
  )

  const overdueCount = computed(() => pending.value.filter(i => i.status === 'overdue').length)
  const dueSoonCount = computed(() => pending.value.filter(i => i.status === 'due-soon').length)

  const tabs = computed(() => [
    { key: 'all', label: 'All', count: rows.value.length },
    { key: 'pending', label: 'Pending', count: pending.value.length },
    { key: 'submitted', label: 'Submitted', count: submitted.value.length },
    { key: 'completed', label: 'Completed', count: completed.value.length }
  ])

  const filtered = computed(() => {
    if (activeTab.value === 'pending') return pending.value
    if (activeTab.value === 'submitted') return submitted.value
    if (activeTab.value === 'completed') return completed.value
    return rows.value
  })

  const recentFeedback = computed(() => graded.value.filter(item => item.feedback))

  function submit(id, fileName, comment) {
    error.value = null

    // Only the owner can submit
    const assignment = allRows.value.find(
      item => item.id === id && String(item.userId) === String(auth.user?.id)
    )
    if (!assignment) {
      error.value = 'Assignment not found.'
      return
    }

    assignment.status = 'submitted'
    assignment.submittedAt = new Date().toISOString()
    assignment.fileName = fileName
    assignment.comment = comment
  }

  async function fetchAll() {
    if (loaded.value) return
    error.value = null
    const [assignments, catalog] = await Promise.all([
      apiFetch('assignments'),
      apiFetch('course-catalog'),
    ])
    if (!Array.isArray(assignments)) {
      throw new TypeError('The assignments API response must be an array.')
    }
    if (!catalog || !Array.isArray(catalog.courses) || typeof catalog.semester !== 'string') {
      throw new TypeError('The course catalog API response is invalid.')
    }
    allRows.value = assignments.map(item => ({ ...item }))
    semester.value = catalog.semester
    loaded.value = true
  }

  return {
    rows, activeTab, error, semester,
    pending, submitted, graded, completed,
    courseCount, averageGrade, progress, overdueCount, dueSoonCount,
    tabs, filtered, recentFeedback,
    submit, fetchAll
  }
})