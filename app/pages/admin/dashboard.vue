<script setup>
import { computed, onMounted, ref } from 'vue'
import { ChevronDown, TrendingUp } from 'lucide-vue-next'
import { apiFetch } from '~/utils/api'

definePageMeta({
  middleware: 'auth',
  role: 'admin',
})

const period = ref('This Week')
const periods = ['Today', 'This Week', 'This Month', 'This Year']
const logRoleFilter = ref('All')
const logRoles = ['All', 'Student', 'Instructor', 'Admin']

const usersList = ref([])
const transactionsList = ref([])

async function refreshDashboard() {
  try {
    const [uRes, tRes] = await Promise.all([
      apiFetch('users').catch(() => []),
      apiFetch('transactions').catch(() => []),
    ])
    if (Array.isArray(uRes)) usersList.value = uRes
    if (Array.isArray(tRes)) transactionsList.value = tRes
  } catch {}
}

await refreshDashboard()
onMounted(() => {
  refreshDashboard()
})

const todayLabel = new Date().toLocaleDateString('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})

const totalRevenue = computed(() =>
  transactionsList.value
    .filter((t) => t.status === 'Completed')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
)

const activeUsersCount = computed(() =>
  usersList.value.filter((u) => (u.status || 'Active') === 'Active').length
)

const stats = computed(() => [
  {
    label: 'Total Users',
    value: usersList.value.length.toLocaleString(),
    delta: '+15%',
    sub: 'registered accounts',
    icon: 'users',
    tone: 'blue',
  },
  {
    label: 'Active Users',
    value: activeUsersCount.value.toLocaleString(),
    delta: '+10%',
    sub: 'active this term',
    icon: 'new',
    tone: 'blue',
  },
  {
    label: 'Total Transactions',
    value: transactionsList.value.length.toLocaleString(),
    delta: '+16.8%',
    sub: 'recorded payments',
    icon: 'card',
    tone: 'gray',
  },
  {
    label: 'Total Revenue',
    value: `$${totalRevenue.value.toLocaleString()}`,
    delta: '+15.4%',
    sub: 'completed payments',
    icon: 'revenue',
    tone: 'green',
  },
])

const PERIOD_SERIES = {
  Today: {
    subtitle: 'Activity across today’s sessions',
    growthTotal: '42 new sign-ins',
    growthDelta: '+8.2%',
    path: 'M34 114 C110 108 180 102 250 96 C320 90 390 82 460 76 C488 73 510 70 526 68',
    area: 'M34 114 C110 108 180 102 250 96 C320 90 390 82 460 76 C488 73 510 70 526 68 L526 123 L34 123 Z',
    endY: 68,
    bars: [
      { value: 48, label: '8am' }, { value: 62, label: '10am' }, { value: 74, label: '12pm' },
      { value: 68, label: '2pm' }, { value: 82, label: '4pm' }, { value: 60, label: '6pm' },
      { value: 42, label: '8pm' },
    ],
  },
  'This Week': {
    subtitle: 'Growth in users and transactions across 7 days',
    growthTotal: `${usersList.value.length || 4} active accounts`,
    growthDelta: '+10.5%',
    path: 'M34 110 C105 104 170 96 238 89 C308 82 375 74 442 66 C478 62 504 58 526 54',
    area: 'M34 110 C105 104 170 96 238 89 C308 82 375 74 442 66 C478 62 504 58 526 54 L526 123 L34 123 Z',
    endY: 54,
    bars: [
      { value: 76, label: 'Mon' }, { value: 61, label: 'Tue' }, { value: 67, label: 'Wed' },
      { value: 80, label: 'Thu' }, { value: 70, label: 'Fri' }, { value: 84, label: 'Sat' },
      { value: 58, label: 'Sun' },
    ],
  },
  'This Month': {
    subtitle: 'Weekly growth across the past 4 weeks',
    growthTotal: '184 active sessions',
    growthDelta: '+14.2%',
    path: 'M34 116 C110 102 190 92 270 80 C345 68 425 56 526 42',
    area: 'M34 116 C110 102 190 92 270 80 C345 68 425 56 526 42 L526 123 L34 123 Z',
    endY: 42,
    bars: [
      { value: 56, label: 'W1' }, { value: 70, label: 'W2' }, { value: 64, label: 'W3' },
      { value: 86, label: 'W4' }, { value: 78, label: 'W5' }, { value: 90, label: 'W6' },
      { value: 72, label: 'W7' },
    ],
  },
  'This Year': {
    subtitle: 'Platform performance across academic terms',
    growthTotal: '1,240 cumulative logins',
    growthDelta: '+22.4%',
    path: 'M34 118 C120 104 210 88 300 72 C380 58 455 44 526 30',
    area: 'M34 118 C120 104 210 88 300 72 C380 58 455 44 526 30 L526 123 L34 123 Z',
    endY: 30,
    bars: [
      { value: 44, label: 'Jun' }, { value: 58, label: 'Jul' }, { value: 66, label: 'Aug' },
      { value: 79, label: 'Sep' }, { value: 85, label: 'Oct' }, { value: 92, label: 'Nov' },
      { value: 88, label: 'Dec' },
    ],
  },
}

const activeSeries = computed(() => PERIOD_SERIES[period.value] ?? PERIOD_SERIES['This Week'])

function makeInitials(name) {
  return String(name || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function fmtLogTime(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso || '')
  return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} · ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
}

const userActivityLogs = computed(() =>
  [...transactionsList.value]
    .sort((a, b) => new Date(b.time || b.createdAt || 0).getTime() - new Date(a.time || a.createdAt || 0).getTime())
    .slice(0, 8)
    .map((t) => {
      const actorName = t.actor || t.user || 'User'
      const rawStatus = String(t.status || 'Success')
      return {
        id: t.id,
        name: actorName,
        initials: makeInitials(actorName),
        role: t.actorRole || 'User',
        action: t.type || 'Activity',
        detail: t.description || t.reference || '',
        device: t.device || t.method || 'Web Workspace',
        time: fmtLogTime(t.time || t.createdAt),
        status: rawStatus === 'Failed' || rawStatus === 'Warning' ? 'Warning' : 'Success',
      }
    })
)

const filteredLogs = computed(() => {
  if (logRoleFilter.value === 'All') return userActivityLogs.value
  return userActivityLogs.value.filter((log) => log.role === logRoleFilter.value)
})
</script>

<template>
  <div class="admin-dashboard">
    <header class="admin-heading">
      <div>
        <h1>Admin Dashboard</h1>
        <p>Access control, user activity, and platform performance.</p>
      </div>
      <div class="admin-date">{{ todayLabel }}</div>
    </header>

    <section class="admin-stats" aria-label="Key metrics">
      <article v-for="stat in stats" :key="stat.label" class="admin-stat">
        <div class="admin-stat-head">
          <span>{{ stat.label }}</span>
          <span class="admin-stat-icon" :class="`tone-${stat.tone}`">
            <svg v-if="stat.icon === 'users'" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            <svg v-else-if="stat.icon === 'new'" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>
            <svg v-else-if="stat.icon === 'card'" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/></svg>
            <svg v-else width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M16 8.5c-.7-.8-1.9-1.3-3.5-1.3-2 0-3.5 1-3.5 2.3 0 3.5 7 1.2 7 5 0 1.3-1.5 2.3-3.5 2.3-1.8 0-3.2-.6-4-1.6M12 5v14"/></svg>
          </span>
        </div>
        <strong>{{ stat.value }}</strong>
        <small><b>{{ stat.delta }}</b> <span>{{ stat.sub }}</span></small>
      </article>
    </section>

    <section class="admin-panel period-panel">
      <div class="admin-panel-head">
        <div>
          <h2>Platform statistics</h2>
          <p>{{ activeSeries.subtitle }}</p>
        </div>
        <label class="period-select">
          <select v-model="period" aria-label="Statistics period">
            <option v-for="item in periods" :key="item" :value="item">{{ item }}</option>
          </select>
          <ChevronDown :size="14" />
        </label>
      </div>
    </section>

    <section class="admin-panel activity-logs-panel" aria-label="Users Activity logs">
      <div class="logs-head">
        <div>
          <h3>Users Activity logs</h3>
          <p>Recent sign-ins, submissions, grading, and access events</p>
        </div>
        <label class="period-select logs-filter">
          <select v-model="logRoleFilter" aria-label="Filter activity logs by role">
            <option v-for="role in logRoles" :key="role" :value="role">{{ role === 'All' ? 'All roles' : role }}</option>
          </select>
          <ChevronDown :size="14" />
        </label>
      </div>

      <div class="logs-table-wrap">
        <div class="logs-table">
          <div class="logs-row logs-header">
            <span>User</span>
            <span>Activity</span>
            <span class="logs-device-col">Device</span>
            <span class="logs-time-col">Timestamp</span>
            <span>Status</span>
          </div>
          <div v-for="log in filteredLogs" :key="log.id" class="logs-row">
            <div class="logs-user">
              <span class="logs-avatar">{{ log.initials }}</span>
              <div>
                <strong>{{ log.name }}</strong>
                <small>{{ log.role }}</small>
              </div>
            </div>
            <div class="logs-action">
              <strong>{{ log.action }}</strong>
              <small>{{ log.detail }}</small>
            </div>
            <span class="logs-device logs-device-col">{{ log.device }}</span>
            <span class="logs-time logs-time-col">{{ log.time }}</span>
            <span class="logs-status" :class="log.status === 'Warning' ? 'is-warning' : 'is-success'">
              {{ log.status }}
            </span>
          </div>
        </div>
      </div>
    </section>

    <div class="admin-bottom-grid">
      <section class="admin-panel user-chart-panel">
        <div class="chart-summary">
          <h3>User growth</h3>
          <strong>{{ activeSeries.growthTotal }}</strong>
          <p><b class="positive"><TrendingUp :size="12" /> {{ activeSeries.growthDelta }}</b> vs previous period</p>
        </div>
        <div class="line-chart" aria-label="User growth line chart">
          <svg viewBox="0 0 540 155" preserveAspectRatio="none" role="img">
            <g class="chart-grid">
              <line x1="34" y1="18" x2="526" y2="18" />
              <line x1="34" y1="53" x2="526" y2="53" />
              <line x1="34" y1="88" x2="526" y2="88" />
              <line x1="34" y1="123" x2="526" y2="123" />
            </g>
            <text x="2" y="21">20K</text>
            <text x="2" y="56">15K</text>
            <text x="2" y="91">10K</text>
            <text x="9" y="126">5K</text>
            <path class="area" :d="activeSeries.area" />
            <path class="growth-line" :d="activeSeries.path" />
            <circle cx="526" :cy="activeSeries.endY" r="3.5" />
            <g class="x-labels">
              <text
                v-for="(bar, idx) in activeSeries.bars"
                :key="bar.label"
                :x="34 + idx * 79"
                y="144"
              >
                {{ bar.label }}
              </text>
            </g>
          </svg>
        </div>
      </section>

      <section class="admin-panel activity-panel">
        <div class="chart-summary">
          <h3>Activity trends</h3>
          <strong>{{ transactionsList.length }} transactions</strong>
          <p>Platform activity distribution ({{ period }})</p>
        </div>
        <div class="activity-chart-wrap" aria-label="Activity trends bar chart">
          <div class="activity-chart">
            <div v-for="bar in activeSeries.bars" :key="bar.label" class="activity-column">
              <div class="activity-bar" :style="{ height: `${bar.value}%` }" />
            </div>
          </div>
          <div class="activity-labels">
            <span v-for="bar in activeSeries.bars" :key="bar.label">{{ bar.label }}</span>
          </div>
        </div>
      </section>
    </div>

    <footer class="admin-footer">Turnly · Administration · All times shown in Eastern Time</footer>
  </div>
</template>

<style src="~/assets/css/admin-dashboard.css"></style>
