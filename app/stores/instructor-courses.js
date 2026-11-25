import { defineStore } from 'pinia'
import { apiFetch } from '~/utils/api'

let uid = 100

export const useInstructorCoursesStore = defineStore('instructor-courses', {
  state: () => ({
    loaded: false,
    workspace: '',
    courses: [],
    assignments: [],
    students: [],
    footer: '',
    tab: 'active', // 'active' | 'archived'
    search: '',
    selectedCourseId: null,
    modal: null, // { type: 'create' | 'manage-course' | 'view-student' | 'roster' | 'assignment', id? }
    toast: ''
  }),

  getters: {
    activeCourses: (s) => s.courses.filter((c) => !c.archived),
    archivedCourses: (s) => s.courses.filter((c) => c.archived),
    visibleCourses() { return this.tab === 'active' ? this.activeCourses : this.archivedCourses },
    selectedCourse() { return this.courses.find((c) => c.id === this.selectedCourseId) ?? null },
    courseStudents() { return this.students.filter((x) => x.courseId === this.selectedCourseId) },
    rosterRows() {
      const q = this.search.trim().toLowerCase()
      return this.courseStudents.filter((x) => !q || x.name.toLowerCase().includes(q))
    },
    awaiting() { return this.courseStudents.filter((x) => x.reviewStatus === 'needs-review').length },
    dueSoon() { return this.assignments.find((a) => a.courseId === this.selectedCourseId && a.dueSoon) ?? null },

    modalStudent() { return this.modal?.type === 'view-student' ? this.students.find((x) => x.id === this.modal.id) ?? null : null },
    modalCourse() { return this.modal?.type === 'manage-course' ? this.courses.find((c) => c.id === this.modal.id) ?? null : null },
    modalAssignment() { return this.modal?.type === 'assignment' ? this.assignments.find((a) => a.id === this.modal.id) ?? null : null },

    stats() {
      const act = this.activeCourses
      const first = act[0]
      const published = act.reduce((n, c) => n + c.publishedAssignments, 0)
      const review = this.students.filter((x) => x.reviewStatus === 'needs-review' && act.some((c) => c.id === x.courseId)).length
      return [
        { id: 'active', label: 'Active courses', value: act.length, hint: act.length ? this.workspace : 'No active courses' },
        { id: 'enrolled', label: 'Enrolled students', value: act.reduce((n, c) => n + c.students, 0), hint: first ? `${first.code} · ${first.section}` : '—' },
        { id: 'published', label: 'Published assignments', value: published, hint: !published ? 'Nothing published yet' : `${published === 2 ? 'Both' : 'All'} visible to students` },
        { id: 'review', label: 'To review', value: review, hint: this.assignments.find((a) => a.dueSoon)?.title ?? 'Nothing waiting' }
      ]
    }
  },

  actions: {
    async load() {
      if (this.loaded) return
      const data = await apiFetch('instructor-courses')
      if (!data || !Array.isArray(data.courses) || !Array.isArray(data.assignments) || !Array.isArray(data.students)) {
        throw new TypeError('The instructor courses API response is invalid.')
      }

      this.workspace = data.workspace
      this.courses = data.courses
      this.assignments = data.assignments
      this.students = data.students
      this.footer = data.footer
      this.selectedCourseId = this.courses[0]?.id ?? null
      this.loaded = true
    },

    setTab(t) {
      this.tab = t
      this.keepSelectionVisible()
    },
    keepSelectionVisible() {
      if (!this.visibleCourses.some((c) => c.id === this.selectedCourseId)) this.selectedCourseId = this.visibleCourses[0]?.id ?? null
    },
    selectCourse(id) { this.selectedCourseId = id },
    openModal(type, id = null) { this.modal = { type, id } },
    closeModal() { this.modal = null },

    createCourse({ code, title, section }) {
      code = code.trim(); title = title.trim(); section = section.trim() || 'Section A'
      if (!code || !title) return false
      const letter = (section.match(/[A-Za-z0-9]$/)?.[0] ?? 'A').toUpperCase()
      const course = {
        id: `c${++uid}`, code, title, term: 'Fall 2026', section, students: 0, publishedAssignments: 0,
        enrollmentCode: `${code.replace(/\s+/g, '').toUpperCase()}-F26-${letter}`, archived: false
      }
      this.courses.push(course)
      this.tab = 'active'
      this.selectedCourseId = course.id
      this.closeModal()
      this.flash(`${code} created`)
      return true
    },
    toggleArchive(id) {
      const c = this.courses.find((x) => x.id === id)
      c.archived = !c.archived
      this.keepSelectionVisible()
      this.closeModal()
      this.flash(c.archived ? `${c.code} archived` : `${c.code} restored`)
    },

    addStudent(name) {
      name = name.trim()
      if (!name || !this.selectedCourse) return false
      this.students.push({
        id: `s${++uid}`, courseId: this.selectedCourseId, name, section: this.selectedCourse.section,
        report: 'Not submitted', reviewStatus: 'not-submitted', sql: 'Pending'
      })
      this.selectedCourse.students += 1
      this.flash(`${name} added`)
      return true
    },
    removeStudent(id) {
      const i = this.students.findIndex((x) => x.id === id)
      if (i < 0) return
      const [gone] = this.students.splice(i, 1)
      this.selectedCourse.students = Math.max(0, this.selectedCourse.students - 1)
      this.flash(`${gone.name} removed`)
    },
    markReviewed(id, score) {
      const n = Number(score)
      if (score === '' || !(n >= 0 && n <= 100)) return this.flash('Enter a score from 0 to 100')
      const s = this.students.find((x) => x.id === id)
      s.score = n
      s.reviewStatus = 'reviewed'
      s.report = `${n} / 100`
      this.closeModal()
      this.flash(`${s.name} reviewed`)
    },

    async copyCode() {
      try { await navigator.clipboard.writeText(this.selectedCourse.enrollmentCode) } catch {}
      this.flash('Enrollment code copied')
    },
    flash(msg) {
      this.toast = msg
      clearTimeout(this._t)
      this._t = setTimeout(() => (this.toast = ''), 2200)
    }
  }
})