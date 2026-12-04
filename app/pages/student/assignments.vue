<script setup>
import { ref, computed } from 'vue'
import { useAssignmentsStore } from '~/stores/students-assignments'

definePageMeta({ role: 'student', middleware: 'auth' })

const store = useAssignmentsStore()
await store.load()
const semester = computed(() => store.semester)

/* "Today" for labels like "Due tonight" / "2 days overdue".
   Set USE_DEMO_DATE to false to use the real date. */
const USE_DEMO_DATE = true
const TODAY = USE_DEMO_DATE ? new Date('2026-10-13T12:00:00') : new Date()

const STATUS = {
  pending: { label: 'Pending', cls: 'is-pending' },
  'due-soon': { label: 'Due Soon', cls: 'is-due-soon' },
  overdue: { label: 'Overdue', cls: 'is-overdue' },
  submitted: { label: 'Submitted', cls: 'is-submitted' },
  'needs-revision': { label: 'Needs Revision', cls: 'is-revision' },
  late: { label: 'Late', cls: 'is-late' },
  graded: { label: 'Graded', cls: 'is-graded' },
}
const meta = (s) => STATUS[s] ?? { label: s, cls: 'is-pending' }

const sortOptions = [
  { value: 'due-desc', label: 'Due date · newest first' },
  { value: 'due-asc', label: 'Due date · oldest first' },
  { value: 'title', label: 'Title · A–Z' },
  { value: 'course', label: 'Course' },
]

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const fmtDate = (d) => `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const dayDiff = (d) => Math.round((startOfDay(d) - startOfDay(TODAY)) / 86400000)
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`

function dueNote(a) {
  const n = dayDiff(a.due)
  if (a.status === 'overdue') return `${plural(Math.abs(n), 'day')} overdue`
  if (n === 0) return 'Due tonight'
  if (n === 1) return 'Due tomorrow'
  return `Due in ${plural(n, 'day')}`
}

const canSubmit = (a) => ['pending', 'due-soon', 'overdue', 'needs-revision'].includes(a.status)
const actionLabel = (a) => (a.status === 'needs-revision' ? 'Resubmit' : canSubmit(a) ? 'Submit' : 'View')

const selectedId = ref(null)
const panelOpen = ref(true)
const defaultRow = computed(
  () => store.rows.find((a) => a.status === 'due-soon') ?? store.rows[0] ?? null
)
const selected = computed(() => {
  if (!panelOpen.value) return null
  return store.rows.find((a) => a.id === selectedId.value) ?? defaultRow.value
})

const message = ref({ type: '', text: '' })

function select(id) {
  selectedId.value = id
  panelOpen.value = true
  message.value = { type: '', text: '' }
}

function rowSub(a) {
  const base =
    a.status === 'graded'
      ? `${a.grade}/${a.points} · Graded`
      : a.status === 'overdue'
        ? dueNote(a)
        : `${a.points} points possible`
  if (selected.value?.id !== a.id) return base
  return ['pending', 'due-soon'].includes(a.status) ? `Selected · ${dueNote(a)}` : `Selected · ${base}`
}

const callout = computed(() => {
  const a = selected.value
  if (!a) return null
  const when = `${fmtDate(a.due)} · 11:59 PM ET`
  const by = {
    'due-soon': { tone: 'amber', title: dueNote(a) },
    pending: { tone: 'indigo', title: dueNote(a) },
    overdue: { tone: 'red', title: dueNote(a) },
    submitted: { tone: 'green', title: 'Submitted' },
    late: { tone: 'amber', title: 'Submitted late' },
    'needs-revision': { tone: 'amber', title: 'Needs revision' },
    graded: { tone: 'green', title: `Graded · ${a.grade}/${a.points}` },
  }
  const c = by[a.status] ?? { tone: 'indigo', title: dueNote(a) }
  return { ...c, when, meta: `${a.points} points · Individual assignment` }
})

const fileInput = ref(null)
const ALLOWED = ['pdf', 'docx', 'zip']
const MAX_BYTES = 20 * 1024 * 1024

function pickFile() {
  message.value = { type: '', text: '' }
  fileInput.value?.click()
}

function onAction(a) {
  select(a.id)
  if (canSubmit(a)) pickFile()
}

function onFile(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  const a = selected.value
  if (!file || !a) return

  const ext = file.name.split('.').pop().toLowerCase()
  if (!ALLOWED.includes(ext)) {
    message.value = { type: 'error', text: 'Unsupported file type. Use PDF, DOCX or ZIP.' }
    return
  }
  if (file.size > MAX_BYTES) {
    message.value = { type: 'error', text: 'File is larger than 20 MB.' }
    return
  }
  const ok = store.submit(a.id, file.name)
  message.value = ok
    ? { type: 'success', text: `Submitted ${file.name}` }
    : { type: 'error', text: 'Assignment not found.' }
}

const pages = computed(() => Array.from({ length: store.pageCount }, (_, i) => i + 1))
const rangeStart = computed(() => (store.filtered.length ? (store.page - 1) * store.pageSize + 1 : 0))
const rangeEnd = computed(() => Math.min(store.page * store.pageSize, store.filtered.length))

