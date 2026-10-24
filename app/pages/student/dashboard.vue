<script setup lang="ts">
import { STATUS_META, dueLabel, formatDate, initials, isLate } from '#shared/utils/assignments'

definePageMeta({ layout: 'student-sidebar', middleware: 'auth', role: 'student' })

const auth = useAuthStore()
const dash = useDashboardStore()
const {
  loading, error, submittingId, rows, pending, completed, submitted, graded,
  overdueCount, dueSoonCount, courseCount, averageGrade, progress,
  tabs, filtered, recentFeedback,
} = storeToRefs(dash)

const today = new Date().toLocaleDateString('en-US', {
  weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
})
const DUE_FULL = {
  month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
} as const

const subtitle = computed(() =>
  pending.value.length
    ? `Let's make progress. You have ${pending.value.length} assignment${pending.value.length === 1 ? '' : 's'} to submit.`
    : "You're all caught up. Nothing is waiting for you.",
)

const pendingSub = computed(() => {
  const parts: string[] = []
  if (overdueCount.value) parts.push(`${overdueCount.value} overdue`)
  if (dueSoonCount.value) parts.push(`${dueSoonCount.value} due soon`)
  return parts.join(' · ') || 'Nothing urgent'
})

const isFirstLoad = computed(() => loading.value && !rows.value.length)

const showCompleted = computed(() => dash.activeTab === 'completed')
const selected = ref<(typeof rows.value)[number] | null>(null)
const submittingAssignment = ref<(typeof rows.value)[number] | null>(null)
const submissionFile = ref<File | null>(null)
const submissionComment = ref('')
const fileInput = ref<HTMLInputElement | null>(null)
const percent = (grade: number, max: number) => Math.round((grade / max) * 100)

function openSubmissionModal(assignment: (typeof rows.value)[number]) {
  submittingAssignment.value = assignment
  submissionFile.value = null
  submissionComment.value = ''
}

function setSubmissionFile(event: Event) {
  const input = event.target as HTMLInputElement
  submissionFile.value = input.files?.[0] ?? null
}

function onFileDrop(event: DragEvent) {
  submissionFile.value = event.dataTransfer?.files?.[0] ?? null
}

async function confirmSubmission() {
  if (!submittingAssignment.value || submittingId.value) return
  await dash.submit(
    submittingAssignment.value.id,
    submissionFile.value?.name ?? 'submission.pdf',
    submissionComment.value.trim(),
  )
  if (!error.value) submittingAssignment.value = null
}

onMounted(() => dash.fetchAll())
</script>

