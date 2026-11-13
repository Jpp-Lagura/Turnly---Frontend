<script setup>
definePageMeta({ layout: 'student-sidebar', middleware: 'auth', role: 'student' })
import { STATUS_META, initials, isLate } from '~/utils/assigments'

const auth = useAuthStore()
const dash = useDashboardStore()

const {
  rows, pending, submitted, graded, completed,
  courseCount, averageGrade, progress, overdueCount, dueSoonCount,
  tabs, filtered, recentFeedback
} = storeToRefs(dash)

/* ---------- constants ---------- */
const TERM = 'Fall 2026'
const MAX_FILE_SIZE = 20 * 1024 * 1024
const ALLOWED_EXT = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'jpg', 'jpeg', 'png', 'zip']
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const DAY = 86_400_000

/* ---------- date helpers (independent of utils formatDate) ---------- */
const DATE_DEFAULT = { month: 'short', day: 'numeric', year: 'numeric' }
const DATE_SHORT = { month: 'short', day: 'numeric' }
const DUE_FULL = { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }

const fmt = (iso, opts = DATE_DEFAULT) =>
  iso ? new Date(iso).toLocaleDateString('en-US', opts) : '-'
const badgeMonth = (iso) => fmt(iso, { month: 'short' }).toUpperCase()
const badgeDay = (iso) => fmt(iso, { day: 'numeric' })
const statusClass = (status) =>
  `st-${String(status ?? '').toLowerCase().replace(/[^a-z]/g, '')}`

function dueText(iso) {
  const diff = new Date(iso).getTime() - Date.now()
  if (diff < 0) {
    const n = Math.max(1, Math.floor(-diff / DAY))
    return `${n} day${n === 1 ? '' : 's'} overdue`
  }
  const n = Math.max(1, Math.ceil(diff / DAY))
  return `${n} day${n === 1 ? '' : 's'} left`
}

const today = new Date().toLocaleDateString('en-US', {
  weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
})

/* ---------- header text ---------- */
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

const progressNote = computed(() =>
  progress.value >= 100
    ? 'All caught up. Great work!'
    : progress.value >= 50
      ? "You're halfway there. Keep it up!"
      : "Let's make progress, one step at a time."
)

const showCompleted = computed(() => dash.activeTab === 'completed')

