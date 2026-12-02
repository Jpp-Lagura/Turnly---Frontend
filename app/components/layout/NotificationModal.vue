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
import { useEscapeKey } from '~/composables/useEscapeKey'
import { useSettingsStore } from '~/stores/settings'
import { fetchTables, pickInstructorCourse, resolveStudentRecord, toInstructorSubmissionStatus } from '~/utils/db'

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
  const { students, courses, assignments, submissions, feedback } = await fetchTables([
    'students',
    'courses',
    'assignments',
    'submissions',
    'feedback',
  ])

  const userId = auth.user?.id
  if (userId == null) throw new Error('A signed-in user is required to load notifications.')

  const student = resolveStudentRecord(students, userId)
  if (!student) {
    notifications.value = []
    return
  }

  const courseById = new Map(courses.map((c: any) => [String(c.id), c]))
  const assignmentById = new Map(assignments.map((a: any) => [String(a.id), a]))
  const mySubs = submissions.filter((s: any) => String(s.studentId) === String(student.id))
  const subById = new Map(mySubs.map((s: any) => [String(s.id), s]))

  const items: NotificationItem[] = []
  for (const sub of mySubs) {
    const assignment: any = assignmentById.get(String(sub.assignmentId))
    if (!assignment) continue
    const course: any = courseById.get(String(assignment.courseId))
    const courseCode = course?.code || ''

    const due = new Date(assignment.dueDate)
    if (['pending', 'due-soon', 'overdue'].includes(sub.status)) {
      const overdue = !Number.isNaN(due.getTime()) && due.getTime() < Date.now()
      items.push({
        id: `assignment-${assignment.id}`,
        kind: 'assignment',
        title: overdue ? 'Assignment overdue' : 'Upcoming assignment',
        message: `${assignment.title} · ${courseCode} · Due ${dateLabel(assignment.dueDate)}`,
        date: assignment.dueDate,
        to: '/student/assignments',
      })
    } else if (['submitted', 'late'].includes(sub.status)) {
      items.push({
        id: `submission-${sub.id}`,
        kind: 'submission',
        title: sub.status === 'late' ? 'Late submission received' : 'Submission received',
        message: `${assignment.title} · ${courseCode}`,
        date: sub.submittedAt ?? null,
        to: '/student/submissions',
      })
    } else if (sub.status === 'graded' && sub.score != null) {
      items.push({
        id: `grade-${sub.id}`,
        kind: 'grade',
        title: 'Grade posted',
        message: `${assignment.title} · ${courseCode} · ${sub.score} / ${assignment.maxPoints ?? 100}`,
        date: sub.submittedAt ?? null,
        to: '/student/grades',
      })
    }
  }

  for (const fb of feedback as any[]) {
    const sub: any = subById.get(String(fb.submissionId))
    if (!sub) continue
    const assignment: any = assignmentById.get(String(sub.assignmentId))
    if (!assignment) continue
    const course: any = courseById.get(String(assignment.courseId))
    items.push({
      id: `feedback-${fb.id}`,
      kind: 'feedback',
      title: 'Instructor feedback',
      message: `${assignment.title} · ${course?.code || ''} · ${fb.comment}`,
      date: fb.createdAt ?? null,
      to: '/student/grades',
    })
  }

  notifications.value = sortNotifications(items)
}

async function loadInstructorNotifications() {
  const { courses, assignments, submissions, students, faculty } = await fetchTables([
    'courses',
    'assignments',
    'submissions',
    'students',
    'faculty',
  ])

  const primaryCourse = pickInstructorCourse(courses, auth.user, faculty)
  const courseAssigns = assignments.filter((a: any) =>
    primaryCourse ? String(a.courseId) === String(primaryCourse.id) : true
  )
  const assignById = new Map(courseAssigns.map((a: any) => [String(a.id), a]))
  const studentById = new Map(students.map((s: any) => [String(s.id), s.name]))

  notifications.value = sortNotifications(
    submissions
      .filter((s: any) => assignById.has(String(s.assignmentId)) && toInstructorSubmissionStatus(s.status) === 'needs-review')
      .map((s: any) => {
        const assignment: any = assignById.get(String(s.assignmentId))
        return {
          id: `submission-${s.id}`,
          kind: 'submission' as const,
          title: 'Submission needs review',
          message: `${studentById.get(String(s.studentId)) ?? 'A student'} submitted ${assignment?.title ?? 'an assignment'}.`,
          date: s.submittedAt ?? null,
          to: '/instructor/submissions',
        }
      })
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
