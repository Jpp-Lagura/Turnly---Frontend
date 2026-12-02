<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import {
  AlertCircle,
  ChevronDown,
  Clock,
  Download,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-vue-next'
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

    <section class="tx-stats" aria-label="Activity summary metrics">
      <article v-for="card in summaryCards" :key="card.label" class="tx-stat" :class="`tone-${card.tone}`">
        <span class="tx-stat-label">{{ card.label }}</span>
        <strong>{{ loading ? '—' : card.value }}</strong>
        <small>{{ card.note }}</small>
      </article>
    </section>

    <section class="tx-card">
      <div class="tx-toolbar">
        <div class="tx-filters-left">
          <label class="tx-search">
            <Search :size="15" aria-hidden="true" />
            <input
              v-model="search"
              type="search"
              placeholder="Search actor, type, description, or ID..."
              aria-label="Search activity transactions"
            >
          </label>

          <label class="tx-select">
            <select v-model="typeFilter" aria-label="Filter by type">
              <option v-for="opt in typeOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
            <ChevronDown :size="14" />
          </label>

          <label class="tx-select">
            <select v-model="statusFilter" aria-label="Filter by status">
              <option v-for="opt in STATUS_OPTIONS" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
            <ChevronDown :size="14" />
          </label>

          <label class="tx-select">
            <select v-model="dateFilter" aria-label="Filter by date range">
              <option v-for="opt in DATE_OPTIONS" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
            <ChevronDown :size="14" />
          </label>

          <button
            type="button"
            class="tx-reset-btn"
            :disabled="!hasActiveFilters"
            @click="resetFilters"
          >
            <RotateCcw :size="14" />
            Reset
          </button>
        </div>

        <span class="tx-count-note">
          {{ filtered.length }} record{{ filtered.length === 1 ? '' : 's' }}
        </span>
      </div>

      <!-- Loading State -->
      <div v-if="loading" class="tx-state tx-loading" role="status" aria-live="polite">
        <div v-for="n in 5" :key="n" class="tx-skeleton-row" />
        <p>Loading activity transactions...</p>
      </div>

      <!-- Error State -->
      <div v-else-if="error" class="tx-state tx-error" role="alert">
        <AlertCircle :size="26" />
        <h3>Unable to load transactions</h3>
        <p>{{ error }}</p>
        <button type="button" class="tx-retry-btn" @click="loadTransactions">
          <RefreshCw :size="14" />
          Retry
        </button>
      </div>

      <!-- Empty State -->
      <div v-else-if="!filtered.length" class="tx-state tx-empty-box">
        <Clock :size="26" />
        <h3>{{ transactions.length ? 'No matching transactions' : 'No transactions yet' }}</h3>
        <p>
          {{
            transactions.length
              ? 'Try adjusting your search term or resetting the URL filters.'
              : 'Workspace activity and audit logs will appear here once recorded.'
          }}
        </p>
        <button
          v-if="hasActiveFilters"
          type="button"
          class="tx-retry-btn"
          @click="resetFilters"
        >
          <RotateCcw :size="14" />
          Reset filters
        </button>
      </div>

      <!-- Table -->
      <template v-else>
        <div class="tx-table-wrap">
          <table class="tx-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Type</th>
                <th>Actor</th>
                <th>Description</th>
                <th>Activity count</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="tx in paged"
                :key="tx.id"
                class="tx-row-clickable"
                tabindex="0"
                :aria-label="`Inspect ${tx.type} by ${tx.actor}`"
                @click="openDrawer(tx)"
                @keydown.enter.prevent="openDrawer(tx)"
                @keydown.space.prevent="openDrawer(tx)"
              >
                <td class="tx-time" data-label="Time">{{ formatDateTime(tx.time) }}</td>
                <td data-label="Type"><span class="tx-type-tag">{{ tx.type }}</span></td>
                <td data-label="Actor">
                  <div class="tx-actor-cell">
                    <strong>{{ tx.actor }}</strong>
                    <small v-if="tx.actorRole">{{ tx.actorRole }}</small>
                  </div>
                </td>
                <td class="tx-desc" data-label="Description">{{ tx.description }}</td>
                <td class="tx-count-col" data-label="Activity count">
                  <span class="tx-activity-badge">{{ tx.activityCount }}</span>
                </td>
                <td class="tx-status-col" data-label="Status">
                  <span class="tx-pill" :class="statusClass(tx.status)">
                    <i /> {{ tx.status }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <footer class="tx-footer">
          <span>Showing {{ showingStart }}–{{ showingEnd }} of {{ filtered.length }} transactions</span>
          <div class="tx-pagination">
            <button type="button" :disabled="currentPage <= 1" @click="page = currentPage - 1">Previous</button>
            <button
              v-for="p in pageCount"
              :key="p"
              type="button"
              :class="{ current: p === currentPage }"
              @click="page = p"
            >
              {{ p }}
            </button>
            <button type="button" :disabled="currentPage >= pageCount" @click="page = currentPage + 1">Next</button>
          </div>
        </footer>
      </template>
    </section>

    <footer class="tx-page-foot">Turnly · Administration · All times shown in local workspace time</footer>

    <!-- Slide-over Drawer -->
    <div v-if="selectedTx" class="tx-drawer-backdrop" @click.self="selectedTx = null">
      <aside class="tx-drawer" role="dialog" aria-modal="true" aria-labelledby="tx-drawer-title">
        <header class="tx-drawer-head">
          <div>
            <span class="tx-drawer-id">{{ selectedTx.id }}</span>
            <h2 id="tx-drawer-title">{{ selectedTx.type }}</h2>
          </div>
          <div class="tx-drawer-head-right">
            <span class="tx-pill" :class="statusClass(selectedTx.status)">
              <i /> {{ selectedTx.status }}
            </span>
            <button type="button" class="tx-drawer-close" aria-label="Close drawer" @click="selectedTx = null">
              <X :size="16" />
            </button>
          </div>
        </header>

        <div class="tx-drawer-body">
          <section class="tx-drawer-section">
            <h3>Details</h3>
            <dl class="tx-dl">
              <dt>Time</dt>
              <dd>{{ formatDateTime(selectedTx.time) }}</dd>
              <dt>Type</dt>
              <dd>{{ selectedTx.type }}</dd>
              <dt>Actor</dt>
              <dd>{{ selectedTx.actor }}</dd>
              <dt v-if="selectedTx.actorRole">Role</dt>
              <dd v-if="selectedTx.actorRole">{{ selectedTx.actorRole }}</dd>
              <dt v-if="selectedTx.actorEmail">Email</dt>
              <dd v-if="selectedTx.actorEmail">{{ selectedTx.actorEmail }}</dd>
              <dt>Description</dt>
              <dd>{{ selectedTx.description }}</dd>
              <dt>Activity count</dt>
              <dd>{{ selectedTx.activityCount }}</dd>
              <dt v-if="selectedTx.course">Course</dt>
              <dd v-if="selectedTx.course">{{ selectedTx.course }}</dd>
              <dt v-if="selectedTx.device">Device</dt>
              <dd v-if="selectedTx.device">{{ selectedTx.device }}</dd>
              <dt v-if="selectedTx.ip">IP address</dt>
              <dd v-if="selectedTx.ip">{{ selectedTx.ip }}</dd>
            </dl>
          </section>

          <section class="tx-drawer-section">
            <div class="tx-timeline-head">
              <h3>Activity timeline</h3>
              <span>Oldest first · {{ drawerTimeline.length }} step{{ drawerTimeline.length === 1 ? '' : 's' }}</span>
            </div>

            <ol class="tx-timeline">
              <li v-for="step in drawerTimeline" :key="step.id" class="tx-timeline-item">
                <span class="tx-timeline-dot" :class="statusClass(step.status)" aria-hidden="true" />
                <div class="tx-timeline-content">
                  <div class="tx-timeline-top">
                    <strong>{{ step.title }}</strong>
                    <time>{{ formatTimeOnly(step.time) }}</time>
                  </div>
                  <p>{{ step.detail }}</p>
                  <small v-if="step.actor">By {{ step.actor }}</small>
                </div>
              </li>
            </ol>
          </section>
        </div>

        <footer class="tx-drawer-foot">
          <button type="button" @click="selectedTx = null">Close</button>
        </footer>
      </aside>
    </div>

    <div v-if="toast" class="tx-toast" role="status">{{ toast }}</div>
  </div>
</template>

<style src="~/assets/css/admin-transactions.css"></style>
