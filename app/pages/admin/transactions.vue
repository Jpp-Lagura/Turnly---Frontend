<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { Download, RefreshCw } from 'lucide-vue-next'
import { apiFetch } from '~/utils/api'
import { downloadBlob, toCsv } from '~/utils/download'

definePageMeta({
  middleware: 'auth',
  role: 'admin',
})

const route = useRoute()
const router = useRouter()

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'Success', label: 'Success' },
  { value: 'Failed', label: 'Failed' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Warning', label: 'Warning' },
]

const DATE_OPTIONS = [
  { value: 'all', label: 'All dates' },
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
]

const transactions = ref([])
const loading = ref(true)
const error = ref('')

const search = ref(typeof route.query.q === 'string' ? route.query.q : '')
const typeFilter = ref(typeof route.query.type === 'string' && route.query.type ? route.query.type : 'all')
const statusFilter = ref(typeof route.query.status === 'string' && route.query.status ? route.query.status : 'all')
const dateFilter = ref(typeof route.query.range === 'string' && route.query.range ? route.query.range : 'all')

const page = ref(1)
const pageSize = 10
const selectedTx = ref(null)
const toast = ref('')
let toastTimer = null
let syncingFromRoute = false

function showToast(msg) {
  toast.value = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.value = '' }, 2400)
}

function normalizeRecord(raw) {
  const time = raw.time || raw.createdAt || new Date().toISOString()
  const actor = raw.actor || raw.user || 'Unknown user'
  const type = raw.type || 'Activity'
  const description = raw.description || raw.reference || type
  const rawTimeline = Array.isArray(raw.timeline) ? raw.timeline : []
  const activityCount = Number.isFinite(Number(raw.activityCount))
    ? Number(raw.activityCount)
    : Math.max(1, rawTimeline.length)

  return {
    id: String(raw.id ?? ''),
    time,
    type,
    actor,
    actorRole: raw.actorRole || '',
    actorEmail: raw.actorEmail || raw.email || '',
    description,
    activityCount,
    status: raw.status || 'Success',
    course: raw.course || '',
    device: raw.device || raw.method || '',
    ip: raw.ip || '',
    timeline: rawTimeline,
  }
}

async function loadTransactions() {
  loading.value = true
  error.value = ''
  const start = Date.now()
  try {
    const list = await apiFetch('transactions')
    if (!Array.isArray(list)) {
      throw new TypeError('Invalid transactions response.')
    }
    transactions.value = list
      .map(normalizeRecord)
      .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
  } catch (err) {
    error.value = err?.message || 'Unable to load activity transactions.'
  } finally {
    const wait = Math.max(0, 420 - (Date.now() - start))
    if (wait) await new Promise((r) => setTimeout(r, wait))
    loading.value = false
  }
}

onMounted(() => {
  loadTransactions()
})

function localDateKey(value) {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function isSameDay(iso, refDate = new Date()) {
  const key = localDateKey(iso)
  return Boolean(key) && key === localDateKey(refDate)
}

function isWithinDays(iso, days) {
  const ts = new Date(iso).getTime()
  if (!Number.isFinite(ts)) return false
  const cutoff = Date.now() - days * 86_400_000
  return ts >= cutoff
}

const typeOptions = computed(() => {
  const unique = [...new Set(transactions.value.map((t) => t.type).filter(Boolean))]
  return [{ value: 'all', label: 'All types' }, ...unique.map((t) => ({ value: t, label: t }))]
})

const hasActiveFilters = computed(() =>
  Boolean(search.value.trim()) ||
  typeFilter.value !== 'all' ||
  statusFilter.value !== 'all' ||
  dateFilter.value !== 'all'
)

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return transactions.value.filter((tx) => {
    if (typeFilter.value !== 'all' && tx.type !== typeFilter.value) return false
    if (statusFilter.value !== 'all' && tx.status !== statusFilter.value) return false
    if (dateFilter.value === 'today' && !isSameDay(tx.time)) return false
    if (dateFilter.value === '7d' && !isWithinDays(tx.time, 7)) return false
    if (!q) return true
    return (
      tx.id.toLowerCase().includes(q) ||
      tx.actor.toLowerCase().includes(q) ||
      tx.actorEmail.toLowerCase().includes(q) ||
      tx.type.toLowerCase().includes(q) ||
      tx.description.toLowerCase().includes(q) ||
      tx.course.toLowerCase().includes(q) ||
      tx.status.toLowerCase().includes(q)
    )
  })
})

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)))
const currentPage = computed(() => Math.min(page.value, pageCount.value))
const paged = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filtered.value.slice(start, start + pageSize)
})
const showingStart = computed(() => (filtered.value.length ? (currentPage.value - 1) * pageSize + 1 : 0))
const showingEnd = computed(() => Math.min(currentPage.value * pageSize, filtered.value.length))

