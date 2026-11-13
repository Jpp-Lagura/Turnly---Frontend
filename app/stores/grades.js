import { defineStore } from 'pinia'
import data from '~/data/grades.json'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const day = (iso) => new Date(`${iso}T12:00:00`)
const shortDate = (iso) => `${MONTHS[day(iso).getMonth()]} ${day(iso).getDate()}`
const pct = (a) => Math.round((a.score / a.points) * 100)
const mean = (list) => (list.length ? list.reduce((s, n) => s + n, 0) / list.length : null)
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`

const letterFor = (value) => {
  if (value === null) return null
  return data.gradeScale.find((g) => value >= g.min)?.letter ?? 'F'
}

export const useGradesStore = defineStore('grades', {
  state: () => ({
    // Replace with the id of the logged-in student (e.g. from your auth store).
    studentId: 'stu-001',

    semester: data.semester,
    semesters: data.semesters,
    updated: data.updated,
    scale: data.gradeScale,

    students: data.students,
    courses: data.courses,
    catalog: data.assignments, // shared assignments, no scores
    gradeRecords: data.grades, // one record = one student + one assignment
    feedbackRecords: data.feedback
  }),

  getters: {
    student(state) {
      return state.students.find((s) => s.id === state.studentId) ?? null
    },

    updatedLabel(state) {
      return day(state.updated).toLocaleDateString('en-US', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
      })
    },

    semCourses(state) {
      return state.courses.filter((c) => c.semester === state.semester)
    },

    /* Only this student's grade records, joined with the assignment details. */
    records(state) {
      const byId = new Map(state.catalog.map((a) => [a.id, a]))
      return state.gradeRecords
        .filter((g) => g.studentId === state.studentId)
        .map((g) => {
          const a = byId.get(g.assignmentId)
          return a
            ? {
                id: g.id,
                assignmentId: a.id,
                title: a.title,
                courseCode: a.courseCode,
                semester: a.semester,
                points: a.points,
                status: g.status,
                score: g.score,
                gradedAt: g.gradedAt
              }
            : null
        })
        .filter(Boolean)
    },

    semAssignments(state) {
      return this.records.filter((a) => a.semester === state.semester)
    },

    graded() {
      return this.semAssignments
        .filter((a) => a.status === 'graded')
        .sort((a, b) => a.gradedAt.localeCompare(b.gradedAt))
    },

    pendingCount() {
      return this.semAssignments.filter((a) => ['submitted', 'late'].includes(a.status)).length
    },

    revisionCount() {
      return this.semAssignments.filter((a) => a.status === 'needs-revision').length
    },

    overall() {
      const m = mean(this.graded.map(pct))
      return m === null ? null : Math.round(m)
    },

    pointsEarned() {
      return this.graded.reduce((s, a) => s + a.score, 0)
    },

    pointsPossible() {
      return this.graded.reduce((s, a) => s + a.points, 0)
    },

    cards() {
      const has = this.graded.length > 0
      const top = has ? [...this.graded].sort((a, b) => pct(b) - pct(a))[0] : null
      const rev = this.revisionCount
      const revNote =
        rev === 0 ? 'Nothing needs revision' : rev === 1 ? '1 other needs revision' : `${rev} others need revision`

      return [
        {
          label: 'Overall Average',
          value: has ? `${this.overall}%` : '—',
          note: has ? `${this.graded.length} equally weighted graded` : 'No graded work yet'
        },
        {
          label: 'Highest Grade',
          value: top ? `${pct(top)}%` : '—',
          note: top ? `${top.title} · ${top.courseCode}` : 'No graded work yet'
        },
        {
          label: 'Graded Assignments',
          value: this.graded.length,
          note: `${this.pointsPossible} points possible`
        },
        {
          label: 'Pending Grades',
          value: this.pendingCount,
          note: revNote
        }
      ]
    },

    courseRows(state) {
      return this.semCourses.map((c) => {
        const list = this.graded.filter((a) => a.courseCode === c.code)
        const m = mean(list.map(pct))
        const avg = m === null ? null : Math.round(m)
        const total = state.catalog.filter(
          (a) => a.courseCode === c.code && a.semester === state.semester
        ).length
        return {
          code: c.code,
          name: c.name,
          total,
          gradedCount: list.length,
          avg,
          letter: letterFor(avg)
        }
      })
    },

    courseCountLabel() {
      return plural(this.courseRows.length, 'course')
    },

    footnote() {
      const used = new Set(this.courseRows.map((r) => r.letter).filter(Boolean))
      const scale = this.scale
        .filter((g) => used.has(g.letter))
        .map((g) => `${g.letter} ≥ ${g.min}`)
        .join(' · ')
      const base = `Overall average: ${this.pointsEarned}/${this.pointsPossible} points. Only published grades count; pending and revision work is excluded.`
      return scale ? `${base} ${scale}.` : base
    },

    trend() {
      return this.graded.map((a) => ({
        id: a.id,
        label: shortDate(a.gradedAt),
        title: a.title,
        courseCode: a.courseCode,
        score: a.score,
        points: a.points,
        pct: pct(a)
      }))
    },

    trendSubtitle() {
      const last = this.graded[this.graded.length - 1]
      if (!last) return 'No graded assignments yet'
      const month = day(last.gradedAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      return `Your ${this.graded.length} graded assignments · ${month}`
    },

    /* Feedback is linked to a grade record, so it belongs to that grade's student. */
    recentFeedback(state) {
      const mine = new Map(this.semAssignments.map((r) => [r.id, r]))
      return state.feedbackRecords
        .filter((f) => mine.has(f.gradeId))
        .map((f) => {
          const r = mine.get(f.gradeId)
          return {
            id: f.id,
            instructor: f.instructor,
            courseCode: r.courseCode,
            assignment: r.title,
            score: r.score,
            points: r.points,
            comment: f.comment,
            givenAt: f.givenAt
          }
        })
        .sort((a, b) => b.givenAt.localeCompare(a.givenAt))
        .slice(0, 2)
    }
  },

  actions: {
    downloadReport() {
      const rows = [['Student', 'Course', 'Code', 'Graded', 'Total', 'Average %', 'Letter']]
      this.courseRows.forEach((r) =>
        rows.push([this.student?.name ?? '', r.name, r.code, r.gradedCount, r.total, r.avg ?? '', r.letter ?? ''])
      )
      const csv = rows
        .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
        .join('\n')

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `grade-report-${this.semester.replace(/\s+/g, '-').toLowerCase()}.csv`
      a.click()
      URL.revokeObjectURL(url)
    }
  }
})