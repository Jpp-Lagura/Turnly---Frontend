<script setup>
import { storeToRefs } from 'pinia'
import { useGradesStore } from '~/stores/grades'

definePageMeta({ layout: 'student-sidebar', middleware: 'auth', role: 'student' })

const store = useGradesStore()
const { semester } = storeToRefs(store)

const ticks = [100, 75, 50, 25, 0]

const initials = (name) =>
  name
    .replace(/^(Dr|Prof)\.?\s+/i, '')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
</script>

<template>
  <div class="gr">
    <!-- Header -->
    <header class="gr-head">
      <div class="gr-head-main">
        <div>
          <h1 class="gr-title">Grades</h1>
          <p class="gr-sub">See your progress, celebrate your strengths, and learn from feedback.</p>
        </div>
        <p class="gr-updated">Updated {{ store.updatedLabel }}</p>
      </div>

      <div class="gr-head-side">
        <div class="gr-semester">
          <label for="gr-semester">Semester</label>
          <div class="gr-select">
            <select id="gr-semester" v-model="semester">
              <option v-for="s in store.semesters" :key="s" :value="s">{{ s }}</option>
            </select>
            <svg class="gr-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </div>
        </div>
        <button type="button" class="gr-download" @click="store.downloadReport">Download Grade Report</button>
      </div>
    </header>

    <!-- Stat cards -->
    <section class="gr-stats">
      <article v-for="c in store.cards" :key="c.label" class="gr-stat">
        <div class="gr-stat-top">
          <span>{{ c.label }}</span>
          <span class="gr-stat-icon">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m2 9 10-5 10 5-10 5z" /><path d="M6 11v5c3 2.5 9 2.5 12 0v-5" />
            </svg>
          </span>
        </div>
        <strong class="gr-stat-value">{{ c.value }}</strong>
        <small class="gr-stat-note">{{ c.note }}</small>
      </article>
    </section>

    <!-- Grades by course -->
    <section class="gr-card">
      <div class="gr-card-head">
        <h2>Grades by course</h2>
        <span class="gr-muted">{{ store.courseCountLabel }}</span>
      </div>

      <div class="gr-scroll">
        <div class="gr-table">
          <div class="gr-thead">
            <span>Course</span>
            <span>Assignments Graded</span>
            <span>Average Score</span>
            <span>Letter Grade</span>
            <span>Score progress</span>
          </div>

          <ul class="gr-rows">
            <li v-for="r in store.courseRows" :key="r.code" class="gr-row">
              <div class="gr-course">
                <strong>{{ r.name }}</strong>
                <small>{{ r.code }}</small>
              </div>
              <span class="gr-cell">{{ r.gradedCount }} of {{ r.total }}</span>
              <span class="gr-cell gr-avg">{{ r.avg === null ? 'Not graded yet' : `${r.avg}%` }}</span>
              <span class="gr-cell gr-letter">{{ r.letter ?? '—' }}</span>
              <div class="gr-track" role="progressbar" :aria-valuenow="r.avg ?? 0" aria-valuemin="0" aria-valuemax="100">
                <i class="gr-fill" :style="{ width: `${r.avg ?? 0}%` }" />
              </div>
            </li>
            <li v-if="!store.courseRows.length" class="gr-empty">No courses for this semester.</li>
          </ul>
        </div>
      </div>

      <p class="gr-footnote">{{ store.footnote }}</p>
    </section>

    <!-- Trends + feedback -->
    <div class="gr-split">
      <section class="gr-card gr-trends">
        <div class="gr-pad">
          <h2 class="gr-h2">Score trends</h2>
          <p class="gr-muted">{{ store.trendSubtitle }}</p>
        </div>

        <template v-if="store.trend.length">
          <div class="gr-chart">
            <div class="gr-y" aria-hidden="true">
              <span v-for="t in ticks" :key="t">{{ t }}</span>
            </div>

            <div class="gr-plot">
              <div class="gr-grid" aria-hidden="true"><i v-for="t in ticks" :key="t" /></div>
              <div class="gr-cols">
                <div v-for="t in store.trend" :key="t.id" class="gr-col">
                  <div class="gr-bar-area">
                    <div class="gr-bar" :style="{ height: `${t.pct}%` }">
                      <span class="gr-bar-val">{{ t.pct }}</span>
                    </div>
                  </div>
                  <span class="gr-bar-x">{{ t.label }}</span>
                </div>
              </div>
            </div>
          </div>

          <ul class="gr-list">
            <li v-for="t in store.trend" :key="t.id">
              <span class="gr-list-date">{{ t.label }}</span>
              <span class="gr-list-title">{{ t.title }} · {{ t.courseCode }}</span>
              <strong>{{ t.score }}/{{ t.points }}</strong>
            </li>
          </ul>
        </template>
        <p v-else class="gr-empty">No graded assignments yet.</p>
      </section>

      <section class="gr-card gr-feedback">
        <h2 class="gr-h2">Recent instructor feedback</h2>

        <ul v-if="store.recentFeedback.length" class="gr-fb-list">
          <li v-for="f in store.recentFeedback" :key="f.id" class="gr-fb">
            <div class="gr-fb-who">
              <span class="gr-avatar">{{ initials(f.instructor) }}</span>
              <div>
                <strong>{{ f.instructor }}</strong>
                <small>{{ f.courseCode }}</small>
              </div>
            </div>
            <div class="gr-fb-line">
              <strong>{{ f.assignment }}</strong>
              <strong>{{ f.score }}/{{ f.points }}</strong>
            </div>
            <p class="gr-fb-text">{{ f.comment }}</p>
          </li>
        </ul>
        <p v-else class="gr-empty">No feedback yet.</p>

        <NuxtLink to="/student/submissions" class="gr-link">View graded submissions →</NuxtLink>
      </section>
    </div>

    <footer class="gr-foot">SubmitHub · {{ store.semester }} · All times shown in Eastern Time</footer>
  </div>
</template>

<style src="../../assets/css/student-grades.css"></style>