const summaryCards = computed(() => {
  const list = transactions.value
  const total = list.length
  const signInsToday = list.filter((t) => t.type === 'Sign-in' && isSameDay(t.time)).length
  const failedSignIns = list.filter((t) => t.type === 'Failed sign-in').length
  const failedToday = list.filter((t) => t.type === 'Failed sign-in' && isSameDay(t.time)).length
  const submissionsToday = list.filter((t) => t.type === 'Submission' && isSameDay(t.time)).length
  const gradesToday = list.filter((t) => t.type === 'Grade' && isSameDay(t.time)).length

  return [
    {
      label: 'Total',
      value: total.toLocaleString(),
      note: hasActiveFilters.value ? `${filtered.value.length} matching filters` : 'All logged records',
      tone: 'neutral',
    },
    {
      label: 'Sign-ins today',
      value: signInsToday.toLocaleString(),
      note: 'Authenticated sessions today',
      tone: 'success',
    },
    {
      label: 'Failed sign-ins',
      value: failedSignIns.toLocaleString(),
      note: `${failedToday} recorded today`,
      tone: 'danger',
    },
    {
      label: 'Submissions today',
      value: submissionsToday.toLocaleString(),
      note: 'Assignments turned in today',
      tone: 'indigo',
    },
    {
      label: 'Grades today',
      value: gradesToday.toLocaleString(),
      note: 'Grading updates today',
      tone: 'amber',
    },
  ]
})

const drawerTimeline = computed(() => {
  if (!selectedTx.value) return []
  const items = selectedTx.value.timeline.length
    ? [...selectedTx.value.timeline]
    : [
        {
          id: `${selectedTx.value.id}-event`,
          time: selectedTx.value.time,
          title: selectedTx.value.type,
          detail: selectedTx.value.description,
          actor: selectedTx.value.actor,
          status: selectedTx.value.status,
        },
      ]
  return items.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime())
})

function buildQueryFromState() {
  const query = {}
  const q = search.value.trim()
  if (q) query.q = q
  if (typeFilter.value !== 'all') query.type = typeFilter.value
  if (statusFilter.value !== 'all') query.status = statusFilter.value
  if (dateFilter.value !== 'all') query.range = dateFilter.value
  return query
}

watch([search, typeFilter, statusFilter, dateFilter], () => {
  page.value = 1
  if (syncingFromRoute) return
  const nextQuery = buildQueryFromState()
  const currentQuery = {
    ...(typeof route.query.q === 'string' && route.query.q ? { q: route.query.q } : {}),
    ...(typeof route.query.type === 'string' && route.query.type ? { type: route.query.type } : {}),
    ...(typeof route.query.status === 'string' && route.query.status ? { status: route.query.status } : {}),
    ...(typeof route.query.range === 'string' && route.query.range ? { range: route.query.range } : {}),
  }
  if (JSON.stringify(nextQuery) !== JSON.stringify(currentQuery)) {
    router.replace({ query: nextQuery })
  }
})

