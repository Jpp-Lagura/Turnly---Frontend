import { ref, computed } from 'vue'
import { apiFetch } from '~/utils/api'
import { recordTransaction } from '~/utils/transactions'
import { logActivity } from '~/utils/activity-logs'
import {
  facultyDisplayName,
  fetchTables,
  pickFeedback,
  resolveStudentRecord,
} from '~/utils/db'

const DAY = 86_400_000

// Turns a stored "pending" into overdue / due-soon based on the due date
function resolveStatus(item) {
  if (['submitted', 'graded', 'late', 'needs-revision'].includes(item.status)) return item.status
  const diff = new Date(item.dueDate).getTime() - Date.now()
  if (diff < 0) return 'overdue'
  if (diff <= DAY) return 'due-soon'
  return 'pending'
}

export const useStudentDashboardStore = defineStore('student-dashboard', () => {
  const auth = useAuthStore()

  const students = ref([])
  const enrollments = ref([])
  const courses = ref([])
  const assignments = ref([])
  const submissions = ref([])
  const feedbackList = ref([])
  const faculty = ref([])
  const loaded = ref(false)

  const activeTab = ref('all')
  const error = ref(null)

  const semester = computed(() => courses.value[0]?.semester || 'Fall 2026')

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
        const course = courseById.get(String(a.courseId))
        const sub = subByAssignmentId.get(String(a.id))
        const fb = sub ? pickFeedback(feedbackList.value, sub.id, 'assignments') : null
        const fac = fb ? facultyById.get(String(fb.facultyId)) : null
        const item = {
          id: a.id,
          submissionId: sub?.id ?? null,
          userId: student.userId,
          title: a.title,
          courseId: a.courseId,
          courseCode: course?.code || '',
          courseName: course?.name || '',
          dueDate: a.dueDate,
          status: sub?.status || 'pending',
          grade: sub?.score ?? null,
          maxGrade: a.maxPoints ?? 100,
          submittedAt: sub?.submittedAt ?? null,
          fileName: sub?.fileName ?? null,
          comment: sub?.note ?? null,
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
        return { ...item, status: resolveStatus(item) }
      })
  })

  const pending = computed(() =>
    rows.value.filter((item) => ['pending', 'overdue', 'due-soon'].includes(item.status))
  )
  const submitted = computed(() => rows.value.filter((item) => item.status === 'submitted'))
  const graded = computed(() => rows.value.filter((item) => item.status === 'graded'))
  const completed = computed(() =>
    rows.value.filter((item) => ['submitted', 'graded'].includes(item.status))
  )

  const courseCount = computed(() => new Set(rows.value.map((item) => item.courseCode)).size)

  const averageGrade = computed(() => {
    if (!graded.value.length) return null
    const total = graded.value.reduce((sum, item) => sum + (item.grade / item.maxGrade) * 100, 0)
    return Math.round(total / graded.value.length)
  })

  const progress = computed(() =>
    rows.value.length ? Math.round((completed.value.length / rows.value.length) * 100) : 0
  )

  const overdueCount = computed(() => pending.value.filter((i) => i.status === 'overdue').length)
  const dueSoonCount = computed(() => pending.value.filter((i) => i.status === 'due-soon').length)

  const tabs = computed(() => [
    { key: 'all', label: 'All', count: rows.value.length },
    { key: 'pending', label: 'Pending', count: pending.value.length },
    { key: 'submitted', label: 'Submitted', count: submitted.value.length },
    { key: 'completed', label: 'Completed', count: completed.value.length },
  ])

  const filtered = computed(() => {
    if (activeTab.value === 'pending') return pending.value
    if (activeTab.value === 'submitted') return submitted.value
    if (activeTab.value === 'completed') return completed.value
    return rows.value
  })

  const recentFeedback = computed(() => graded.value.filter((item) => item.feedback))

  function submit(id, fileName, comment) {
    error.value = null
    const student = resolveStudentRecord(students.value, auth.user?.id)
    if (!student) {
      error.value = 'Assignment not found.'
      return
    }

    const assignment = assignments.value.find((a) => String(a.id) === String(id))
    if (!assignment) {
      error.value = 'Assignment not found.'
      return
    }

    const nowIso = new Date().toISOString()
    const sub = submissions.value.find(
      (s) => String(s.assignmentId) === String(id) && String(s.studentId) === String(student.id)
    )

    if (sub) {
      sub.status = 'submitted'
      sub.submittedAt = nowIso
      sub.fileName = fileName
      sub.note = comment || null
      void apiFetch(`submissions/${sub.id}`, {
        method: 'PATCH',
        body: { status: 'submitted', submittedAt: nowIso, fileName, note: comment || null },
      }).catch(() => {})
    } else {
      const created = {
        id: Date.now(),
        studentId: student.id,
        assignmentId: assignment.id,
        status: 'submitted',
        submittedAt: nowIso,
        fileName,
        fileSize: '1.0 MB',
        score: null,
        draftScore: null,
        pages: null,
        note: comment || null,
      }
      submissions.value.push(created)
      void apiFetch('submissions', { method: 'POST', body: created }).catch(() => {})
    }

    const course = courses.value.find((c) => String(c.id) === String(assignment.courseId))
    const courseLabel = course ? `${course.code} · ${course.name}` : 'Course'
    void recordTransaction({
      type: 'Submission',
      actor: auth.user?.name || student.name || 'Student',
      actorRole: 'Student',
      actorEmail: auth.user?.email || '',
      userId: auth.user?.id ?? null,
      description: `Submitted ${assignment.title}${course ? ` in ${course.code}` : ''}`,
      status: 'Success',
      course: courseLabel,
      timeline: [
        { title: 'Attachment attached', detail: `Selected ${fileName}`, actor: auth.user?.name || student.name, status: 'Success' },
        { title: 'Submission recorded', detail: `Saved submission for ${assignment.title}`, actor: 'Turnly Worker', status: 'Success' },
      ],
    })
    void logActivity({
      user: auth.user,
      activity_type: 'USER_ACTION',
      module: 'Assignments',
      action: 'SUBMIT',
      description: `Submitted ${assignment.title}${course ? ` in ${course.code}` : ''} (${fileName})`,
      reference_id: String(assignment.id),
    })
  }

  async function fetchAll(force = false) {
    if (loaded.value && !force) return
    error.value = null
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
    loaded.value = true
  }

  return {
    rows, activeTab, error, semester,
    pending, submitted, graded, completed,
    courseCount, averageGrade, progress, overdueCount, dueSoonCount,
    tabs, filtered, recentFeedback,
    submit, fetchAll,
  }
})