/* ---------- calendar ---------- */
const calCursor = ref(new Date())
const keyOf = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`

const calMonthLabel = computed(() =>
  calCursor.value.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
)

function shiftMonth(n) {
  const d = new Date(calCursor.value)
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  calCursor.value = d
}

const deadlineKeys = computed(() => new Set(pending.value.map((d) => keyOf(new Date(d.dueDate)))))
const overdueKeys = computed(
  () => new Set(pending.value.filter((d) => d.status === 'overdue').map((d) => keyOf(new Date(d.dueDate))))
)

const calCells = computed(() => {
  const y = calCursor.value.getFullYear()
  const m = calCursor.value.getMonth()
  const offset = (new Date(y, m, 1).getDay() + 6) % 7 // Monday-first
  const total = new Date(y, m + 1, 0).getDate()
  const todayKey = keyOf(new Date())
  const cells = Array(offset).fill(null)
  for (let day = 1; day <= total; day++) {
    const key = `${y}-${m}-${day}`
    cells.push({
      day,
      today: key === todayKey,
      deadline: deadlineKeys.value.has(key),
      overdue: overdueKeys.value.has(key)
    })
  }
  return cells
})

/* ---------- modals / submission ---------- */
const selected = ref(null)
const submittingAssignment = ref(null)
const submissionFile = ref(null)
const submissionComment = ref('')
const submissionError = ref('')
const submitting = ref(false)
const fileInput = ref(null)

const percent = (grade, max) => (max ? Math.round((grade / max) * 100) : 0)

function openSubmissionModal(assignment) {
  submittingAssignment.value = assignment
  submissionFile.value = null
  submissionComment.value = ''
  submissionError.value = ''
}

function closeSubmissionModal() {
  if (submitting.value) return
  submittingAssignment.value = null
}

function validateAndSetFile(file) {
  submissionError.value = ''
  submissionFile.value = null
  if (!file) return
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (!ALLOWED_EXT.includes(ext)) {
    submissionError.value = 'Unsupported file type. Use PDF, DOC(X), PPT(X), JPG, PNG or ZIP.'
    return
  }
  if (file.size > MAX_FILE_SIZE) {
    submissionError.value = 'File size must not exceed 20 MB.'
    return
  }
  submissionFile.value = file
}

function setSubmissionFile(event) {
  validateAndSetFile(event.target.files?.[0])
  event.target.value = ''
}

function onFileDrop(event) {
  validateAndSetFile(event.dataTransfer?.files?.[0])
}

async function confirmSubmission() {
  if (!submittingAssignment.value || submitting.value) return
  submitting.value = true
  submissionError.value = ''
  try {
    await dash.submit(
      submittingAssignment.value.id,
      submissionFile.value?.name ?? 'submission.pdf',
      submissionComment.value.trim()
    )
    if (dash.error) {
      submissionError.value = dash.error
    } else {
      submittingAssignment.value = null
    }
  } catch (e) {
    submissionError.value = e?.message || 'Submission failed. Please try again.'
  } finally {
    submitting.value = false
  }
}

</script>

<template>
  <div class="page-wrap">
    <!-- TOP BAR -->
    <Topbar />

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
      <section class="stats-grid">
        <div class="stat-card stat-indigo">
          <div class="stat-top">
            <span class="stat-label">Total Assignments</span>
            <span class="stat-icon icon-purple-soft">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="9" y="2" width="6" height="4" rx="1" />
                <path d="M9 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3" />
              </svg>
            </span>
          </div>
          <div class="stat-number">{{ rows.length }}</div>
          <div class="stat-sub">Across {{ courseCount }} course{{ courseCount === 1 ? '' : 's' }}</div>
        </div>

        <div class="stat-card stat-amber">
          <div class="stat-top">
            <span class="stat-label">Pending</span>
            <span class="stat-icon icon-purple-soft">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </span>
          </div>
          <div class="stat-number">{{ pending.length }}</div>
          <div class="stat-sub">{{ pendingSub }}</div>
        </div>

        <div class="stat-card stat-green">
          <div class="stat-top">
            <span class="stat-label">Submitted</span>
            <span class="stat-icon icon-purple-soft">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
            </span>
          </div>
          <div class="stat-number">{{ submitted.length }}</div>
          <div class="stat-sub">Awaiting feedback</div>
        </div>

        <div class="stat-card stat-green">
          <div class="stat-top">
            <span class="stat-label">Graded</span>
            <span class="stat-icon icon-green-soft">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z" />
              </svg>
            </span>
          </div>
          <div class="stat-number">{{ graded.length }}</div>
          <div class="stat-sub">
            {{ averageGrade !== null ? `${averageGrade}% average grade` : 'No grades yet' }}
          </div>
        </div>
      </section>

      <!-- CONTENT GRID -->
      <div class="content-grid">
        <!-- LEFT COLUMN -->
        <div class="col-left">
          <!-- UPCOMING DEADLINES -->
          <section class="card">
            <div class="card-header">
              <h2>Upcoming Deadlines</h2>
              <span class="muted-small">{{ pending.length }} to do</span>
            </div>

            <p v-if="!pending.length" class="state-msg">No deadlines right now.</p>

            <div v-else class="deadline-list">
              <div
                v-for="d in pending"
                :key="d.id"
                class="deadline-item"
                :class="[STATUS_META[d.status]?.tone, statusClass(d.status)]"
              >
                <div class="date-badge" :class="[STATUS_META[d.status]?.tone, statusClass(d.status)]">
                  <span class="date-month">{{ badgeMonth(d.dueDate) }}</span>
                  <span class="date-day">{{ badgeDay(d.dueDate) }}</span>
                </div>

                <div class="deadline-info">
                  <div class="deadline-title">{{ d.title }}</div>
                  <div class="deadline-meta">{{ d.courseCode }} · {{ d.courseName }}</div>
                  <div class="deadline-meta light">{{ fmt(d.dueDate, DUE_FULL) }}</div>
                </div>

                <div class="deadline-status">
                  <span class="badge" :class="[STATUS_META[d.status]?.badge, statusClass(d.status)]">
                    ● {{ STATUS_META[d.status]?.label }}
                  </span>
                  <div class="status-sub" :class="{ 'danger-text': d.status === 'overdue' }">
                    {{ dueText(d.dueDate) }}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- YOUR ASSIGNMENTS -->
          <section class="card">
            <div class="card-header">
              <h2>Your Assignments</h2>
            </div>

            <div class="tabs">
              <button
                v-for="t in tabs"
                :key="t.key"
                type="button"
                class="tab"
                :class="{ active: dash.activeTab === t.key }"
                @click="dash.activeTab = t.key"
              >
                {{ t.label }} · {{ t.count }}
              </button>
            </div>

            <div class="table-responsive">
              <table class="assignments-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Course</th>
                    <th>Due Date</th>
                    <th v-if="showCompleted">Submitted</th>
                    <th>Status</th>
                    <th>Grade</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  <tr v-for="r in filtered" :key="r.id">
                    <td class="title-cell">{{ r.title }}</td>
                    <td>{{ r.courseCode }}</td>
                    <td>{{ fmt(r.dueDate) }}</td>

                    <td v-if="showCompleted">
                      {{ fmt(r.submittedAt) }}
                      <span v-if="isLate(r)" class="late-tag">Late</span>
                    </td>

                    <td>
                      <span class="badge" :class="[STATUS_META[r.status]?.badge, statusClass(r.status)]">
                        ● {{ STATUS_META[r.status]?.label }}
                      </span>
                    </td>

                    <td :class="{ 'grade-cell': r.grade !== null }">
                      {{ r.grade !== null ? `${r.grade} / ${r.maxGrade}` : '—' }}
                    </td>

                    <td>
                      <button
                        v-if="r.status !== 'submitted' && r.status !== 'graded'"
                        class="btn-submit"
                        type="button"
                        @click="openSubmissionModal(r)"
                      >
                        Submit
                      </button>
                      <button v-else class="btn-view" type="button" @click="selected = r">
                        View
                      </button>
                    </td>
                  </tr>

                  <tr v-if="!filtered.length">
                    <td :colspan="showCompleted ? 7 : 6" class="empty-cell">
                      No assignments in this tab.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p class="table-footer">
              {{ rows.length }} assignment{{ rows.length === 1 ? '' : 's' }} across
              {{ courseCount }} course{{ courseCount === 1 ? '' : 's' }} · {{ TERM }}
            </p>
          </section>
        </div>

        <!-- RIGHT COLUMN -->
        <div class="col-right">
          <!-- CALENDAR -->
          <section class="card calendar-card">
            <div class="cal-head">
              <h2>{{ calMonthLabel }}</h2>
              <div class="cal-nav">
                <button type="button" aria-label="Previous month" @click="shiftMonth(-1)">‹</button>
                <button type="button" aria-label="Next month" @click="shiftMonth(1)">›</button>
              </div>
            </div>

            <div class="cal-grid cal-weekdays">
              <span v-for="(w, i) in WEEKDAYS" :key="i">{{ w }}</span>
            </div>

            <div class="cal-grid">
              <template v-for="(c, i) in calCells" :key="i">
                <span v-if="!c" class="cal-cell"></span>
                <span
                  v-else
                  class="cal-cell has-day"
                  :class="{ today: c.today, deadline: c.deadline, overdue: c.overdue }"
                >{{ c.day }}</span>
              </template>
            </div>

            <div class="cal-legend">
              <span><i class="cal-dot cal-dot-today"></i> Today</span>
              <span><i class="cal-dot cal-dot-deadline"></i> Deadline</span>
            </div>
          </section>

          <!-- RECENT FEEDBACK -->
          <section class="card">
            <h2>Recent Feedback</h2>
            <p v-if="!recentFeedback.length" class="state-msg">No feedback yet.</p>

            <div v-for="r in recentFeedback" :key="r.id" class="feedback-item">
              <div class="feedback-top">
                <span class="feedback-title">{{ r.title }}</span>
                <span class="feedback-score">{{ r.grade }} / {{ r.maxGrade }}</span>
              </div>

              <p class="feedback-text">{{ r.feedback?.text }}</p>

              <div v-if="r.feedback" class="feedback-author">
                <div class="mini-avatar">{{ initials(r.feedback.by ?? '') }}</div>
                <span>{{ r.feedback.by }} · {{ fmt(r.feedback.date, DATE_SHORT) }}</span>
              </div>
            </div>
          </section>

          <!-- PROGRESS -->
          <section class="card progress-card">
            <h2>Your Progress</h2>

            <div class="progress-circle-wrap">
              <div
                class="progress-circle"
                :style="{ background: `conic-gradient(#0f172a 0% ${progress}%, #ececf8 ${progress}% 100%)` }"
              >
                <span class="progress-value">{{ progress }}%</span>
                <span class="progress-caption">completed</span>
              </div>
            </div>

            <div class="progress-legend">
              <span><i class="dot dot-deadline"></i> Submitted or graded</span>
              <span class="progress-count">{{ completed.length }}</span>
            </div>
            <div class="progress-legend">
              <span><i class="dot dot-muted"></i> Pending submission</span>
              <span class="progress-count">{{ pending.length }}</span>
            </div>

            <p class="progress-note">{{ progressNote }}</p>
          </section>
        </div>
      </div>
    </main>

    <!-- SUBMISSION MODAL -->
    <div v-if="submittingAssignment" class="modal-backdrop" @click.self="closeSubmissionModal">
      <section class="submit-modal" role="dialog" aria-modal="true" aria-labelledby="submit-title">
        <h2 id="submit-title">Ready to submit?</h2>

        <p class="submit-summary">
          {{ submittingAssignment.title }}
          · {{ submittingAssignment.courseCode }}
          · Due {{ fmt(submittingAssignment.dueDate, DUE_FULL) }}
        </p>

        <div
          class="submission-dropzone"
          :class="{ 'has-file': submissionFile }"
          role="button"
          tabindex="0"
          @click="fileInput?.click()"
          @keydown.enter.prevent="fileInput?.click()"
          @keydown.space.prevent="fileInput?.click()"
          @dragover.prevent
          @drop.prevent="onFileDrop"
        >
          <input
            ref="fileInput"
            class="submission-file-input"
            type="file"
            accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.zip"
            @click.stop
            @change="setSubmissionFile"
          >

          <svg class="upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" />
            <path d="M5 14.5v3A2.5 2.5 0 005.5 20h13a2.5 2.5 0 002.5-2.5v-3" />
          </svg>

          <template v-if="submissionFile">
            <strong>{{ submissionFile.name }}</strong>
            <span>{{ Math.max(1, Math.round(submissionFile.size / 1024)) }} KB selected</span>
          </template>
          <template v-else>
            <strong>Drag &amp; drop a file, or browse files</strong>
            <span>PDF, DOCX, PPTX, JPG, PNG · Max 20 MB</span>
          </template>
        </div>

        <p v-if="submissionError" class="submission-error" role="alert">{{ submissionError }}</p>

        <label class="submission-comments" for="submission-comments">Comments (optional)</label>
        <textarea
          id="submission-comments"
          v-model="submissionComment"
          placeholder="Add a note for your instructor..."
          rows="2"
        ></textarea>

        <button
          class="btn-submit submit-confirm"
          type="button"
          :disabled="submitting"
          @click="confirmSubmission"
        >
          {{ submitting ? 'Submitting...' : 'Submit' }}
        </button>

        <button class="btn-view cancel-btn" type="button" :disabled="submitting" @click="closeSubmissionModal">
          Cancel
        </button>
      </section>
    </div>

    <!-- ASSIGNMENT DETAILS -->
    <div v-if="selected" class="modal-backdrop" @click.self="selected = null">
      <section class="modal card" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <div class="card-header">
          <h2 id="detail-title">{{ selected.title }}</h2>
          <button class="more-btn" type="button" aria-label="Close" @click="selected = null">✕</button>
        </div>

        <dl class="detail-list">
          <div>
            <dt>Course</dt>
            <dd>{{ selected.courseCode }} · {{ selected.courseName }}</dd>
          </div>
          <div>
            <dt>Due</dt>
            <dd>{{ fmt(selected.dueDate, DUE_FULL) }}</dd>
          </div>
          <div>
            <dt>Submitted</dt>
            <dd>
              {{ selected.submittedAt ? fmt(selected.submittedAt, DUE_FULL) : '-' }}
              <span v-if="selected.submittedAt" :class="isLate(selected) ? 'late-tag' : 'ontime-tag'">
                {{ isLate(selected) ? 'Late' : 'On time' }}
              </span>
            </dd>
          </div>
          <div>
            <dt>File</dt>
            <dd>{{ selected.fileName ?? 'No file' }}</dd>
          </div>
          <div>
            <dt>Grade</dt>
            <dd v-if="selected.grade !== null">
              {{ selected.grade }} / {{ selected.maxGrade }} ({{ percent(selected.grade, selected.maxGrade) }}%)
            </dd>
            <dd v-else>Awaiting grade</dd>
          </div>
        </dl>

        <div v-if="selected.feedback" class="detail-feedback">
          <p class="feedback-text">{{ selected.feedback.text }}</p>
          <div class="feedback-author">
            <div class="mini-avatar">{{ initials(selected.feedback.by) }}</div>
            <span>{{ selected.feedback.by }} · {{ fmt(selected.feedback.date, DATE_SHORT) }}</span>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style src="~/assets/css/student-dashboard.css"></style>

<style scoped>

/* ---- date badge (OCT / 13) ---- */
.date-badge {
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: #eceefe;
  color: #0f172a;
  line-height: 1.1;
}
.date-badge.st-overdue {
  background: #fde8ea;
  color: #e5484d;
}
.date-badge.st-overdue .date-month {
  color: #e5484d;
}

/* ---- status pills ---- */
.badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}
.badge.st-pending   { background: #eceefe; color: #0f172a; }
.badge.st-duesoon   { background: #fdf0d2; color: #b7791f; }
.badge.st-overdue   { background: #fde8ea; color: #e5484d; }
.badge.st-submitted { background: #d9f6e4; color: #1f9d63; }
.badge.st-graded    { background: #d9f6e4; color: #1f9d63; }

.status-sub { color: #64748b; }
.status-sub.danger-text { color: #e5484d; }

.state-msg { margin: 0 0 16px; font-size: 13.5px; color: #64748b; }
.empty-cell { text-align: center; color: #94a3b8; }

.late-tag,
.ontime-tag {
  margin-left: 6px;
  padding: 2px 8px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 600;
}
.late-tag { background: #fde3e2; color: #e5484d; }
.ontime-tag { background: #d9f6e4; color: #22a862; }

/* ---- deadline badge (OCT / 13) ---- */
.deadline-list { display: flex; flex-direction: column; gap: 12px; }
.date-badge {
  flex-shrink: 0;
  min-width: 48px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  line-height: 1.1;
}
.date-month { font-size: 10px; font-weight: 600; letter-spacing: 0.04em; white-space: nowrap; }
.date-day { font-size: 18px; font-weight: 700; white-space: nowrap; }

/* ---- table footer ---- */
.table-footer {
  margin: 14px 0 0;
  font-size: 12px;
  color: #94a3b8;
}

/* ---- calendar ---- */
.cal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.cal-head h2 { margin: 0; font-size: 14px; }
.cal-nav { display: flex; gap: 4px; }
.cal-nav button {
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #64748b;
  cursor: pointer;
}
.cal-nav button:hover { background: #f1f2f9; }

.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  row-gap: 4px;
  text-align: center;
}
.cal-weekdays { margin-bottom: 4px; font-size: 10px; color: #94a3b8; }
.cal-cell {
  width: 28px;
  height: 28px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-size: 12px;
  color: #334155;
}
.cal-cell.deadline { background: #eceefe; font-weight: 600; }
.cal-cell.overdue { background: #fde8ea; color: #e5484d; }
.cal-cell.today { background: #0f172a; color: #fff; font-weight: 700; }

.cal-legend {
  display: flex;
  gap: 14px;
  margin-top: 12px;
  font-size: 11px;
  color: #64748b;
}
.cal-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 4px;
  border-radius: 50%;
}
.cal-dot-today { background: #0f172a; }
.cal-dot-deadline { background: #6366f1; }

/* ---- progress ---- */
.progress-note {
  margin: 12px 0 0;
  font-size: 12px;
  color: #64748b;
}

/* ---- modals ---- */
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(15, 23, 42, 0.45);
}
.modal { max-width: 460px; max-height: 90vh; overflow-y: auto; }

.detail-list { display: grid; gap: 12px; margin: 0 0 16px; }
.detail-list div { display: flex; justify-content: space-between; gap: 16px; font-size: 13px; }
.detail-list dt { color: #64748b; }
.detail-list dd { margin: 0; font-weight: 600; text-align: right; }
.detail-feedback { border-top: 1px solid #f3f4f8; padding-top: 14px; }

.submission-dropzone { cursor: pointer; }
.submission-error { margin: 8px 0 0; font-size: 12.5px; color: #b42318; }
.btn-submit:disabled,
.cancel-btn:disabled { opacity: 0.6; cursor: wait; }
.cancel-btn { width: 100%; margin-top: 10px; }
</style>