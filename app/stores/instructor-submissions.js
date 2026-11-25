import { defineStore } from 'pinia'
import { apiFetch } from '~/utils/api'

const fmt = (ms) => {
  const d = new Date(ms)
  return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
}

function buildEntries(data) {
  const a1 = data.a1Entries.map((e) => ({ ...e, assignmentId: 'a1', at: e.at ? new Date(e.at).getTime() : null, score: e.score ?? null, draftScore: e.draftScore ?? null }))
  // SQL practice: every student already graded (scores come from the JSON)
  const base = new Date('2026-10-07T08:00').getTime()
  const a2 = data.students.map((s, i) => ({
    id: `b${i + 1}`, assignmentId: 'a2', studentId: s.id, status: 'graded',
    at: base + i * 17 * 60000, score: data.sqlScores[i], draftScore: null
  }))
  return [...a1, ...a2]
}

export const useInstructorSubmissionsStore = defineStore('instructor-submissions', {
  state: () => ({
    loaded: false,
    course: {},
    assignments: [],
    students: [],
    footer: '',
    entries: [],
    assignmentId: 'a1',
    tab: 'needs-review', // 'needs-review' | 'graded' | 'missing' | 'all'
    search: '',
    sortOpen: false,
    selectedId: 'e1',
    inputs: {}, // { [entryId]: { score, feedback } }
    modal: null, // { type: 'review' | 'course' }
    toast: ''
  }),

  getters: {
    assignment() { return this.assignments.find((a) => a.id === this.assignmentId) },

    all() {
      const a = this.assignment
      return this.entries
        .filter((e) => e.assignmentId === a.id)
        .map((e) => {
          const name = this.students.find((s) => s.id === e.studentId).name
          return {
            ...e, name,
            atLabel: e.at ? fmt(e.at) : '—',
            scoreLabel: e.status === 'graded' ? `${e.score} / ${a.points}` : e.draftScore != null ? `${e.draftScore} draft` : '—',
            file: e.size ? `${name.replace(/\s+/g, '')}_${a.fileSuffix}.pdf` : ''
          }
        })
    },

    counts() {
      const c = { 'needs-review': 0, graded: 0, missing: 0, all: this.all.length }
      this.all.forEach((e) => c[e.status]++)
      return c
    },

    rows() {
      const q = this.search.trim().toLowerCase()
      return this.all
        .filter((e) => (this.tab === 'all' || e.status === this.tab) && (!q || e.name.toLowerCase().includes(q)))
        .sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity) || a.name.localeCompare(b.name)) // oldest first
    },

    selected() { return this.all.find((e) => e.id === this.selectedId) ?? null },
    selectedInput() {
      const e = this.selected
      if (!e) return { score: '', feedback: '' }
      return this.inputs[e.id] ?? { score: e.status === 'graded' ? e.score : e.draftScore ?? '', feedback: e.feedback ?? '' }
    },

    stats() {
      const a = this.assignment
      const c = this.counts
      const drafts = this.all.filter((e) => e.status === 'needs-review' && e.draftScore != null).length
      const due = new Date(a.dueAt)
      const dueLabel = `${due.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${due.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
      return [
        { id: 'submitted', label: `${a.kind} submissions`, value: `${c.graded + c['needs-review']} / ${c.all}`, hint: a.title },
        { id: 'review', label: 'Needs review', value: c['needs-review'], hint: !c['needs-review'] ? 'Nothing waiting' : drafts ? `Includes ${drafts} saved draft score${drafts > 1 ? 's' : ''}` : 'No saved drafts' },
        { id: 'graded', label: 'Graded', value: c.graded, hint: 'Published to students' },
        { id: 'missing', label: 'Yet to submit', value: c.missing, hint: `Due ${dueLabel}` }
      ]
    },

    footLine() {
      const n = this.rows.length
      if (this.search.trim()) return `${n} match${n === 1 ? '' : 'es'} for “${this.search.trim()}”`
      if (this.tab === 'needs-review') {
        const dueMs = new Date(this.assignment.dueAt).getTime()
        const late = this.rows.filter((r) => r.at > dueMs).length
        return `Showing all ${n} submissions awaiting review · ${late ? `${late} late` : 'No late submissions'}`
      }
      if (this.tab === 'graded') return `Showing ${n} graded submissions`
      if (this.tab === 'missing') return `Showing ${n} students who haven't submitted`
      return `Showing all ${n} students`
    },

    csv() {
      const q = (v) => `"${String(v).replace(/"/g, '""')}"`
      const head = ['Student', 'Assignment', 'Status', 'Submitted', 'Score']
      const body = this.all.map((e) => [e.name, this.assignment.title, e.status, e.atLabel, e.scoreLabel])
      return [head, ...body].map((r) => r.map(q).join(',')).join('\n')
    }
  },

  actions: {
    async load() {
      if (this.loaded) return
      const data = await apiFetch('instructor-submissions')
      if (!data || !Array.isArray(data.assignments) || !Array.isArray(data.students) || !Array.isArray(data.a1Entries) || !Array.isArray(data.sqlScores)) {
        throw new TypeError('The instructor submissions API response is invalid.')
      }

      this.course = data.course
      this.assignments = data.assignments
      this.students = data.students
      this.footer = data.footer
      this.entries = buildEntries(data)
      this.assignmentId = this.assignments[0]?.id ?? null
      this.selectedId = this.entries[0]?.id ?? null
      this.loaded = true
    },

    setTab(t) {
      this.tab = t
      if (!this.rows.some((r) => r.id === this.selectedId)) this.selectedId = this.rows[0]?.id ?? this.selectedId
    },
    setAssignment(id) {
      this.assignmentId = id
      this.sortOpen = false
      this.tab = this.counts['needs-review'] ? 'needs-review' : 'graded'
      this.selectedId = this.rows[0]?.id ?? null
    },
    select(id) { this.selectedId = id },
    setInput(patch) {
      if (!this.selected) return
      this.inputs[this.selected.id] = { ...this.selectedInput, ...patch }
    },
    openModal(type) { this.modal = { type }; this.sortOpen = false },
    closeModal() { this.modal = null },

    valid(score) {
      const n = Number(score)
      if (score === '' || score == null || !(n >= 0 && n <= this.assignment.points)) {
        this.flash(`Enter a score from 0 to ${this.assignment.points}`)
        return null
      }
      return n
    },
    saveDraft(id, score, feedback) {
      const n = this.valid(score)
      if (n == null) return
      const e = this.entries.find((x) => x.id === id)
      e.draftScore = n
      e.feedback = feedback
      delete this.inputs[id]
      this.flash('Draft saved')
    },
    publishGrade(id, score, feedback) {
      const n = this.valid(score)
      if (n == null) return
      const queue = this.all.filter((r) => r.status === 'needs-review').sort((a, b) => a.at - b.at)
      const i = queue.findIndex((r) => r.id === id)
      const e = this.entries.find((x) => x.id === id)
      const name = this.students.find((s) => s.id === e.studentId).name
      Object.assign(e, { status: 'graded', score: n, draftScore: null, feedback })
      delete this.inputs[id]
      this.selectedId = i < 0 ? id : (queue[i + 1] ?? queue[i - 1])?.id ?? id
      this.closeModal()
      this.flash(`${name}'s grade published`)
    },
    remind(id) {
      const e = this.entries.find((x) => x.id === id)
      e.reminded = true
      this.flash(`Reminder sent to ${this.students.find((s) => s.id === e.studentId).name}`)
    },

    flash(msg) {
      this.toast = msg
      clearTimeout(this._t)
      this._t = setTimeout(() => (this.toast = ''), 2200)
    }
  }
})