<script setup lang="ts">
import { computed, onMounted, ref, type Component } from 'vue'
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  MessageSquareText,
  Megaphone,
  X,
} from 'lucide-vue-next'
import { apiFetch } from '~/utils/api'
import { useEscapeKey } from '~/composables/useEscapeKey'
import { useSettingsStore } from '~/stores/settings'

type Id = string | number
type NotificationKind = 'assignment' | 'submission' | 'grade' | 'feedback' | 'announcement'
type Category = NotificationKind | 'all'
type NotificationItem = Readonly<{
  id: string
  kind: NotificationKind
  title: string
  message: string
  date: string | null
  to: string
}>
type StudentAssignment = {
  id: Id
  userId: Id
  title: string
  courseCode: string
  status: string
  dueDate: string
  submittedAt?: string | null
}
type GradebookAssignment = {
  id: Id
  title: string
  courseCode: string
  points: number
}
type GradeRecord = {
  id: Id
  userId: Id
  assignmentId: Id
  status: string
  score?: number | null
  gradedAt?: string | null
}
type FeedbackRecord = {
  id: Id
  gradeId: Id
  comment: string
  givenAt?: string | null
}
type GradebookData = {
  assignments: GradebookAssignment[]
  grades: GradeRecord[]
  feedback: FeedbackRecord[]
}
type InstructorAssignment = { title: string }
type InstructorStudent = { id: Id; name: string }
type InstructorEntry = {
  id: Id
  studentId: Id
  status: string
  at?: string | null
}
type InstructorSubmissionsData = {
  assignments: InstructorAssignment[]
  students: InstructorStudent[]
  a1Entries: InstructorEntry[]
}

const emit = defineEmits<{ close: [] }>()
const auth = useAuthStore()
const settings = useSettingsStore()
const notifications = ref<NotificationItem[]>([])
const activeCategory = ref<Category>('all')
const loading = ref(true)
const error = ref('')
const isDarkTheme = computed(() => settings.saved.appearance.theme !== 'light')

const categories: { id: Category; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'assignment', label: 'Assignments' },
  { id: 'submission', label: 'Submissions' },
  { id: 'grade', label: 'Grades' },
  { id: 'feedback', label: 'Feedback' },
  { id: 'announcement', label: 'Announcements' },
]

const notificationIcons: Record<NotificationKind, Component> = {
  assignment: CalendarClock,
  submission: ClipboardCheck,
  grade: GraduationCap,
  feedback: MessageSquareText,
  announcement: Megaphone,
}

const visibleNotifications = computed(() =>
  activeCategory.value === 'all'
    ? notifications.value
    : notifications.value.filter(item => item.kind === activeCategory.value)
)

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isId(value: unknown): value is Id {
  return typeof value === 'string' || typeof value === 'number'
}

function isNullableString(value: unknown): value is string | null | undefined {
  return value == null || typeof value === 'string'
}

function isStudentAssignment(value: unknown): value is StudentAssignment {
  return isRecord(value) &&
    isId(value.id) &&
    isId(value.userId) &&
    typeof value.title === 'string' &&
    typeof value.courseCode === 'string' &&
    typeof value.status === 'string' &&
    typeof value.dueDate === 'string' &&
    isNullableString(value.submittedAt)
}

function isGradebookAssignment(value: unknown): value is GradebookAssignment {
  return isRecord(value) &&
    isId(value.id) &&
    typeof value.title === 'string' &&
    typeof value.courseCode === 'string' &&
    typeof value.points === 'number'
}

function isGradeRecord(value: unknown): value is GradeRecord {
  return isRecord(value) &&
    isId(value.id) &&
    isId(value.userId) &&
    isId(value.assignmentId) &&
    typeof value.status === 'string' &&
    (value.score == null || typeof value.score === 'number') &&
    isNullableString(value.gradedAt)
}

function isFeedbackRecord(value: unknown): value is FeedbackRecord {
  return isRecord(value) &&
    isId(value.id) &&
    isId(value.gradeId) &&
    typeof value.comment === 'string' &&
    isNullableString(value.givenAt)
}

function isGradebookData(value: unknown): value is GradebookData {
  return isRecord(value) &&
    Array.isArray(value.assignments) &&
    value.assignments.every(isGradebookAssignment) &&
    Array.isArray(value.grades) &&
    value.grades.every(isGradeRecord) &&
    Array.isArray(value.feedback) &&
    value.feedback.every(isFeedbackRecord)
}

