import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { downloadBlob } from '~/utils/download'
import { logActivity } from '~/utils/activity-logs'
import {
  facultyDisplayName,
  fetchTables,
  pickFeedback,
  resolveStudentRecord,
} from '~/utils/db'
import { outcomeShortTag } from '~/utils/rubrics'

const AWAITING = ['Submitted', 'Late']

const DATE_RANGES = [
  { id: 'oct', label: 'Oct 1–13, 2026', start: '2026-10-01T00:00', end: '2026-10-13T23:59' },
  { id: 'sep', label: 'Sep 1–30, 2026', start: '2026-09-01T00:00', end: '2026-09-30T23:59' },
  { id: 'fall', label: 'Fall semester', start: '2026-08-24T00:00', end: '2026-12-18T23:59' },
]

const STATUS_META = {
  Submitted: { tone: 'green' },
  Late: { tone: 'amber' },
  'Needs Revision': { tone: 'amber' },
  Graded: { tone: 'green' },
}

const STATUS_LABEL = {
  submitted: 'Submitted',
  late: 'Late',
  'needs-revision': 'Needs Revision',
  graded: 'Graded',
}

export const useSubmissionsStore = defineStore('submissions', () => {
  const auth = useAuthStore()

  /* ---------- state ---------- */
  const dateRanges = ref(DATE_RANGES)
  const students = ref([])
  const coursesTable = ref([])
  const assignmentsTable = ref([])
  const submissionsTable = ref([])
  const feedbackTable = ref([])
  const facultyTable = ref([])
  const rubricTable = ref([])
  const statusMeta = ref(STATUS_META)
  const tz = ref('ET')
  const loaded = ref(false)

  const query = ref('')
  const course = ref('')
  const status = ref('')
  const dateRangeId = ref(DATE_RANGES[0].id)
  const newestFirst = ref(true)
  const page = ref(1)
  const pageSize = ref(10)

  const modal = ref({ type: null, id: null })
  const toast = ref('')

  const items = computed(() => {
    const uid = auth.user?.id
    if (uid == null) return []
    const student = resolveStudentRecord(students.value, uid)
    if (!student) return []

    const assignById = new Map(assignmentsTable.value.map((a) => [String(a.id), a]))
    const courseById = new Map(coursesTable.value.map((c) => [String(c.id), c]))
    const facultyById = new Map(facultyTable.value.map((f) => [String(f.id), f]))

    return submissionsTable.value
      .filter((s) => String(s.studentId) === String(student.id) && s.submittedAt && STATUS_LABEL[s.status])
      .map((s) => {
        const a = assignById.get(String(s.assignmentId))
        const c = a ? courseById.get(String(a.courseId)) : null
        const fb = pickFeedback(feedbackTable.value, s.id, 'submissions')
        const fac = fb ? facultyById.get(String(fb.facultyId)) : null
        const rubric = rubricTable.value
          .filter((r) => String(r.submissionId) === String(s.id))
          .map((r) => ({
            criterion: r.criterion,
            courseOutcome: r.courseOutcome ? outcomeShortTag(r.courseOutcome) : '',
            courseOutcomeLabel: r.courseOutcome || '',
            score: r.score,
            max: r.maxScore,
          }))

        return {
          id: s.id,
          userId: student.userId,
          assignment: a?.title || 'Assignment',
          course: c?.code || '',
          submittedAt: s.submittedAt,
          file: s.fileName || '',
          size: s.fileSize || '',
          status: STATUS_LABEL[s.status],
          grade: s.score != null ? `${s.score}/${a?.maxPoints ?? 100}` : null,
          feedback: fb || rubric.length
            ? {
                instructor: facultyDisplayName(fac) || 'Instructor',
                date: fb?.createdAt || s.submittedAt,
                comment: fb?.comment || 'Graded using assignment rubric criteria.',
                ...(Array.isArray(fb?.revise) && fb.revise.length ? { revise: fb.revise } : {}),
                ...(rubric.length ? { rubric } : {}),
              }
            : null,
        }
      })
  })

  /* ---------- getters ---------- */
  const activeRange = computed(() => dateRanges.value.find((r) => r.id === dateRangeId.value) ?? dateRanges.value[0])

  const inRange = computed(() => {
    const { start, end } = activeRange.value
    return items.value.filter((s) => s.submittedAt >= start && s.submittedAt <= end)
  })

  const courses = computed(() => [...new Set(inRange.value.map((s) => s.course))].sort())
  const statuses = computed(() => [...new Set(inRange.value.map((s) => s.status))])

  const filtered = computed(() => {
    const q = query.value.trim().toLowerCase()
    return inRange.value
      .filter(
        (s) =>
          (!course.value || s.course === course.value) &&
          (!status.value || s.status === status.value) &&
          (!q || s.assignment.toLowerCase().includes(q) || s.file.toLowerCase().includes(q))
      )
      .sort((a, b) =>
        newestFirst.value
          ? b.submittedAt.localeCompare(a.submittedAt)
          : a.submittedAt.localeCompare(b.submittedAt)
      )
  })

  const totalPages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)))
  const paged = computed(() => {
    const start = (page.value - 1) * pageSize.value
    return filtered.value.slice(start, start + pageSize.value)
  })
  const showingFrom = computed(() => (filtered.value.length ? (page.value - 1) * pageSize.value + 1 : 0))
  const showingTo = computed(() => Math.min(page.value * pageSize.value, filtered.value.length))

  const stats = computed(() => {
    const list = inRange.value
    const total = list.length
    const late = list.filter((s) => s.status === 'Late')
    const awaiting = list.filter((s) => AWAITING.includes(s.status))
    const onTime = total - late.length
    return {
      total,
      courseCount: new Set(list.map((s) => s.course)).size,
      onTime,
      onTimePct: total ? Math.round((onTime / total) * 100) : 0,
      late: late.length,
      lateNames: late.map((s) => s.assignment).join(', '),
      awaiting: awaiting.length,
      awaitingLate: awaiting.filter((s) => s.status === 'Late').length,
    }
  })

  const summary = computed(() => ({
    graded: inRange.value.filter((s) => s.status === 'Graded').length,
    awaiting: inRange.value.filter((s) => AWAITING.includes(s.status)).length,
    revision: inRange.value.filter((s) => s.status === 'Needs Revision').length,
  }))

  const needsRevision = computed(() => inRange.value.filter((s) => s.status === 'Needs Revision'))

  const modalItem = computed(() => items.value.find((s) => s.id === modal.value.id) ?? null)
  const modalType = computed(() => (modalItem.value ? modal.value.type : null))

  /* ---------- helpers ---------- */
  const toneOf = (s) => statusMeta.value[s]?.tone ?? 'green'
  const fmtDate = (iso) =>
    new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const fmtTime = (iso) =>
    new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + ` ${tz.value}`

  /* ---------- actions ---------- */
  async function load(force = false) {
    if (loaded.value && !force) return
    const tables = await fetchTables([
      'students',
      'courses',
      'assignments',
      'submissions',
      'feedback',
      'faculty',
      'rubricScores',
    ])
    students.value = tables.students
    coursesTable.value = tables.courses
    assignmentsTable.value = tables.assignments
    submissionsTable.value = tables.submissions
    feedbackTable.value = tables.feedback
    facultyTable.value = tables.faculty
    rubricTable.value = tables.rubricScores
    loaded.value = true
  }

  function toggleSort() { newestFirst.value = !newestFirst.value }
  function resetFilters() { query.value = ''; course.value = ''; status.value = '' }
  function nextPage() { if (page.value < totalPages.value) page.value++ }
  function prevPage() { if (page.value > 1) page.value-- }

  function openDetails(item) { modal.value = { type: 'details', id: item.id } }
  function openFeedback(item) { modal.value = { type: 'feedback', id: item.id } }
  function closeModal() { modal.value = { type: null, id: null } }

  let toastTimer
  function notify(msg) {
    toast.value = msg
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => (toast.value = ''), 2400)
  }

  function download(item) {
    downloadBlob(`Placeholder for ${item.file}`, item.file)
    notify(`Downloading ${item.file}`)
    void logActivity({
      activity_type: 'FILE_DOWNLOAD',
      module: 'Submissions',
      action: 'DOWNLOAD',
      description: `Downloaded submission file ${item.file}`,
      reference_id: item.file || String(item.id || ''),
    })
  }

  watch([query, course, status, dateRangeId, newestFirst], () => { page.value = 1 })
  watch(dateRangeId, () => {
    if (course.value && !courses.value.includes(course.value)) course.value = ''
    if (status.value && !statuses.value.includes(status.value)) status.value = ''
  })

  return {
    dateRanges, items,
    query, course, status, dateRangeId, newestFirst, page, pageSize, modal, toast,
    load,
    activeRange, inRange, courses, statuses, filtered, paged, totalPages,
    showingFrom, showingTo, stats, summary, needsRevision, modalItem, modalType,
    toneOf, fmtDate, fmtTime,
    toggleSort, resetFilters, nextPage, prevPage,
    openDetails, openFeedback, closeModal, notify, download,
  }
})
