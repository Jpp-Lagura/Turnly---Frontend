<script setup>
import { ref } from 'vue'
import { storeToRefs } from 'pinia'
import { Plus } from 'lucide-vue-next'
import { useInstructorDashboardStore } from '@/stores/instructor-dashboard'
import '@/assets/css/instructor-dashboard.css'

definePageMeta({
  middleware: 'auth',
  role: 'instructor',
})

const store = useInstructorDashboardStore()
await store.load()
const {
  user, today, course, overviewLabel, stats, assignments,
  pending, selected, selectedId, position, toReviewCount, reviewMeta, draft,
  monthLabel, activeCalendarYear, activeCalendarMonth, calendarCells, calendarDeadlines, footer, toast
} = storeToRefs(store)

const pdfOpen = ref(false)

useEscapeKey(() => {
  pdfOpen.value = false
})

const pct = (a) => `${Math.round((a.submitted / a.total) * 100)}%`
</script>

<template>
  <div class="tl-dashboard">
    <section class="tl-hero">
      <div>
        <h1>Good morning, {{ user.greetingName }}!</h1>
        <p>{{ today.label }} · {{ toReviewCount }} submissions need your feedback.</p>
      </div>
      <NuxtLink to="/instructor/assignments?create=1" class="tl-btn tl-btn-dark" style="text-decoration: none;"><Plus :size="14" /> Create Assignment</NuxtLink>
    </section>

    <InstructorCourseBanner :course="course" section-class="tl-course" />

    <div class="tl-section-label">{{ overviewLabel }}</div>
    <InstructorStatsGrid :stats="stats" />

    <div class="tl-columns">
      <!-- Left -->
      <div class="tl-col">
        <section class="tl-card tl-panel">
          <div class="tl-panel-head"><h2>Your Assignments</h2><span>{{ assignments.length }} published</span></div>
          <article v-for="a in assignments" :key="a.id" class="tl-assign">
            <div class="tl-assign-top">
              <b>{{ a.title }}</b>
              <span class="tl-pill tl-pill-green"><span class="tl-dot" /> {{ a.status }}</span>
            </div>
            <div class="tl-due">Due {{ a.due }}</div>
            <div class="tl-progress-row"><span>{{ a.submitted }} / {{ a.total }} submitted</span><span>{{ a.graded }} graded</span></div>
            <div class="tl-bar"><i :style="{ width: pct(a) }" /></div>
          </article>
        </section>

        <section class="tl-card tl-panel">
          <div class="tl-panel-head"><h2>Submissions to Review</h2><span class="tl-pill tl-pill-dark">{{ toReviewCount }} new</span></div>
          <p class="tl-sub">{{ reviewMeta.listSubtitle }}</p>
          <div class="tl-rows">
            <article v-for="s in pending" :key="s.id" class="tl-row" :class="{ 'tl-selected': s.id === selectedId }">
              <span class="tl-avatar">{{ s.initials }}</span>
              <div class="tl-row-info"><b>{{ s.name }}</b><small>{{ s.short }} · {{ s.format }}</small></div>
              <span class="tl-pill tl-pill-amber"><span class="tl-dot" /> Needs review</span>
              <button v-if="s.id === selectedId" class="tl-btn tl-btn-dark">Reviewing</button>
              <button v-else class="tl-btn" @click="store.select(s.id)">Review</button>
            </article>
          </div>
        </section>
      </div>

      <!-- Right -->
      <div class="tl-col">
        <InstructorDashboardReviewPanel
          v-if="selected"
          :selected="selected"
          :position="position"
          :to-review-count="toReviewCount"
          :review-meta="reviewMeta"
          :draft="draft"
          @update-draft="store.setDraft"
          @publish="store.publishGrade()"
          @save-draft="store.saveDraft()"
          @open-pdf="pdfOpen = true"
        />

        <InstructorDashboardCalendarCard
          :month-label="monthLabel"
          :today="today"
          :active-year="activeCalendarYear"
          :active-month="activeCalendarMonth"
          :calendar-cells="calendarCells"
          :deadlines="calendarDeadlines"
          @prev="store.prevCalendarMonth()"
          @next="store.nextCalendarMonth()"
        />
      </div>
    </div>

    <footer class="tl-footer">{{ footer }}</footer>

    <CommonPdfViewerModal
      :open="pdfOpen"
      :file-name="selected?.file"
      :student-name="selected?.name"
      :title="reviewMeta.assignment"
      :course-code="reviewMeta.course"
      :submitted-at="selected?.submittedAt"
      :size="selected?.size"
      :pages="selected?.pages"
      :note="selected?.note"
      @close="pdfOpen = false"
    />

    <Transition name="turnly-toast">
      <div v-if="toast" class="tl-toast" role="status">{{ toast }}</div>
    </Transition>
  </div>
</template>
