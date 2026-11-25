import { ref, computed } from 'vue'
import { apiFetch } from '~/utils/api'
import { useStudentDashboardStore } from '~/stores/student-dashboard'

export const useCoursesStore = defineStore('courses', () => {
  const auth = useAuthStore()
  const dash = useStudentDashboardStore()

  const semester = ref('')
  const allCourses = ref([])
  const loaded = ref(false)

  const search = ref('')
  const filter = ref('all') // 'all' | 'in-progress' | 'completed'

  async function load() {
    if (loaded.value) return
    const [courseList] = await Promise.all([
      apiFetch('courses'),
      dash.fetchAll(),
    ])
    if (!Array.isArray(courseList)) {
      throw new TypeError('The courses API response must be an array.')
    }
    allCourses.value = courseList.map(course => ({ ...course }))
    semester.value = dash.semester
    loaded.value = true
  }

  // Only this student's courses, plus derived fields
  const enrolled = computed(() => {
    if (!auth.user) return []
    return allCourses.value
      .filter(c => c.studentIds.map(String).includes(String(auth.user.id)))
      .map(c => ({
        ...c,
        status: c.progress >= 100 ? 'completed' : 'in-progress',
        pendingCount: dash.pending.filter(a => a.courseCode === c.code).length
      }))
  })

  const inProgress = computed(() => enrolled.value.filter(c => c.status === 'in-progress'))
  const completed = computed(() => enrolled.value.filter(c => c.status === 'completed'))

  const filters = computed(() => [
    { key: 'all', label: 'All', count: enrolled.value.length },
    { key: 'in-progress', label: 'In Progress', count: inProgress.value.length },
    { key: 'completed', label: 'Completed', count: completed.value.length }
  ])

  const visible = computed(() => {
    const q = search.value.trim().toLowerCase()
    return enrolled.value.filter(c => {
      const matchesFilter = filter.value === 'all' || c.status === filter.value
      const matchesSearch = !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
      return matchesFilter && matchesSearch
    })
  })

  return { semester, search, filter, enrolled, inProgress, completed, filters, visible, load }
})