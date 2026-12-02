<script setup>
import { computed, onMounted, ref } from 'vue'
import { ChevronDown, RefreshCw } from 'lucide-vue-next'
import { apiFetch } from '~/utils/api'
import { isTransactionToday } from '~/utils/transactions'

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
const refreshing = ref(false)

async function refreshDashboard(withAnim = false) {
  if (withAnim) refreshing.value = true
  const start = Date.now()
  try {
    const [uRes, tRes] = await Promise.all([
      apiFetch('users').catch(() => []),
      apiFetch('transactions').catch(() => []),
    ])
    if (Array.isArray(uRes)) usersList.value = uRes
    if (Array.isArray(tRes)) transactionsList.value = tRes
  } finally {
    if (withAnim) {
      const wait = Math.max(0, 460 - (Date.now() - start))
      if (wait) await new Promise((r) => setTimeout(r, wait))
      refreshing.value = false
    }
  }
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

const transactionsTodayCount = computed(() =>
  transactionsList.value.filter((t) => isTransactionToday(t)).length
)

const activeUsersCount = computed(() =>
  usersList.value.filter((u) => (u.status || 'Active') === 'Active').length
)

const stats = computed(() => [
  {
    label: 'Total Users',
    value: usersList.value.length.toLocaleString(),
    icon: 'users',
    tone: 'indigo',
  },
  {
    label: 'Active Users',
    value: activeUsersCount.value.toLocaleString(),
    icon: 'new',
    tone: 'blue',
  },
  {
    label: 'Total Transactions',
    value: transactionsList.value.length.toLocaleString(),
    icon: 'card',
    tone: 'amber',
  },
  {
    label: 'Transactions Today',
    value: transactionsTodayCount.value.toLocaleString(),
    icon: 'activity',
    tone: 'green',
  },
])

const PERIOD_SUBTITLES = {
  Today: 'Activity across today’s logged transactions',
  'This Week': 'Transactions and activity steps across the last 7 days',
  'This Month': 'Transactions and activity steps across the last 32 days',
  'This Year': 'Monthly transactions across the last 9 months',
}

const periodSubtitle = computed(() => PERIOD_SUBTITLES[period.value] ?? PERIOD_SUBTITLES['This Week'])
</script>

<template>
  <div class="admin-dashboard">
    <header class="admin-heading">
      <div>
        <h1>Admin Dashboard</h1>
        <p>Access control, user activity, and platform performance.</p>
      </div>
      <div class="admin-heading-right">
        <div class="admin-date">{{ todayLabel }}</div>
        <button
          type="button"
          class="admin-refresh-btn"
          :disabled="refreshing"
          @click="refreshDashboard(true)"
        >
          <RefreshCw :size="14" :class="{ 'is-spinning': refreshing }" />
          {{ refreshing ? 'Refreshing...' : 'Refresh' }}
        </button>
      </div>
    </header>

    <AdminDashboardStatsGrid :stats="stats" :class="{ 'is-refreshing': refreshing }" />

    <section class="admin-panel period-panel">
      <div class="admin-panel-head">
        <div>
          <h2>Platform statistics</h2>
          <p>{{ periodSubtitle }}</p>
        </div>
        <label class="period-select">
          <select v-model="period" aria-label="Statistics period">
            <option v-for="item in periods" :key="item" :value="item">{{ item }}</option>
          </select>
          <ChevronDown :size="14" />
        </label>
      </div>
    </section>

    <div class="admin-analytics-grid">
      <AdminDashboardTransactionGraph
        v-model:role-filter="logRoleFilter"
        :roles="logRoles"
        :period="period"
        :transactions="transactionsList"
      />

      <AdminDashboardCalendar :transactions="transactionsList" />
    </div>

    <AdminDashboardAnalyticsCharts
      :period="period"
      :users="usersList"
      :transactions="transactionsList"
    />

    <footer class="admin-footer">Turnly · Administration · All times shown in Eastern Time</footer>
  </div>
</template>

<style src="~/assets/css/admin-dashboard.css"></style>