function isInstructorAssignment(value: unknown): value is InstructorAssignment {
  return isRecord(value) && typeof value.title === 'string'
}

function isInstructorStudent(value: unknown): value is InstructorStudent {
  return isRecord(value) && isId(value.id) && typeof value.name === 'string'
}

function isInstructorEntry(value: unknown): value is InstructorEntry {
  return isRecord(value) &&
    isId(value.id) &&
    isId(value.studentId) &&
    typeof value.status === 'string' &&
    isNullableString(value.at)
}

function isInstructorSubmissionsData(value: unknown): value is InstructorSubmissionsData {
  return isRecord(value) &&
    Array.isArray(value.assignments) &&
    value.assignments.every(isInstructorAssignment) &&
    Array.isArray(value.students) &&
    value.students.every(isInstructorStudent) &&
    Array.isArray(value.a1Entries) &&
    value.a1Entries.every(isInstructorEntry)
}

function dateLabel(value: string | null) {
  if (!value) return ''
  const dateValue = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value
  const date = new Date(dateValue)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function sortNotifications(items: NotificationItem[]) {
  return [...items].sort((a, b) =>
    new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime()
  )
}

async function loadStudentNotifications() {
  const [assignmentResponse, gradebookResponse]: [unknown, unknown] = await Promise.all([
    apiFetch('assignments'),
    apiFetch('gradebook'),
  ])
  if (!Array.isArray(assignmentResponse) || !assignmentResponse.every(isStudentAssignment)) {
    throw new TypeError('The assignments API response is invalid.')
  }
  if (!isGradebookData(gradebookResponse)) {
    throw new TypeError('The gradebook API response is invalid.')
  }

  const userId = auth.user?.id
  if (userId == null) throw new Error('A signed-in user is required to load notifications.')

  const items: NotificationItem[] = []
  for (const assignment of assignmentResponse) {
    if (String(assignment.userId) !== String(userId)) continue

    const due = new Date(assignment.dueDate)
    if (Number.isNaN(due.getTime())) {
      throw new TypeError(`Assignment ${assignment.id} has an invalid due date.`)
    }

    if (['pending', 'due-soon', 'overdue'].includes(assignment.status)) {
      const overdue = due.getTime() < Date.now()
      items.push({
        id: `assignment-${assignment.id}`,
        kind: 'assignment',
        title: overdue ? 'Assignment overdue' : 'Upcoming assignment',
        message: `${assignment.title} · ${assignment.courseCode} · Due ${dateLabel(assignment.dueDate)}`,
        date: assignment.dueDate,
        to: '/student/assignments',
      })
    } else if (['submitted', 'late'].includes(assignment.status)) {
      items.push({
        id: `submission-${assignment.id}`,
        kind: 'submission',
        title: assignment.status === 'late' ? 'Late submission received' : 'Submission received',
        message: `${assignment.title} · ${assignment.courseCode}`,
        date: assignment.submittedAt ?? null,
        to: '/student/submissions',
      })
    }
  }

  const userGrades = gradebookResponse.grades.filter(
    grade => String(grade.userId) === String(userId)
  )
  const assignmentById = new Map<string, GradebookAssignment>()
  for (const assignment of gradebookResponse.assignments) {
    assignmentById.set(String(assignment.id), assignment)
  }
  const gradeById = new Map<string, GradeRecord>()
  for (const grade of userGrades) {
    gradeById.set(String(grade.id), grade)
    if (grade.status !== 'graded' || grade.score == null) continue

    const assignment = assignmentById.get(String(grade.assignmentId))
    if (!assignment) {
      throw new TypeError(`Grade ${grade.id} references an unknown assignment.`)
    }
    items.push({
      id: `grade-${grade.id}`,
      kind: 'grade',
      title: 'Grade posted',
      message: `${assignment.title} · ${assignment.courseCode} · ${grade.score} / ${assignment.points}`,
      date: grade.gradedAt ?? null,
      to: '/student/grades',
    })
  }

  for (const feedback of gradebookResponse.feedback) {
    const grade = gradeById.get(String(feedback.gradeId))
    if (!grade) continue
    const assignment = assignmentById.get(String(grade.assignmentId))
    if (!assignment) {
      throw new TypeError(`Feedback ${feedback.id} references an unknown assignment.`)
    }
    items.push({
      id: `feedback-${feedback.id}`,
      kind: 'feedback',
      title: 'Instructor feedback',
      message: `${assignment.title} · ${assignment.courseCode} · ${feedback.comment}`,
      date: feedback.givenAt ?? null,
      to: '/student/grades',
    })
  }

  notifications.value = sortNotifications(items)
}

async function loadInstructorNotifications() {
  const response: unknown = await apiFetch('instructor-submissions')
  if (!isInstructorSubmissionsData(response)) {
    throw new TypeError('The instructor submissions API response is invalid.')
  }

  const assignment = response.assignments[0]
  if (!assignment && response.a1Entries.some(entry => entry.status === 'needs-review')) {
    throw new TypeError('The instructor submissions response is missing its assignment.')
  }
  if (!assignment) {
    notifications.value = []
    return
  }

  const studentById = new Map(
    response.students.map(student => [String(student.id), student.name])
  )
  notifications.value = sortNotifications(
    response.a1Entries
      .filter(entry => entry.status === 'needs-review')
      .map(entry => ({
        id: `submission-${entry.id}`,
        kind: 'submission',
        title: 'Submission needs review',
        message: `${studentById.get(String(entry.studentId)) ?? 'A student'} submitted ${assignment.title}.`,
        date: entry.at ?? null,
        to: '/instructor/submissions',
      }))
  )
}

async function loadNotifications() {
  loading.value = true
  error.value = ''
  try {
    const role = String(auth.user?.role ?? '').toLowerCase()
    if (role === 'student') {
      await loadStudentNotifications()
    } else if (role === 'instructor') {
      await loadInstructorNotifications()
    } else {
      throw new Error('Notifications are unavailable for this account.')
    }
  } catch (cause) {
    console.error('Unable to load notifications.', cause)
    error.value = 'Notifications could not be loaded. Try again.'
  } finally {
    loading.value = false
  }
}

useEscapeKey(() => emit('close'))
onMounted(() => {
  void loadNotifications()
})
</script>

<template>
  <div class="notification-dropdown" :class="{ 'is-dark': isDarkTheme }">
    <section
      id="notification-panel"
      class="notification-modal"
      role="dialog"
      aria-modal="false"
      aria-labelledby="notification-title"
    >
      <header class="notification-header">
        <div class="notification-heading">
          <span class="notification-heading-icon"><Bell :size="18" /></span>
          <div>
            <h2 id="notification-title">Notifications</h2>
            <p>Assignments, submissions, grades, and feedback</p>
          </div>
        </div>
        <button class="notification-close" type="button" aria-label="Close notifications" @click="emit('close')">
          <X :size="18" />
        </button>
      </header>

      <div class="notification-categories">
        <label class="notification-category-filter">
          <span>Filter by</span>
          <select v-model="activeCategory" aria-label="Notification category">
            <option
              v-for="category in categories"
              :key="category.id"
              :value="category.id"
            >
              {{ category.label }}
            </option>
          </select>
        </label>
      </div>

      <p v-if="loading" class="notification-state" role="status">Loading notifications…</p>
      <div v-else-if="error" class="notification-state notification-error" role="alert">
        <p>{{ error }}</p>
        <button type="button" @click="loadNotifications">Try again</button>
      </div>
      <div v-else-if="!visibleNotifications.length" class="notification-state">
        <Megaphone :size="24" aria-hidden="true" />
        <p>
          {{ activeCategory === 'announcement'
            ? 'No course announcements are available.'
            : 'You’re all caught up.' }}
        </p>
      </div>
      <ul v-else class="notification-list">
        <li v-for="item in visibleNotifications" :key="item.id">
          <NuxtLink :to="item.to" class="notification-item" @click="emit('close')">
            <span class="notification-type-icon" :class="`type-${item.kind}`">
              <component :is="notificationIcons[item.kind]" :size="17" aria-hidden="true" />
            </span>
            <span class="notification-copy">
              <strong>{{ item.title }}</strong>
              <span>{{ item.message }}</span>
              <time v-if="item.date" :datetime="item.date">{{ dateLabel(item.date) }}</time>
            </span>
            <CheckCircle2 class="notification-open-icon" :size="15" aria-hidden="true" />
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.notification-dropdown {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  z-index: 100;
  width: min(440px, calc(100vw - 32px));
}

.notification-modal {
  display: flex;
  flex-direction: column;
  width: min(620px, 100%);
  max-height: min(680px, calc(100dvh - 100px));
  overflow: hidden;
  border: 1px solid #e6e9f0;
  border-radius: 14px;
  background: #fff;
  color: #172033;
  box-shadow: 0 24px 70px rgba(15, 23, 42, .22);
}

.notification-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 22px 16px;
  border-bottom: 1px solid #edf0f5;
}