const banner = computed(() => {
  const parts = [`${plural(store.notSubmitted.length, 'assignment')} not yet submitted.`]
  const rev = store.needsRevision.map((a) => a.title)
  if (rev.length) parts.push(`${rev.join(', ')} also ${rev.length === 1 ? 'needs' : 'need'} revision.`)
  parts.push('All deadlines are at 11:59 PM local workspace time.')
  return parts.join(' ')
})
</script>

<template>
  <div class="asg">
    <!-- Header -->
    <header class="asg-head">
      <div>
        <h1 class="asg-title">Assignments</h1>
        <p class="asg-sub">Track deadlines, review the brief, and send in your best work.</p>
      </div>
      <div class="asg-semester">
        <label for="asg-semester">Semester</label>
        <div class="asg-select">
          <select id="asg-semester">
            <option>{{ semester }}</option>
          </select>
        </div>
      </div>
    </header>

    <!-- Status tabs -->
    <div class="asg-tabs" role="tablist">
      <button
        v-for="t in store.tabs"
        :key="t.key"
        type="button"
        role="tab"
        class="asg-tab"
        :class="{ 'is-active': store.tab === t.key }"
        :aria-selected="store.tab === t.key"
        @click="store.tab = t.key"
      >
        {{ t.label }} · {{ t.count }}
      </button>
    </div>

    <!-- Filters -->
    <div class="asg-filters">
      <div class="asg-field">
        <label for="asg-search">Search assignments</label>
        <input id="asg-search" v-model="store.search" class="asg-input" type="text" placeholder="Search assignment titles..." />
      </div>
      <div class="asg-field">
        <label for="asg-course">Course</label>
        <div class="asg-select">
          <select id="asg-course" v-model="store.course">
            <option value="">All courses</option>
            <option v-for="c in store.courseOptions" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>
      </div>
      <div class="asg-field">
        <label for="asg-sort">Sort by</label>
        <div class="asg-select">
          <select id="asg-sort" v-model="store.sort">
            <option v-for="o in sortOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Body -->
    <div class="asg-body" :class="{ 'asg-body--single': !selected }">
      <div class="asg-main">
        <section class="asg-card">
          <div class="asg-card-head">
            <h2>All assignments</h2>
            <span class="asg-muted">
              {{ store.filtered.length }} {{ store.filtered.length === 1 ? 'record' : 'records' }}
            </span>
          </div>

          <div class="asg-scroll">
            <div class="asg-table">
              <div class="asg-thead">
                <span>Title</span><span>Course</span><span>Due Date</span>
                <span>Status</span><span>Points</span><span>Action</span>
              </div>

              <ul class="asg-rows">
                <li
                  v-for="a in store.paged"
                  :key="a.id"
                  class="asg-row"
                  :class="{ 'is-selected': selected?.id === a.id }"
                  tabindex="0"
                  @click="select(a.id)"
                  @keydown.enter="select(a.id)"
                >
                  <div class="asg-cell-title">
                    <strong>{{ a.title }}</strong>
                    <small>{{ rowSub(a) }}</small>
                  </div>
                  <span class="asg-cell">{{ a.courseCode }}</span>
                  <span class="asg-cell">{{ fmtDate(a.due) }}</span>
                  <span>
                    <span class="asg-pill" :class="meta(a.status).cls">
                      <i class="asg-dot" />{{ meta(a.status).label }}
                    </span>
                  </span>
                  <span class="asg-cell">{{ a.points }}</span>
                  <button
                    type="button"
                    class="asg-btn"
                    :class="canSubmit(a) ? 'asg-btn--black' : 'asg-btn--soft'"
                    @click.stop="onAction(a)"
                  >
                    {{ actionLabel(a) }}
                  </button>
                </li>
                <li v-if="!store.paged.length" class="asg-empty">No assignments match your filters.</li>
              </ul>
            </div>
          </div>

          <div class="asg-pager">
            <span class="asg-muted">
              Showing {{ rangeStart }}–{{ rangeEnd }} of {{ store.filtered.length }} assignments
            </span>
            <div class="asg-pager-btns">
              <button type="button" class="asg-page-btn" :disabled="store.page <= 1" @click="store.page--">Previous</button>
              <button
                v-for="p in pages"
                :key="p"
                type="button"
                class="asg-page-btn asg-page-num"
                :class="{ 'is-active': p === store.page }"
                @click="store.page = p"
              >
                {{ p }}
              </button>
              <button type="button" class="asg-page-btn" :disabled="store.page >= store.pageCount" @click="store.page++">Next</button>
            </div>
          </div>
        </section>

        <div class="asg-banner">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" />
          </svg>
          <span>{{ banner }}</span>
        </div>
      </div>

      <!-- Details panel -->
      <Transition name="turnly-slide" mode="out-in">
        <StudentAssignmentsDetailPanel
          v-if="selected"
          :key="selected.id"
          :assignment="selected"
          :status-meta="meta(selected.status)"
          :callout="callout"
          :can-submit="canSubmit(selected)"
          :message="message"
          @close="panelOpen = false"
          @pick-file="pickFile"
        />
      </Transition>
    </div>

    <input ref="fileInput" type="file" hidden accept=".pdf,.docx,.zip" @change="onFile" />

    <footer class="asg-foot">Turnly · {{ semester }} · All times shown in local workspace time</footer>
  </div>
</template>

<style src="~/assets/css/student-assignments.css"></style>