watch(
  () => route.query,
  (q) => {
    syncingFromRoute = true
    search.value = typeof q.q === 'string' ? q.q : ''
    typeFilter.value = typeof q.type === 'string' && q.type ? q.type : 'all'
    statusFilter.value = typeof q.status === 'string' && q.status ? q.status : 'all'
    dateFilter.value = typeof q.range === 'string' && q.range ? q.range : 'all'
    page.value = 1
    syncingFromRoute = false
  }
)

function resetFilters() {
  search.value = ''
  typeFilter.value = 'all'
  statusFilter.value = 'all'
  dateFilter.value = 'all'
  page.value = 1
  router.replace({ query: {} })
}

function formatDateTime(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso || '—')
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatTimeOnly(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso || '—')
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  })
}

function statusClass(status) {
  const normalized = String(status || '').toLowerCase()
  if (normalized === 'success' || normalized === 'completed') return 'is-success'
  if (normalized === 'failed') return 'is-failed'
  if (normalized === 'warning') return 'is-warning'
  return 'is-pending'
}

function openDrawer(tx) {
  selectedTx.value = tx
}

function exportCsv() {
  if (!filtered.value.length) return
  const headers = ['ID', 'Time', 'Type', 'Actor', 'Role', 'Email', 'Description', 'Activity count', 'Status']
  const rows = filtered.value.map((t) => [
    t.id,
    formatDateTime(t.time),
    t.type,
    t.actor,
    t.actorRole,
    t.actorEmail,
    t.description,
    t.activityCount,
    t.status,
  ])
  downloadBlob(toCsv([headers, ...rows]), 'turnly-transactions-view.csv', 'text/csv;charset=utf-8')
  showToast(`Exported ${filtered.value.length} record${filtered.value.length === 1 ? '' : 's'}`)
}

useEscapeKey(() => {
  selectedTx.value = null
})
</script>

<template>
  <div class="admin-transactions">
    <header class="tx-heading">
      <div>
        <h1>Transactions / Activities</h1>
        <p>Audit workspace sign-ins, submissions, grading updates, and user activity trails.</p>
      </div>
      <div class="tx-heading-actions">
        <button
          type="button"
          class="tx-refresh-btn"
          :disabled="loading"
          @click="loadTransactions"
        >
          <RefreshCw :size="14" :class="{ 'is-spinning': loading }" />
          Refresh
        </button>
        <button
          type="button"
          class="tx-export-btn"
          :disabled="loading || !filtered.length"
          @click="exportCsv"
        >
          <Download :size="15" />
          Export CSV
        </button>
      </div>
    </header>

    <AdminTransactionsStatsGrid :cards="summaryCards" :loading="loading" />

    <AdminTransactionsTableCard
      v-model:search="search"
      v-model:type-filter="typeFilter"
      v-model:status-filter="statusFilter"
      v-model:date-filter="dateFilter"
      v-model:page="page"
      :type-options="typeOptions"
      :status-options="STATUS_OPTIONS"
      :date-options="DATE_OPTIONS"
      :has-active-filters="hasActiveFilters"
      :loading="loading"
      :error="error"
      :total-transactions="transactions.length"
      :filtered-count="filtered.length"
      :paged="paged"
      :current-page="currentPage"
      :page-count="pageCount"
      :showing-start="showingStart"
      :showing-end="showingEnd"
      :format-date-time="formatDateTime"
      :status-class="statusClass"
      @reset="resetFilters"
      @retry="loadTransactions"
      @select="openDrawer"
    />

    <footer class="tx-page-foot">Turnly · Administration · All times shown in local workspace time</footer>

    <AdminTransactionsDrawer
      :transaction="selectedTx"
      :timeline="drawerTimeline"
      :format-date-time="formatDateTime"
      :format-time-only="formatTimeOnly"
      :status-class="statusClass"
      @close="selectedTx = null"
    />

    <Transition name="turnly-toast">
      <div v-if="toast" class="tx-toast" role="status">{{ toast }}</div>
    </Transition>
  </div>
</template>

<style src="~/assets/css/admin-transactions.css"></style>