.notification-heading {
  display: flex;
  align-items: center;
  gap: 12px;
}

.notification-heading-icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: #f1f4f9;
  color: #34425a;
}

.notification-header h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 750;
}

.notification-header p {
  margin: 4px 0 0;
  color: #7b8799;
  font-size: 11px;
}

.notification-close {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #64748b;
  cursor: pointer;
}

.notification-close:hover {
  background: #f1f4f9;
  color: #172033;
}

.notification-categories {
  display: flex;
  align-items: center;
  padding: 12px 20px;
  border-bottom: 1px solid #edf0f5;
}

.notification-category-filter {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #66748a;
  font-size: 11px;
}

.notification-category-filter select {
  min-width: 160px;
  padding: 7px 10px;
  border: 1px solid #e4e8ef;
  border-radius: 7px;
  background-color: #fff;
  color: #172033;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.notification-category-filter select:focus-visible {
  outline: 2px solid #8a9df0;
  outline-offset: 2px;
}

.notification-list {
  display: grid;
  gap: 0;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  margin: 0;
  padding: 0;
  list-style: none;
}

.notification-list li + li {
  border-top: 1px solid #edf0f5;
}

.notification-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 15px 20px;
  color: inherit;
  text-decoration: none;
}

.notification-item:hover {
  background: #f8f9fc;
}

