<script setup>
import { useStudentDashboardStore } from '~/stores/student-dashboard'

definePageMeta({ middleware: 'auth', role: 'student' })

const auth = useAuthStore()
const dash = useStudentDashboardStore()
await dash.fetchAll()

const {
  rows, pending, submitted, graded, completed,
  courseCount, averageGrade, progress, overdueCount, dueSoonCount,
  tabs, filtered, recentFeedback
} = storeToRefs(dash)

const TERM = dash.semester

const today = new Date().toLocaleDateString('en-US', {
  weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
})

const subtitle = computed(() =>
  pending.value.length
    ? `Let's make progress. You have ${pending.value.length} assignment${pending.value.length === 1 ? '' : 's'} to submit.`
    : "You're all caught up. Nothing is waiting for you."
)

const pendingSub = computed(() => {
  const parts = []
  if (overdueCount.value) parts.push(`${overdueCount.value} overdue`)
  if (dueSoonCount.value) parts.push(`${dueSoonCount.value} due soon`)
  return parts.join(' · ') || 'Nothing urgent'
})

const selected = ref(null)
const submittingAssignment = ref(null)
</script>

<template>
  <div class="page-wrap">
    <main class="main">
      <!-- WELCOME -->
      <div class="welcome-row">
        <div>
          <h1>Welcome back, {{ auth.user?.name || 'Student' }}!</h1>
          <p>{{ subtitle }}</p>
        </div>
        <div class="today-date">{{ today }}</div>
      </div>

      <!-- STATS -->
      <StudentDashboardStatsGrid
        :total-count="rows.length"
        :course-count="courseCount"
        :pending-count="pending.length"
        :pending-sub="pendingSub"
        :submitted-count="submitted.length"
        :graded-count="graded.length"
        :average-grade="averageGrade"
      />

      <!-- CONTENT GRID -->
      <div class="content-grid">
        <!-- LEFT COLUMN -->
        <div class="col-left">
          <StudentDashboardDeadlines :pending="pending" />

          <StudentDashboardAssignmentsTable
            v-model:active-tab="dash.activeTab"
            :tabs="tabs"
            :filtered="filtered"
            :total-rows="rows.length"
            :course-count="courseCount"
            :term="TERM"
            @submit="submittingAssignment = $event"
            @view="selected = $event"
          />
        </div>

        <!-- RIGHT COLUMN -->
        <div class="col-right">
          <StudentDashboardCalendar :pending="pending" />
          <StudentDashboardFeedback :items="recentFeedback" />
          <StudentDashboardProgress
            :progress="progress"
            :completed-count="completed.length"
            :pending-count="pending.length"
          />
        </div>
      </div>
    </main>

    <StudentDashboardSubmitModal
      :assignment="submittingAssignment"
      :submit-fn="dash.submit"
      :store-error="dash.error"
      @close="submittingAssignment = null"
    />

    <StudentDashboardDetailModal
      :assignment="selected"
      @close="selected = null"
    />
  </div>
</template>

<style src="~/assets/css/student-dashboard.css"></style>
