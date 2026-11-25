import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { apiFetch } from '~/utils/api'
import { useAuthStore } from '~/stores/auth'

const NOT_SUBMITTED = ['pending', 'due-soon', 'overdue']
const SUBMITTED = ['submitted', 'needs-revision', 'late', 'graded']

const TAB_LABELS = [
  ['all', 'All'],
  ['pending', 'Pending'],
  ['due-soon', 'Due Soon'],
  ['submitted', 'Submitted'],
  ['overdue', 'Overdue'],
]
const TAB_TEST = {
  all: () => true,
  pending: (a) => NOT_SUBMITTED.includes(a.status),
  'due-soon': (a) => a.status === 'due-soon',
  submitted: (a) => SUBMITTED.includes(a.status),
  overdue: (a) => a.status === 'overdue',
}
const SORTERS = {
  'due-desc': (a, b) => b.due - a.due,
  'due-asc': (a, b) => a.due - b.due,
  title: (a, b) => a.title.localeCompare(b.title),
  course: (a, b) => a.courseCode.localeCompare(b.courseCode) || b.due - a.due,
}

export const useAssignmentsStore = defineStore('assignments', () => {
  const auth = useAuthStore()

  const all = ref([])
  const courseNames = ref({})
  const semester = ref('')
  const tab = ref('all')
  const search = ref('')
  const course = ref('')
  const sort = ref('due-desc')
  const page = ref(1)
  const pageSize = 10

  async function load() {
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

    all.value = assignments.map((assignment) => ({ ...assignment }))
    courseNames.value = Object.fromEntries(catalog.courses.map((course) => [course.code, course.name]))
    semester.value = catalog.semester
  }

  // Only the logged-in student's assignments
  const rows = computed(() => {
    const uid = auth.user?.id
    if (uid == null) return []
    return all.value
      .filter((a) => String(a.userId) === String(uid))
      .map((a) => ({
        ...a,
        due: new Date(a.dueDate),
        points: a.maxGrade ?? 100,
        courseName: a.courseName || courseNames.value[a.courseCode] || '',
      }))
  })

  const tabs = computed(() =>
    TAB_LABELS.map(([key, label]) => ({
      key,
      label,
      count: rows.value.filter(TAB_TEST[key]).length,
    }))
  )

  const courseOptions = computed(() =>
    [...new Set(rows.value.map((a) => a.courseCode))].sort()
  )

  const filtered = computed(() => {
    const q = search.value.trim().toLowerCase()
    return rows.value
      .filter(
        (a) =>
          TAB_TEST[tab.value](a) &&
          (!course.value || a.courseCode === course.value) &&
          (!q || a.title.toLowerCase().includes(q) || a.courseCode.toLowerCase().includes(q))
      )
      .sort(SORTERS[sort.value])
  })

  const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)))
  const paged = computed(() => {
    const p = Math.min(page.value, pageCount.value)
    return filtered.value.slice((p - 1) * pageSize, p * pageSize)
  })

  const notSubmitted = computed(() => rows.value.filter((a) => NOT_SUBMITTED.includes(a.status)))
  const needsRevision = computed(() => rows.value.filter((a) => a.status === 'needs-revision'))

  watch([tab, search, course, sort], () => {
    page.value = 1
  })

  // In-memory only (lost on refresh)
  function submit(id, fileName) {
    const uid = auth.user?.id
    const item = all.value.find((a) => a.id === id && String(a.userId) === String(uid))
    if (!item) return false
    item.status = item.status === 'overdue' ? 'late' : 'submitted'
    item.submittedAt = new Date().toISOString()
    item.fileName = fileName
    return true
  }

  return {
    rows, tabs, tab, search, course, sort, page, pageSize, pageCount, semester, load,
    courseOptions, filtered, paged, notSubmitted, needsRevision, submit,
  }
})