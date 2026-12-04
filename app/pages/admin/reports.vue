<script setup>
import { computed, onMounted, ref } from 'vue'
import { AlertCircle, ChevronDown, Download, RefreshCw } from 'lucide-vue-next'
import {
  buildAuditSummaryRows,
  buildCourseReportRows,
  buildDualTrendSeries,
  buildExportDataset,
  buildKpiSummary,
  buildOutcomeMastery,
  buildSubmissionBreakdown,
  buildTransactionMix,
  buildUserActivityRows,
  isInRange,
  scopeDataByTerm,
} from '~/utils/admin-reports'
import { fetchTables } from '~/utils/db'
import { downloadBlob, toCsv } from '~/utils/download'
import { capitalizeRole, recordTransaction } from '~/utils/transactions'
import { createCorrelationId, logActivity } from '~/utils/activity-logs'
import { logAudit } from '~/utils/audit-logs'

definePageMeta({
  middleware: 'auth',
  role: 'admin',
})

const auth = useAuthStore()
const { toast, showToast } = useToast(2400)

const RANGE_OPTIONS = [
  { value: 'all', label: 'All time' },
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
]
const PERIOD_OPTIONS = ['Today', 'This Week', 'This Month', 'This Year']

const termFilter = ref('all')
const rangeFilter = ref('all')
const chartPeriod = ref('This Week')
const activeTab = ref('courses')

const loading = ref(true)
const refreshing = ref(false)
const error = ref('')

const rawData = ref({
  users: [],
  courses: [],
  faculty: [],
  students: [],
  enrollments: [],
  assignments: [],
  submissions: [],
  rubricScores: [],
  transactions: [],
})

