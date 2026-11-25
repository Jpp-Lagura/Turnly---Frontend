import { defineStore } from 'pinia'
import { apiFetch } from '~/utils/api'

export const useInstructorDashboardStore = defineStore('instructor-dashboard', {
  state: () => ({
    loaded: false,
    user: {},
    today: {},
    course: {},
    overviewLabel: '',
    assignments: [],
    reviewMeta: {},
    submissions: [],
    calendar: { deadlines: [] },
    footer: '',
    selectedId: null,
    drafts: {}, // { [submissionId]: { score, feedback } }
    toast: ''
  }),

  getters: {
    pending: (s) => s.submissions.filter((x) => x.status === 'needs-review'),
    toReviewCount() { return this.pending.length },
    selected() { return this.submissions.find((x) => x.id === this.selectedId) ?? null },
    position() { return this.pending.findIndex((x) => x.id === this.selectedId) + 1 },
    draft() { return this.drafts[this.selectedId] ?? { score: '', feedback: '' } },
    primaryAssignment: (s) => s.assignments.find((a) => a.primary),

    stats() {
      const a = this.primaryAssignment
      const rate = Math.round((a.submitted / a.total) * 100)
      return [
        { id: 'students', label: 'Students', value: this.course.students, hint: `${a.total - a.submitted} yet to submit`, icon: 'Users', tone: 'neutral' },
        { id: 'submissions', label: 'Submissions', value: a.submitted, hint: `${rate}% submission rate`, icon: 'Copy', tone: 'neutral' },
        { id: 'review', label: 'To Review', value: this.toReviewCount, hint: 'Ready for your feedback', icon: 'ClipboardCheck', tone: 'neutral' },
        { id: 'graded', label: 'Graded', value: a.graded, hint: 'Published to students', icon: 'CheckCircle2', tone: 'success' }
      ]
    },

    monthLabel() {
      const { year, month } = this.today
      return new Date(year, month - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' })
    },
    calendarCells() {
      const { year, month } = this.today
      const offset = (new Date(year, month - 1, 1).getDay() + 6) % 7 // Monday-first
      const days = new Date(year, month, 0).getDate()
      return [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
    }
  },

  actions: {
    async load() {
      if (this.loaded) return
      const data = await apiFetch('instructor-dashboard')
      if (!data || !Array.isArray(data.assignments) || !Array.isArray(data.submissions) || !data.today) {
        throw new TypeError('The instructor dashboard API response is invalid.')
      }

      this.user = data.user
      this.today = data.today
      this.course = data.course
      this.overviewLabel = data.overviewLabel
      this.assignments = data.assignments
      this.reviewMeta = data.reviewMeta
      this.submissions = data.submissions
      this.calendar = data.calendar
      this.footer = data.footer
      this.selectedId = this.submissions[0]?.id ?? null
      this.loaded = true
    },

    select(id) { this.selectedId = id },
    setDraft(patch) {
      this.drafts[this.selectedId] = { ...this.draft, ...patch }
    },
    saveDraft() { this.flash('Draft saved') },
    publishGrade() {
      const score = Number(this.draft.score)
      if (this.draft.score === '' || !(score >= 0 && score <= 100)) return this.flash('Enter a score from 0 to 100')
      const i = this.pending.findIndex((x) => x.id === this.selectedId)
      this.selected.status = 'graded'
      this.primaryAssignment.graded += 1
      this.selectedId = (this.pending[i] ?? this.pending[0])?.id ?? null
      this.flash('Grade published')
    },
    flash(msg) {
      this.toast = msg
      setTimeout(() => (this.toast = ''), 2200)
    }
  }
})