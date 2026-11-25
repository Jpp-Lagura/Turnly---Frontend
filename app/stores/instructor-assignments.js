import { defineStore } from 'pinia'
import { apiFetch } from '~/utils/api'

let uid = 100
const DAY = 864e5
const fmt = (iso) => {
  const d = new Date(iso)
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return `${date} · ${time}`
}

export const SORTS = { due: 'Due date', title: 'Title (A–Z)', submitted: 'Most submitted' }

export const useInstructorAssignmentsStore = defineStore('instructor-assignments', {
  state: () => ({
    loaded: false,
    today: '',
    course: { students: 0 },
    assignments: [],
    submissions: [],
    footer: '',
    tab: 'all', // 'all' | 'published' | 'draft'
    sort: 'due',
    sortOpen: false,
    search: '',
    modal: null, // { type: 'create' | 'edit' | 'submissions' | 'course', id? }
    toast: ''
  }),

  getters: {
    cards() {
      const todayMs = new Date(`${this.today}T00:00:00`).getTime()
      return this.assignments.map((a) => {
        const needReview = this.submissions.filter((s) => s.assignmentId === a.id && s.status === 'needs-review').length
        const published = a.status === 'published'
        const dueMs = new Date(a.dueAt).getTime()
        const days = (dueMs - todayMs) / DAY
        const yet = Math.max(0, a.total - a.submitted)
        const done = published && a.total > 0 && a.graded >= a.total

        const pills = [published ? ['Published', 'tl-pill-green'] : ['Draft', 'tl-pill-dark']]
        if (published && !done && days >= 0 && days <= 3) pills.push(['Due Soon', 'tl-pill-amber'])
        if (done) pills.push(['Graded', 'tl-pill-green'])

        let line
        if (!published) line = ['Not visible to students yet', `${a.points} points`]
        else if (needReview) line = [`${needReview} need review`, yet ? `${yet} yet to submit` : 'All submitted', `${a.points} points`]
        else line = [`${a.graded} published grades`, 'No outstanding reviews', `${a.points} points`]

        return {
          ...a, needReview, published, dueMs, pills,
          dueLabel: fmt(a.dueAt),
          pct: a.total ? Math.round((a.submitted / a.total) * 100) : 0,
          line: line.join(' · '),
          primary: !published ? 'Publish assignment' : needReview ? 'Review submissions' : 'View submissions'
        }
      })
    },

    counts() {
      return {
        all: this.assignments.length,
        published: this.assignments.filter((a) => a.status === 'published').length,
        draft: this.assignments.filter((a) => a.status === 'draft').length
      }
    },

    visible() {
      const q = this.search.trim().toLowerCase()
      const todayMs = new Date(`${this.today}T00:00:00`).getTime()
      const list = this.cards.filter((c) => (this.tab === 'all' || c.status === this.tab) && (!q || c.title.toLowerCase().includes(q)))
      const by = {
        due: (a, b) => Math.abs(a.dueMs - todayMs) - Math.abs(b.dueMs - todayMs), // nearest deadline first
        title: (a, b) => a.title.localeCompare(b.title),
        submitted: (a, b) => b.submitted - a.submitted
      }
      return [...list].sort(by[this.sort])
    },

    topReview() { return [...this.cards].filter((c) => c.published && c.needReview).sort((a, b) => b.needReview - a.needReview)[0] ?? null },

    progress() {
      const top = this.topReview
      if (!top) return null
      const draft = this.submissions.find((s) => s.assignmentId === top.id && s.status === 'needs-review' && s.draftScore != null)
      return { id: top.id, title: top.title, count: top.needReview, draft }
    },

    stats() {
      const pub = this.assignments.filter((a) => a.status === 'published')
      const sum = (key) => pub.reduce((n, a) => n + a[key], 0)
      const review = this.cards.filter((c) => c.published).reduce((n, c) => n + c.needReview, 0)
      const graded = pub.filter((a) => a.graded > 0).map((a) => `${a.graded} ${a.unit}`)
      return [
        { id: 'published', label: 'Published assignments', value: pub.length, hint: `Available to all ${this.course.students} students` },
        { id: 'submissions', label: 'Total submissions', value: sum('submitted'), hint: `Across ${sum('total')} expected submissions` },
        { id: 'review', label: 'To review', value: review, hint: this.topReview?.title ?? 'Nothing waiting' },
        { id: 'grades', label: 'Published grades', value: sum('graded'), hint: graded.join(' · ') || 'No grades yet' }
      ]
    },

    modalAssignment() { return this.modal?.id ? this.cards.find((a) => a.id === this.modal.id) ?? null : null },
    modalSubs() { return this.modal?.type === 'submissions' ? this.submissions.filter((s) => s.assignmentId === this.modal.id) : [] }
  },

  actions: {
    async load() {
      if (this.loaded) return
      const data = await apiFetch('instructor-assignments')
      if (!data || !Array.isArray(data.assignments) || !Array.isArray(data.submissions) || !data.course) {
        throw new TypeError('The instructor assignments API response is invalid.')
      }

      this.today = data.today
      this.course = data.course
      this.assignments = data.assignments
      this.submissions = data.submissions
      this.footer = data.footer
      this.loaded = true
    },

    setTab(t) { this.tab = t },
    setSort(k) { this.sort = k; this.sortOpen = false },
    openModal(type, id = null) { this.modal = { type, id }; this.sortOpen = false },
    closeModal() { this.modal = null },

    createAssignment(form, publish) {
      const title = form.title.trim()
      if (!title || !form.dueAt) return false
      this.assignments.push({
        id: `a${++uid}`, title, description: form.description.trim(), dueAt: form.dueAt,
        points: Math.max(1, Number(form.points) || 100), status: publish ? 'published' : 'draft',
        submitted: 0, total: this.course.students, graded: 0, unit: 'submissions'
      })
      this.closeModal()
      this.flash(publish ? 'Assignment published' : 'Draft saved')
      return true
    },
    updateAssignment(id, form) {
      const title = form.title.trim()
      if (!title || !form.dueAt) return false
      Object.assign(this.assignments.find((a) => a.id === id), {
        title, description: form.description.trim(), dueAt: form.dueAt, points: Math.max(1, Number(form.points) || 100)
      })
      this.closeModal()
      this.flash('Changes saved')
      return true
    },
    togglePublish(id) {
      const a = this.assignments.find((x) => x.id === id)
      a.status = a.status === 'published' ? 'draft' : 'published'
      this.closeModal()
      this.flash(a.status === 'published' ? 'Assignment published' : 'Moved to drafts')
    },

    saveDraft(subId, score) {
      const n = Number(score)
      if (score === '' || !(n >= 0 && n <= 100)) return this.flash('Enter a score from 0 to 100')
      this.submissions.find((s) => s.id === subId).draftScore = n
      this.flash('Draft saved')
    },
    publishGrade(subId, score) {
      const n = Number(score)
      if (score === '' || !(n >= 0 && n <= 100)) return this.flash('Enter a score from 0 to 100')
      const s = this.submissions.find((x) => x.id === subId)
      s.status = 'graded'; s.score = n; s.draftScore = null
      this.assignments.find((a) => a.id === s.assignmentId).graded += 1
      this.flash(`${s.name}'s grade published`)
    },

    flash(msg) {
      this.toast = msg
      clearTimeout(this._t)
      this._t = setTimeout(() => (this.toast = ''), 2200)
    }
  }
})