async function loadReports(withAnim = false) {
  if (withAnim) refreshing.value = true
  else loading.value = true
  error.value = ''
  const start = Date.now()

  try {
    const tables = await fetchTables([
      'users',
      'courses',
      'faculty',
      'students',
      'enrollments',
      'assignments',
      'submissions',
      'rubricScores',
      'transactions',
    ])
    rawData.value = tables
    if (withAnim) showToast('Analytics refreshed')
  } catch (err) {
    error.value = err?.message || 'Unable to load reports and analytics.'
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

onMounted(() => {
  void loadReports()
})

const termOptions = computed(() => {
  const unique = [...new Set(rawData.value.courses.map((c) => c.semester || 'Fall 2026'))]
  return [
    { value: 'all', label: 'All terms' },
    ...unique.map((sem) => ({ value: sem, label: sem })),
  ]
})

const termScoped = computed(() => scopeDataByTerm(rawData.value, termFilter.value))

const rangedSubmissions = computed(() =>
  rangeFilter.value === 'all'
    ? termScoped.value.scopedSubmissions
    : termScoped.value.scopedSubmissions.filter((s) =>
        isInRange(s.submittedAt, rangeFilter.value)
      )
)

const rangedTransactions = computed(() => {
  const allowedCourseCodes = new Set(termScoped.value.scopedCourses.map((c) => c.code).filter(Boolean))
  return rawData.value.transactions.filter((tx) => {
    if (!isInRange(tx.time || tx.createdAt, rangeFilter.value)) return false
    if (termFilter.value !== 'all' && tx.course) {
      return allowedCourseCodes.has(tx.course)
    }
    return true
  })
})

const kpiCards = computed(() =>
  buildKpiSummary({
    ...termScoped.value,
    scopedSubmissions: rangedSubmissions.value,
    scopedTransactions: rangedTransactions.value,
  })
)

const submissionBreakdown = computed(() =>
  buildSubmissionBreakdown(rangedSubmissions.value)
)

const outcomeMastery = computed(() =>
  buildOutcomeMastery(termScoped.value.scopedRubricScores)
)

const transactionMix = computed(() =>
  buildTransactionMix(rangedTransactions.value)
)

const dualTrendSeries = computed(() =>
  buildDualTrendSeries(termScoped.value.scopedSubmissions, rawData.value.transactions, chartPeriod.value)
)

const courseRows = computed(() =>
  buildCourseReportRows({
    ...termScoped.value,
    scopedSubmissions: rangedSubmissions.value,
    faculty: rawData.value.faculty,
  })
)

const userRows = computed(() =>
  buildUserActivityRows({
    users: rawData.value.users,
    students: rawData.value.students,
    submissions: rangedSubmissions.value,
    assignments: termScoped.value.scopedAssignments,
    transactions: rangedTransactions.value,
  })
)

const auditRows = computed(() => buildAuditSummaryRows(rangedTransactions.value))

function exportReport(targetTab = activeTab.value) {
  const dataset = buildExportDataset(targetTab, {
    courses: courseRows.value,
    users: userRows.value,
    audit: auditRows.value,
  })

  if (!dataset.rows.length) {
    showToast('No records available to export')
    return
  }

  downloadBlob(toCsv([dataset.headers, ...dataset.rows]), dataset.filename, 'text/csv;charset=utf-8')
  showToast(`Exported ${dataset.rows.length} row${dataset.rows.length === 1 ? '' : 's'} to CSV`)

  const corrId = createCorrelationId()
  void recordTransaction({
    type: 'Settings',
    actor: auth.user?.name || 'Admin',
    actorRole: capitalizeRole(auth.user?.role || 'Admin'),
    actorEmail: auth.user?.email || '',
    userId: auth.user?.id ?? null,
    description: `Exported ${dataset.filename} (${dataset.rows.length} rows)`,
    status: 'Success',
  })
  void logActivity({
    user: auth.user,
    activity_type: 'REPORT',
    module: 'Reports & Analytics',
    action: 'EXPORT',
    description: `Generated and exported ${dataset.filename} (${dataset.rows.length} rows)`,
    reference_id: dataset.filename,
  })
  void logAudit({
    actor: auth.user,
    event_category: 'DATA_EXPORT',
    action: 'DATA_EXPORTED',
    target_type: 'REPORT',
    target_id: dataset.filename,
    old_values: null,
    new_values: {
      filename: dataset.filename,
      dataset: targetTab,
      rowCount: dataset.rows.length,
    },
    status: 'SUCCESS',
    correlation_id: corrId,
  })
}
</script>

<template>
  <div class="admin-reports">
    <header class="rep-head">
      <div>
        <h1>Reports &amp; Analytics</h1>
        <p>Submission outcomes, course performance, rubric mastery, and exportable platform audit reports.</p>
      </div>

      <div class="rep-controls">
        <label class="rep-select">
          <select v-model="termFilter" aria-label="Filter by academic term">
            <option v-for="opt in termOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>

        <label class="rep-select">
          <select v-model="rangeFilter" aria-label="Filter by date range">
            <option v-for="opt in RANGE_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>

        <button
          type="button"
          class="rep-refresh-btn"
          :disabled="loading || refreshing"
          @click="loadReports(true)"
        >
          <RefreshCw :size="14" :class="{ 'is-spinning': loading || refreshing }" />
          {{ refreshing ? 'Refreshing...' : 'Refresh' }}
        </button>

        <button
          type="button"
          class="rep-export-btn"
          :disabled="loading"
          @click="exportReport(activeTab)"
        >
          <Download :size="14" />
          Export CSV
        </button>
      </div>
    </header>

    <div v-if="error" class="rep-error" role="alert">
      <div class="rep-error-msg">
        <AlertCircle :size="16" />
        <span>{{ error }}</span>
      </div>
      <button type="button" class="rep-retry-btn" @click="loadReports(true)">
        <RefreshCw :size="13" />
        Retry
      </button>
    </div>

    <div class="rep-stack" :class="{ 'is-refreshing': refreshing }">
      <AdminReportsKpiGrid :cards="kpiCards" :loading="loading" />

      <AdminReportsTrendPanel
        v-model:period="chartPeriod"
        :series="dualTrendSeries"
        :periods="PERIOD_OPTIONS"
      />

      <AdminReportsBreakdownPanel
        :submission-breakdown="submissionBreakdown"
        :outcome-mastery="outcomeMastery"
        :transaction-mix="transactionMix"
      />

      <AdminReportsTableCard
        v-model:active-tab="activeTab"
        :course-rows="courseRows"
        :user-rows="userRows"
        :audit-rows="auditRows"
        :loading="loading"
        @export="exportReport"
      />
    </div>

    <footer class="rep-footer">
      Turnly · Administration · Reports &amp; Analytics
    </footer>

    <Transition name="turnly-toast">
      <div v-if="toast" class="rep-toast" role="status">
        {{ toast }}
      </div>
    </Transition>
  </div>
</template>

<style src="~/assets/css/admin-reports.css"></style>
