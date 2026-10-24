// app/stores/dashboard.ts
import { getStatus, type AssignmentItem, type Status } from '#shared/utils/assignments'

type Tab = 'all' | 'pending' | 'completed'
const isDone = (s: Status) => s === 'submitted' || s === 'graded'

export const useDashboardStore = defineStore('dashboard', () => {
  const auth = useAuthStore()
  const base = useRuntimeConfig().public.apiBase

  const items = ref<AssignmentItem[]>([])
  const loading = ref(true)
  const error = ref<string | null>(null)
  const activeTab = ref<Tab>('all')
  const submittingId = ref<number | null>(null)
  const now = ref(Date.now())

  const headers = () => ({ Authorization: `Bearer ${auth.token}` })

  watch(() => auth.user?.id, (userId, previousUserId) => {
    if (userId !== previousUserId) {
      items.value = []
      error.value = null
      if (userId) fetchAll()
    }
  })

  const rows = computed(() => items.value.map((a) => ({ ...a, status: getStatus(a, now.value) })))
  const pending = computed(() =>
    rows.value.filter((r) => !isDone(r.status)).sort((a, b) => +new Date(a.dueDate) - +new Date(b.dueDate)),
  )
  const completed = computed(() => rows.value.filter((r) => isDone(r.status)))
  const submitted = computed(() => rows.value.filter((r) => r.status === 'submitted'))
  const graded = computed(() => rows.value.filter((r) => r.status === 'graded'))

  const overdueCount = computed(() => pending.value.filter((r) => r.status === 'overdue').length)
  const dueSoonCount = computed(() => pending.value.filter((r) => r.status === 'due-soon').length)
  const courseCount = computed(() => new Set(items.value.map((i) => i.courseCode)).size)

  const averageGrade = computed(() =>
    graded.value.length
      ? Math.round(graded.value.reduce((sum, r) => sum + (r.grade! / r.maxGrade) * 100, 0) / graded.value.length)
      : null,
  )
  const progress = computed(() =>
    rows.value.length ? Math.round((completed.value.length / rows.value.length) * 100) : 0,
  )

  const tabs = computed(() => [
    { key: 'all' as Tab, label: 'All', count: rows.value.length },
    { key: 'pending' as Tab, label: 'Pending', count: pending.value.length },
    { key: 'completed' as Tab, label: 'Completed', count: completed.value.length },
  ])

  const filtered = computed(() => {
    if (activeTab.value === 'pending') return pending.value
    if (activeTab.value === 'completed') return completed.value
    return [...pending.value, ...completed.value]
  })

  const recentFeedback = computed(() =>
    rows.value
      .filter((r) => r.feedback)
      .sort((a, b) => +new Date(b.feedback!.date) - +new Date(a.feedback!.date))
      .slice(0, 3),
  )

  async function fetchAll() {
    loading.value = true
    error.value = null
    try {
      if (!auth.user) await auth.fetchMe()
      const userId = auth.user?.id
      if (!userId) throw new Error('User session not found')

      const [assignments, submissions] = await Promise.all([
        $fetch<Array<Omit<AssignmentItem, 'submittedAt' | 'fileName' | 'grade' | 'feedback'>>>(`${base}/assignments`),
        $fetch<Array<{ assignmentId: number; submittedAt: string; fileName: string | null; grade: number | null; feedback: AssignmentItem['feedback'] }>>(`${base}/submissions`, {
          params: { userId },
        }),
      ])

      const scopedAssignments = assignments.filter((assignment) => {
        const scope = (assignment as typeof assignment & { userIds?: number[] }).userIds
        return !scope || scope.map(Number).includes(Number(userId))
      })

      items.value = scopedAssignments.map((assignment) => {
        const submission = submissions.find((item) => Number(item.assignmentId) === Number(assignment.id))
        return {
          ...assignment,
          submittedAt: submission?.submittedAt ?? null,
          fileName: submission?.fileName ?? null,
          grade: submission?.grade ?? null,
          feedback: submission?.feedback ?? null,
        }
      })
      now.value = Date.now()
    } catch (e: any) {
      error.value = e?.message || 'Could not load your dashboard.'
    } finally {
      loading.value = false
    }
  }

  async function submit(id: number, fileName = 'submission.pdf', comment = '') {
    submittingId.value = id
    error.value = null
    try {
      if (!auth.user) await auth.fetchMe()
      const userId = auth.user?.id
      if (!userId) throw new Error('User session not found')

      const existing = await $fetch<Array<{ assignmentId: number | string }>>(`${base}/submissions`, {
        params: { userId },
      })
      const alreadySubmitted = existing.some((item) => Number(item.assignmentId) === Number(id))
      if (alreadySubmitted) throw new Error('Already submitted')

      const submission = await $fetch<{ assignmentId: number; submittedAt: string; fileName: string | null; grade: number | null; feedback: AssignmentItem['feedback'] }>(`${base}/submissions`, {
        method: 'POST',
        body: {
          userId,
          assignmentId: id,
          submittedAt: new Date().toISOString(),
          fileName,
          comment,
          grade: null,
          feedback: null,
        },
      })
      const i = items.value.findIndex((x) => Number(x.id) === Number(id))
      if (i !== -1) {
        items.value[i] = {
          ...items.value[i]!,
          submittedAt: submission.submittedAt,
          fileName: submission.fileName,
          grade: submission.grade,
          feedback: submission.feedback,
        }
      }
      now.value = Date.now()
    } catch (e: any) {
      error.value = e?.message || 'Could not submit. Try again.'
    } finally {
      submittingId.value = null
    }
  }

  return {
    items, loading, error, activeTab, submittingId,
    rows, pending, completed, submitted, graded,
    overdueCount, dueSoonCount, courseCount, averageGrade, progress,
    tabs, filtered, recentFeedback, fetchAll, submit,
  }
})