import { ref, computed } from 'vue'
import { useStudentDashboardStore } from '~/stores/student-dashboard'
import { facultyDisplayName, fetchTables, resolveStudentRecord } from '~/utils/db'

export const useCoursesStore = defineStore('courses', () => {
  const auth = useAuthStore()
  const dash = useStudentDashboardStore()

  const semester = ref('')
  const allCourses = ref([])
  const enrollments = ref([])
  const students = ref([])
  const faculty = ref([])
  const loaded = ref(false)

  const search = ref('')
  const filter = ref('all') // 'all' | 'in-progress' | 'completed'

  async function load(force = false) {
    if (loaded.value && !force) return
    const [tables] = await Promise.all([
      fetchTables(['courses', 'enrollments', 'students', 'faculty']),
      dash.fetchAll(),
    ])
    allCourses.value = tables.courses.map((course) => ({ ...course }))
    enrollments.value = tables.enrollments
    students.value = tables.students
    faculty.value = tables.faculty
    semester.value = dash.semester || tables.courses[0]?.semester || 'Fall 2026'
    loaded.value = true
  }

  // Only this student's courses, plus derived fields
  const enrolled = computed(() => {
    const uid = auth.user?.id
    if (uid == null) return []
    const student = resolveStudentRecord(students.value, uid)
    if (!student) return []

    const enrolledIds = new Set(
      enrollments.value
        .filter((e) => String(e.studentId) === String(student.id))
        .map((e) => String(e.courseId))
    )
    const facultyById = new Map(faculty.value.map((f) => [String(f.id), f]))

    return allCourses.value
      .filter((c) => enrolledIds.has(String(c.id)))
      .map((c) => ({
        ...c,
        instructor: facultyDisplayName(facultyById.get(String(c.facultyId))) || 'Instructor',
        status: c.progress >= 100 ? 'completed' : 'in-progress',
        pendingCount: dash.pending.filter((a) => a.courseCode === c.code).length,
      }))
  })

  const inProgress = computed(() => enrolled.value.filter((c) => c.status === 'in-progress'))
  const completed = computed(() => enrolled.value.filter((c) => c.status === 'completed'))

  const filters = computed(() => [
    { key: 'all', label: 'All', count: enrolled.value.length },
    { key: 'in-progress', label: 'In Progress', count: inProgress.value.length },
    { key: 'completed', label: 'Completed', count: completed.value.length },
  ])

  const visible = computed(() => {
    const q = search.value.trim().toLowerCase()
    return enrolled.value.filter((c) => {
      const matchesFilter = filter.value === 'all' || c.status === filter.value
      const matchesSearch = !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
      return matchesFilter && matchesSearch
    })
  })

  return { semester, search, filter, enrolled, inProgress, completed, filters, visible, load }
})