.notification-type-icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  border-radius: 10px;
}

.type-assignment { background: #fff3d9; color: #98650b; }
.type-submission { background: #e8f0ff; color: #3c65b5; }
.type-grade { background: #e5f6f1; color: #087c68; }
.type-feedback { background: #f1eafe; color: #7651a5; }
.type-announcement { background: #fff0dc; color: #a45b08; }

.notification-copy {
  display: grid;
  min-width: 0;
  flex: 1;
  gap: 4px;
}

.notification-copy strong {
  font-size: 12px;
}

.notification-copy > span {
  color: #59677d;
  font-size: 11px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.notification-copy time {
  color: #8994a5;
  font-size: 10px;
}

.notification-open-icon {
  margin-top: 2px;
  color: #a4adbb;
}

.notification-state {
  display: grid;
  justify-items: center;
  gap: 10px;
  margin: 0;
  padding: 48px 20px;
  color: #7b8799;
  font-size: 12px;
  text-align: center;
}

.notification-state p {
  margin: 0;
}

.notification-error {
  color: #a73540;
}

.notification-error button {
  padding: 7px 12px;
  border: 1px solid #e6e9f0;
  border-radius: 7px;
  background: #fff;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.notification-dropdown.is-dark .notification-modal {
  border-color: #293244;
  background: #151b28;
  color: #e8ecf4;
  box-shadow: 0 24px 70px rgba(0, 0, 0, .45);
}

.notification-dropdown.is-dark .notification-header,
.notification-dropdown.is-dark .notification-categories,
.notification-dropdown.is-dark .notification-list li + li {
  border-color: #293244;
}

.notification-dropdown.is-dark .notification-heading-icon,
.notification-dropdown.is-dark .notification-close:hover {
  border-color: #354056;
  background: #20293a;
  color: #e8ecf4;
}

.notification-dropdown.is-dark .notification-category-filter,
.notification-dropdown.is-dark .notification-header p,
.notification-dropdown.is-dark .notification-close {
  color: #9aa6ba;
}

.notification-dropdown.is-dark .notification-category-filter select {
  border-color: #354056;
  background-color: #20293a;
  color: #e8ecf4;
}

.notification-dropdown.is-dark .notification-item:hover {
  background: #1b2332;
}

.notification-dropdown.is-dark .notification-copy > span {
  color: #aab4c5;
}

.notification-dropdown.is-dark .notification-state {
  color: #9aa6ba;
}

.notification-dropdown.is-dark .notification-error {
  color: #ff8f94;
}

.notification-dropdown.is-dark .notification-error button {
  border-color: #354056;
  background: #20293a;
  color: #e8ecf4;
}

.notification-dropdown.is-dark .notification-error button:hover {
  background: #293244;
}

@media (max-width: 520px) {
  .notification-dropdown {
    top: 100%;
    right: 12px;
    width: min(440px, calc(100vw - 24px));
    max-height: calc(100dvh - 80px);
  }

  .notification-modal {
    max-height: calc(100dvh - 80px);
  }

  .notification-categories { padding: 10px 14px; }
}
</style>