<template>
  <div class="page-wrap">
    <!-- TOP BAR -->
    <Topbar />

    <main class="main">
      <!-- WELCOME -->
      <div class="welcome-row">
        <div>
          <h1>Welcome back, {{ auth.user?.name }}!</h1>
          <p>{{ subtitle }}</p>
        </div>
        <div class="today-date">{{ today }}</div>
      </div>

      <p v-if="error" class="state-msg state-error" role="alert">
        {{ error }}
        <button class="btn-view" type="button" @click="dash.fetchAll()">Retry</button>
      </p>
      <p v-if="isFirstLoad" class="state-msg">Loading your dashboard...</p>

      <template v-else>
        <!-- STATS -->
        <section class="stats-grid">
          <div class="stat-card stat-indigo">
            <div class="stat-top">
              <span class="stat-label">Total Assignments</span>
              <span class="stat-icon icon-purple-soft">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="2" width="6" height="4" rx="1" /><path d="M9 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3" /></svg>
              </span>
            </div>
            <div class="stat-number">{{ rows.length }}</div>
            <div class="stat-sub">Across {{ courseCount }} course{{ courseCount === 1 ? '' : 's' }}</div>
          </div>

          <div class="stat-card stat-amber">
            <div class="stat-top">
              <span class="stat-label">Pending</span>
              <span class="stat-icon icon-purple-soft">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
              </span>
            </div>
            <div class="stat-number">{{ pending.length }}</div>
            <div class="stat-sub">{{ pendingSub }}</div>
          </div>

          <div class="stat-card stat-green">
            <div class="stat-top">
              <span class="stat-label">Submitted</span>
              <span class="stat-icon icon-purple-soft">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
              </span>
            </div>
            <div class="stat-number">{{ submitted.length }}</div>
            <div class="stat-sub">Awaiting feedback</div>
          </div>

          <div class="stat-card stat-green">
            <div class="stat-top">
              <span class="stat-label">Graded</span>
              <span class="stat-icon icon-green-soft">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z" /></svg>
              </span>
            </div>
            <div class="stat-number">{{ graded.length }}</div>
            <div class="stat-sub">{{ averageGrade !== null ? `${averageGrade}% average grade` : 'No grades yet' }}</div>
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
                  v-for="d in pending" :key="d.id"
                  class="deadline-item" :class="STATUS_META[d.status].tone"
                >
                  <div class="date-badge" :class="STATUS_META[d.status].tone">
                    <span class="date-month">{{ formatDate(d.dueDate, { month: 'short' }).toUpperCase() }}</span>
                    <span class="date-day">{{ formatDate(d.dueDate, { day: 'numeric' }) }}</span>
                  </div>
                  <div class="deadline-info">
                    <div class="deadline-title">{{ d.title }}</div>
                    <div class="deadline-meta">{{ d.courseCode }} · {{ d.courseName }}</div>
                    <div class="deadline-meta light">{{ formatDate(d.dueDate, DUE_FULL) }}</div>
                  </div>
                  <div class="deadline-status">
                    <span class="badge" :class="STATUS_META[d.status].badge">● {{ STATUS_META[d.status].label }}</span>
                    <div class="status-sub" :class="{ 'danger-text': d.status === 'overdue' }">{{ dueLabel(d.dueDate) }}</div>
                  </div>
                </div>
              </div>
            </section>

            <!-- YOUR ASSIGNMENTS -->
            <section class="card">
              <div class="card-header">
                <h2>Your Assignments</h2>
                <button class="more-btn" type="button" @click="dash.fetchAll()" aria-label="Refresh">⋯</button>
              </div>

              <div class="tabs">
                <button
                  v-for="t in tabs" :key="t.key" type="button"
                  class="tab" :class="{ active: dash.activeTab === t.key }"
                  @click="dash.activeTab = t.key"
                >{{ t.label }} · {{ t.count }}</button>
              </div>

              <div class="table-responsive">
                <table class="assignments-table">
                  <thead>
                    <tr>
                      <th>Title</th><th>Course</th><th>Due Date</th>
                      <th v-if="showCompleted">Submitted</th>
                      <th>Status</th><th>Grade</th><th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="r in filtered" :key="r.id">
                      <td class="title-cell">{{ r.title }}</td>
                      <td>{{ r.courseCode }}</td>
                      <td>{{ formatDate(r.dueDate) }}</td>
                      <td v-if="showCompleted">
                        {{ r.submittedAt ? formatDate(r.submittedAt) : '-' }}
                        <span v-if="isLate(r)" class="late-tag">Late</span>
                      </td>
                      <td><span class="badge" :class="STATUS_META[r.status].badge">● {{ STATUS_META[r.status].label }}</span></td>
                      <td :class="{ 'grade-cell': r.grade !== null }">{{ r.grade !== null ? `${r.grade}/${r.maxGrade}` : '-' }}</td>
                      <td>
                        <button
                          v-if="r.status !== 'submitted' && r.status !== 'graded'"
                          class="btn-submit" type="button"
                          :disabled="submittingId === r.id"
                          @click="openSubmissionModal(r)"
                        >{{ submittingId === r.id ? 'Submitting...' : 'Submit' }}</button>
                        <button v-else class="btn-view" type="button" @click="selected = r">View</button>
                      </td>
                    </tr>
                    <tr v-if="!filtered.length">
                      <td :colspan="showCompleted ? 7 : 6" class="empty-cell">No assignments in this tab.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <!-- RIGHT COLUMN -->
          <div class="col-right">
            <!-- CALENDAR (paste your existing iframe here) -->
            <section class="card calendar-wrap">
              <iframe
                src="https://calendar.google.com/calendar/embed?height=300&wkst=1&ctz=Asia%2FManila&showPrint=0&src=YOUR_CALENDAR_ID"
                style="border:solid 1px #777" width="300" height="300" frameborder="0" scrolling="no"
              ></iframe>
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
                <div class="feedback-author">
                  <div class="mini-avatar">{{ initials(r.feedback?.by ?? '') }}</div>
                  <span>{{ r.feedback?.by }} · {{ formatDate(r.feedback!.date, { month: 'short', day: 'numeric' }) }}</span>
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
                <span><i class="dot dot-muted"></i> Remaining</span>
                <span class="progress-count">{{ pending.length }}</span>
              </div>
            </section>
          </div>
        </div>
      </template>
    </main>

    <!-- SUBMISSION MODAL -->
    <div v-if="submittingAssignment" class="modal-backdrop" @click.self="submittingAssignment = null">
      <section class="submit-modal" role="dialog" aria-modal="true" aria-labelledby="submit-title">
        <h2 id="submit-title">Ready to submit?</h2>
        <p class="submit-summary">
          {{ submittingAssignment.title }} · {{ submittingAssignment.courseCode }} · Due {{ formatDate(submittingAssignment.dueDate, DUE_FULL) }}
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
            <strong>Drag & drop a file, or browse files</strong>
            <span>PDF, DOCX, PPTX, JPG, PNG · Max 20 MB</span>
          </template>
        </div>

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
          :disabled="submittingId === submittingAssignment.id"
          @click="confirmSubmission"
        >{{ submittingId === submittingAssignment.id ? 'Submitting...' : 'Submit' }}</button>
      </section>
    </div>

    <!-- COMPLETED ASSIGNMENT DETAILS -->
    <div v-if="selected" class="modal-backdrop" @click.self="selected = null">
      <section class="modal card" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <div class="card-header">
          <h2 id="detail-title">{{ selected.title }}</h2>
          <button class="more-btn" type="button" aria-label="Close" @click="selected = null">✕</button>
        </div>

        <dl class="detail-list">
          <div><dt>Course</dt><dd>{{ selected.courseCode }} · {{ selected.courseName }}</dd></div>
          <div><dt>Due</dt><dd>{{ formatDate(selected.dueDate, DUE_FULL) }}</dd></div>
          <div>
            <dt>Submitted</dt>
            <dd>
              {{ selected.submittedAt ? formatDate(selected.submittedAt, DUE_FULL) : '-' }}
              <span
                v-if="selected.submittedAt"
                :class="isLate(selected) ? 'late-tag' : 'ontime-tag'"
              >{{ isLate(selected) ? 'Late' : 'On time' }}</span>
            </dd>
          </div>
          <div><dt>File</dt><dd>{{ selected.fileName ?? 'No file' }}</dd></div>
          <div>
            <dt>Grade</dt>
            <dd v-if="selected.grade !== null">
              {{ selected.grade }}/{{ selected.maxGrade }} ({{ percent(selected.grade, selected.maxGrade) }}%)
            </dd>
            <dd v-else>Awaiting grade</dd>
          </div>
        </dl>

        <div v-if="selected.feedback" class="detail-feedback">
          <p class="feedback-text">{{ selected.feedback.text }}</p>
          <div class="feedback-author">
            <div class="mini-avatar">{{ initials(selected.feedback.by) }}</div>
            <span>{{ selected.feedback.by }} · {{ formatDate(selected.feedback.date, { month: 'short', day: 'numeric' }) }}</span>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style src="~/assets/css/student-dashboard.css"></style>

<style scoped>
.state-msg {
  margin: 0 0 16px;
  font-size: 13.5px;
  color: #64748b;
}
.state-error {
  padding: 10px 12px;
  border-radius: 10px;
  background: #fef2f2;
  color: #b42318;
}
.state-error .btn-view {
  margin-left: 8px;
}
.empty-cell {
  text-align: center;
  color: #94a3b8;
}
.btn-submit:disabled {
  opacity: 0.6;
  cursor: wait;
}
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
.modal {
  max-width: 460px;
  max-height: 90vh;
  overflow-y: auto;
}
.detail-list {
  display: grid;
  gap: 12px;
  margin: 0 0 16px;
}
.detail-list div {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  font-size: 13px;
}
.detail-list dt { color: #64748b; }
.detail-list dd { margin: 0; font-weight: 600; text-align: right; }
.detail-feedback {
  border-top: 1px solid #f3f4f8;
  padding-top: 14px;
}
</style>