import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { apiFetch } from '~/utils/api'
import { recordTransaction } from '~/utils/transactions'
import { logActivity } from '~/utils/activity-logs'
import { useAuthStore } from '~/stores/auth'
import {
  facultyDisplayName,
  fetchTables,
  pickFeedback,
  resolveStudentRecord,
} from '~/utils/db'
import { normalizeAssignmentRubric, sumRubricMax } from '~/utils/rubrics'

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

  const students = ref([])
  const enrollments = ref([])
  const courses = ref([])
  const assignments = ref([])
  const submissions = ref([])
  const feedbackList = ref([])
  const faculty = ref([])

  const tab = ref('all')
  const search = ref('')
  const course = ref('')
  const sort = ref('due-desc')
  const page = ref(1)
  const pageSize = 10

  const semester = computed(() => courses.value[0]?.semester || 'Fall 2026')

  async function load() {
    const tables = await fetchTables([
      'students',
      'enrollments',
      'courses',
      'assignments',
      'submissions',
      'feedback',
      'faculty',
    ])
    students.value = tables.students
    enrollments.value = tables.enrollments
    courses.value = tables.courses
    assignments.value = tables.assignments
    submissions.value = tables.submissions
    feedbackList.value = tables.feedback
    faculty.value = tables.faculty
  }

  // Only the logged-in student's assignments joined from normalized tables
  const rows = computed(() => {
    const uid = auth.user?.id
    if (uid == null) return []
    const student = resolveStudentRecord(students.value, uid)
    if (!student) return []

    const enrolledCourseIds = new Set(
      enrollments.value
        .filter((e) => String(e.studentId) === String(student.id))
        .map((e) => String(e.courseId))
    )
    const courseById = new Map(courses.value.map((c) => [String(c.id), c]))
    const facultyById = new Map(faculty.value.map((f) => [String(f.id), f]))
    const subByAssignmentId = new Map(
      submissions.value
        .filter((s) => String(s.studentId) === String(student.id))
        .map((s) => [String(s.assignmentId), s])
    )

    return assignments.value
      .filter((a) => enrolledCourseIds.has(String(a.courseId)))
      .map((a) => {
        const c = courseById.get(String(a.courseId))
        const sub = subByAssignmentId.get(String(a.id))
        const fb = sub ? pickFeedback(feedbackList.value, sub.id, 'assignments') : null
        const fac = fb ? facultyById.get(String(fb.facultyId)) : null

        return {
          id: a.id,
          submissionId: sub?.id ?? null,
          userId: student.userId,
          title: a.title,
          courseId: a.courseId,
          courseCode: c?.code || '',
          courseName: c?.name || '',
          dueDate: a.dueDate,
          due: new Date(a.dueDate),
          status: sub?.status || 'pending',
          grade: sub?.score ?? null,
          maxGrade: sumRubricMax(normalizeAssignmentRubric(a)) || (a.maxPoints ?? 100),
          points: sumRubricMax(normalizeAssignmentRubric(a)) || (a.maxPoints ?? 100),
          rubric: normalizeAssignmentRubric(a),
          submittedAt: sub?.submittedAt ?? null,
          fileName: sub?.fileName ?? null,
          feedback: fb
            ? {
                text: fb.comment,
                by: facultyDisplayName(fac) || 'Instructor',
                date: fb.createdAt,
              }
            : null,
          description: a.description,
          instructions: a.instructions ?? [],
          files: a.attachments ?? [],
        }
      })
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

  function submit(id, fileName) {
    const student = resolveStudentRecord(students.value, auth.user?.id)
    if (!student) return false

    const sub = submissions.value.find(
      (s) => String(s.assignmentId) === String(id) && String(s.studentId) === String(student.id)
    )
    if (!sub) return false

    const nextStatus = sub.status === 'overdue' ? 'late' : 'submitted'
    const nowIso = new Date().toISOString()
    sub.status = nextStatus
    sub.submittedAt = nowIso
    sub.fileName = fileName

    void apiFetch(`submissions/${sub.id}`, {
      method: 'PATCH',
      body: { status: nextStatus, submittedAt: nowIso, fileName },
    }).catch(() => {})

    const assignment = assignments.value.find((a) => String(a.id) === String(id))
    const courseRec = assignment ? courses.value.find((c) => String(c.id) === String(assignment.courseId)) : null
    void recordTransaction({
      type: 'Submission',
      actor: auth.user?.name || student.name || 'Student',
      actorRole: 'Student',
      actorEmail: auth.user?.email || '',
      userId: auth.user?.id ?? null,
      description: `Submitted ${assignment?.title || 'assignment'}${courseRec ? ` in ${courseRec.code}` : ''}`,
      status: 'Success',
      course: courseRec ? `${courseRec.code} · ${courseRec.name}` : null,
      timeline: [
        { title: 'Attachment attached', detail: `Selected ${fileName}`, actor: auth.user?.name || student.name, status: 'Success' },
        { title: 'Submission recorded', detail: `Recorded with status ${nextStatus}`, actor: 'Turnly Worker', status: 'Success' },
      ],
    })
    void logActivity({
      user: auth.user,
      activity_type: 'USER_ACTION',
      module: 'Assignments',
      action: 'SUBMIT',
      description: `Submitted ${assignment?.title || 'assignment'}${courseRec ? ` in ${courseRec.code}` : ''} (${fileName})`,
      reference_id: String(id),
    })
    return true
  }

  return {
    rows, tabs, tab, search, course, sort, page, pageSize, pageCount, semester, load,
    courseOptions, filtered, paged, notSubmitted, needsRevision, submit,
  }
})
