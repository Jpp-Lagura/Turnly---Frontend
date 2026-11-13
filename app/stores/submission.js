import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import data from '~/data/submission.json'

const AWAITING = ['Submitted', 'Late']

export const useSubmissionsStore = defineStore('submissions', () => {
  /* ---------- state ---------- */
  const user = ref(data.user)
  const workspace = ref(data.workspace)
  const nav = ref(data.nav)
  const dateRanges = ref(data.dateRanges)
  const items = ref(data.submissions)
  const statusMeta = data.statusMeta
  const tz = data.timezoneLabel

  const query = ref('')
  const course = ref('')
  const status = ref('')
  const dateRangeId = ref(data.dateRanges[0].id)
  const newestFirst = ref(true)
  const page = ref(1)
  const pageSize = ref(10)

  // modal state: type is null | 'details' | 'feedback'
  const modal = ref({ type: null, id: null })
  const toast = ref('')

  /* ---------- getters ---------- */
  const activeRange = computed(() => dateRanges.value.find(r => r.id === dateRangeId.value))

  const inRange = computed(() => {
    const { start, end } = activeRange.value
    return items.value.filter(s => s.submittedAt >= start && s.submittedAt <= end)
  })

  const courses = computed(() => [...new Set(inRange.value.map(s => s.course))].sort())
  const statuses = computed(() => [...new Set(inRange.value.map(s => s.status))])

  const filtered = computed(() => {
    const q = query.value.trim().toLowerCase()
    return inRange.value
      .filter(s =>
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
    const late = list.filter(s => s.status === 'Late')
    const awaiting = list.filter(s => AWAITING.includes(s.status))
    const onTime = total - late.length
    return {
      total,
      courseCount: new Set(list.map(s => s.course)).size,
      onTime,
      onTimePct: total ? Math.round((onTime / total) * 100) : 0,
      late: late.length,
      lateNames: late.map(s => s.assignment).join(', '),
      awaiting: awaiting.length,
      awaitingLate: awaiting.filter(s => s.status === 'Late').length
    }
  })

  const summary = computed(() => ({
    graded: inRange.value.filter(s => s.status === 'Graded').length,
    awaiting: inRange.value.filter(s => AWAITING.includes(s.status)).length,
    revision: inRange.value.filter(s => s.status === 'Needs Revision').length
  }))

  const needsRevision = computed(() => inRange.value.filter(s => s.status === 'Needs Revision'))

  // modal getters
  const modalItem = computed(() => items.value.find(s => s.id === modal.value.id) ?? null)
  const modalType = computed(() => (modalItem.value ? modal.value.type : null))

  /* ---------- helpers ---------- */
  const toneOf = s => statusMeta[s]?.tone ?? 'green'
  const fmtDate = iso =>
    new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const fmtTime = iso =>
    new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + ` ${tz}`

  /* ---------- actions ---------- */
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
    // placeholder file – swap for a real API URL
    const blob = new Blob([`Placeholder for ${item.file}`], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = item.file
    a.click()
    URL.revokeObjectURL(url)
    notify(`Downloading ${item.file}`)
  }

  watch([query, course, status, dateRangeId, newestFirst], () => { page.value = 1 })
  watch(dateRangeId, () => {
    if (course.value && !courses.value.includes(course.value)) course.value = ''
    if (status.value && !statuses.value.includes(status.value)) status.value = ''
  })

  return {
    user, workspace, nav, dateRanges, items,
    query, course, status, dateRangeId, newestFirst, page, pageSize, modal, toast,
    activeRange, inRange, courses, statuses, filtered, paged, totalPages,
    showingFrom, showingTo, stats, summary, needsRevision, modalItem, modalType,
    toneOf, fmtDate, fmtTime,
    toggleSort, resetFilters, nextPage, prevPage,
    openDetails, openFeedback, closeModal, notify, download
  }
})