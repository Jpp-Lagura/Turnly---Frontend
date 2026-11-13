<script setup>
definePageMeta({ layout: 'student-sidebar', middleware: 'auth', role: 'student' })

const courses = useCoursesStore()
const { semester, search, filter, enrolled, inProgress, completed, filters, visible } =
  storeToRefs(courses)

// true when the student has no courses at all (not just no search results)
const isEmpty = computed(() => enrolled.value.length === 0)

const ICONS = {
  layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  shield: '<path d="M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5z"/><path d="M9 12l2 2 4-4"/>',
  pen: '<path d="M17 3l4 4L8 20l-5 1 1-5z"/>'
}
const iconOf = (key) => ICONS[key] ?? ICONS.layout

const pendingText = (n) => `${n} pending assignment${n === 1 ? '' : 's'}`

const summary = computed(() =>
  `${enrolled.value.length} enrolled course${enrolled.value.length === 1 ? '' : 's'} · ${inProgress.value.length} in progress · ${completed.value.length} completed`
)

const viewCourse = (course) => navigateTo(`/student/courses/${course.id}`)
const browseCatalog = () => navigateTo('/student/catalog')      // create this page or change the route
const contactAdvisor = () => navigateTo('mailto:advisor@turnly.com', { external: true })
</script>

<template>
  <topbar></topbar>
  <page-title></page-title>

  <main class="page">
    <!-- Summary banner (hidden when empty) -->
    <div v-if="!isEmpty" class="summary">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" /><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />
      </svg>
      <span>{{ summary }}</span>
    </div>

    <!-- Search + pills (always visible, counts show 0) -->
    <section class="search-row">
      <div class="search">
        <label for="search">Search courses</label>
        <input id="search" v-model="search" type="text" placeholder="Search by course name or code..." />
      </div>
      <div class="pills">
        <button
          v-for="f in filters"
          :key="f.key"
          type="button"
          class="pill"
          :class="{ 'pill--active': filter === f.key }"
          @click="filter = f.key"
        >{{ f.label }} · {{ f.count }}</button>
      </div>
    </section>

    <!-- EMPTY STATE -->
    <section v-if="isEmpty" class="empty-state">
      <div class="empty-state__icon">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" /><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />
        </svg>
      </div>
      <h2>No courses enrolled</h2>
      <p>
        Your next chapter starts here. Once you're enrolled, your courses,
        assignments, and progress will appear in this space.
      </p>
      <div class="empty-state__actions">
        <button class="empty-btn empty-btn--primary" type="button" @click="browseCatalog">
          Browse course catalog
        </button>
        <button class="empty-btn empty-btn--ghost" type="button" @click="contactAdvisor">
          Contact advisor
        </button>
      </div>
      <small>Already registered? Allow up to 24 hours for your courses to sync.</small>
    </section>

    <!-- COURSES -->
    <template v-else>
      <div class="section-head">
        <h2>Enrolled courses</h2>
        <span>{{ semester }}</span>
      </div>

      <section class="grid">
        <article v-for="c in visible" :key="c.id" class="card" :class="`card--${c.theme}`">
          <div class="card__top">
            <div class="card__id">
              <span class="icon-box">
                <svg
                  width="16" height="16" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="1.8"
                  stroke-linecap="round" stroke-linejoin="round"
                  v-html="iconOf(c.icon)"
                ></svg>
              </span>
              <strong>{{ c.code }}</strong>
            </div>
            <span class="status">{{ c.status === 'completed' ? 'Completed' : 'In progress' }}</span>
          </div>

          <div class="card__body">
            <h3>{{ c.name }}</h3>
            <p class="prof">{{ c.instructor }}</p>
            <p class="pending" :class="{ 'pending--zero': c.pendingCount === 0 }">
              {{ pendingText(c.pendingCount) }}
            </p>
            <div class="progress-label">
              <span>Learning progress</span><strong>{{ c.progress }}%</strong>
            </div>
            <div class="bar"><div class="bar__fill" :style="{ width: c.progress + '%' }"></div></div>
            <button class="btn" type="button" @click="viewCourse(c)">View Course</button>
          </div>
        </article>

        <p v-if="!visible.length" class="empty">No courses match your search.</p>
      </section>

      <section class="help">
        <div>
          <strong>Missing a course?</strong>
          <p>New enrollments can take up to 24 hours to appear. Your academic advisor can help.</p>
        </div>
        <button class="btn btn--inline" type="button" @click="contactAdvisor">Contact advisor</button>
      </section>
    </template>

    <footer class="foot">SubmitHub · {{ semester }} · All times shown in Eastern Time</footer>
  </main>
</template>

<style src="~/assets/css/student-courses.css"></style>

<style scoped>
.empty {
  grid-column: 1 / -1;
  text-align: center;
  color: #94a3b8;
  font-size: 13.5px;
  padding: 24px 0;
}

/* ---- empty state ---- */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin-top: 20px;
  padding: 72px 24px 64px;
  background: #fff;
  border: 1px solid #eef0f6;
  border-radius: 16px;
}
.empty-state__icon {
  width: 72px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 20px;
  border-radius: 18px;
  background: #eceefe;
  color: #000000;
}
.empty-state h2 {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 700;
  color: #0f172a;
}
.empty-state p {
  max-width: 420px;
  margin: 0 0 22px;
  font-size: 13px;
  line-height: 1.6;
  color: #64748b;
}
.empty-state__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-bottom: 18px;
}
.empty-btn {
  padding: 9px 16px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.empty-btn--primary {
  background: #000;
  color: #fff;
  border: 1px solid #000;
}
.empty-btn--primary:hover { background: #1e293b; }
.empty-btn--ghost {
  background: #fff;
  color: #0f172a;
  border: 1px solid #e2e8f0;
}
.empty-btn--ghost:hover { background: #f8fafc; }
.empty-state small {
  font-size: 11px;
  color: #94a3b8;
}
</style>