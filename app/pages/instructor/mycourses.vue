<script setup>
import { storeToRefs } from 'pinia'
import { BookOpen, Plus } from 'lucide-vue-next'
import { useInstructorCoursesStore } from '@/stores/instructor-courses'
import '@/assets/css/instructor-courses.css'

definePageMeta({
  middleware: 'auth',
  role: 'instructor',
})

const store = useInstructorCoursesStore()
await store.load()
const {
  search, tab, visibleCourses, activeCourses, archivedCourses, selectedCourseId, selectedCourse,
  rosterRows, courseStudents, awaiting, dueSoon, stats, modal, modalStudent, modalCourse, modalAssignment, toast
} = storeToRefs(store)

const status = {
  'needs-review': ['Needs review', 'tl-pill-amber'],
  reviewed: ['Reviewed', 'tl-pill-green'],
  'not-submitted': ['Not submitted', 'tl-pill-dark']
}
const footer = 'Turnly · Fall 2026 · All times shown in local workspace time'

useEscapeKey(() => store.closeModal())
</script>

<template>
  <div class="tl-dashboard">
    <section class="tl-hero">
      <div>
        <h1>My Courses</h1>
        <p>Manage your courses, students, and teaching activity</p>
      </div>
      <button class="tl-btn tl-btn-dark" @click="store.openModal('create')"><Plus :size="14" /> Create Course</button>
    </section>

    <InstructorStatsGrid :stats="stats" />

    <nav class="tl-tabs" aria-label="Course status">
      <button :class="{ 'tl-on': tab === 'active' }" @click="store.setTab('active')">Active courses ({{ activeCourses.length }})</button>
      <button :class="{ 'tl-on': tab === 'archived' }" @click="store.setTab('archived')">Archived courses ({{ archivedCourses.length }})</button>
    </nav>

    <div class="tl-layout">
      <!-- left: courses -->
      <div class="tl-col">
        <article
          v-for="c in visibleCourses" :key="c.id" class="tl-card tl-side tl-course"
          :class="{ 'tl-selected': c.id === selectedCourseId && visibleCourses.length > 1 }"
        >
          <span class="tl-course-icon"><BookOpen :size="14" /></span>
          <h3>{{ c.title }}</h3>
          <p class="tl-meta">{{ c.code }} · {{ c.term }} · {{ c.section }}</p>
          <p class="tl-teal">{{ c.students }} students · {{ c.publishedAssignments }} published assignments</p>
          <button class="tl-link" type="button" @click="store.selectCourse(c.id)">View course</button>
          <button class="tl-link" @click.stop="store.openModal('manage-course', c.id)">Manage course →</button>
        </article>
        <p v-if="!visibleCourses.length" class="tl-card tl-side tl-empty">
          {{ tab === 'active' ? 'No active courses yet. Create one to get started.' : 'No archived courses.' }}
        </p>

        <article v-if="dueSoon && selectedCourse" class="tl-card tl-side">
          <span class="tl-pill tl-pill-amber"><span class="tl-dot" /> Due Soon</span>
          <h3 class="tl-gap">{{ dueSoon.title }}</h3>
          <p class="tl-meta">{{ selectedCourse.code }} · {{ dueSoon.submitted }} / {{ dueSoon.total }} submitted</p>
          <p class="tl-meta">{{ dueSoon.due }}</p>
          <button class="tl-btn tl-btn-dark tl-btn-block" @click="store.openModal('assignment', dueSoon.id)">View Assignment</button>
        </article>

        <article v-if="selectedCourse" class="tl-card tl-side">
          <h3>Course access</h3>
          <p class="tl-meta tl-gap">Enrollment code</p>
          <button class="tl-code" title="Copy enrollment code" @click="store.copyCode()">{{ selectedCourse.enrollmentCode }}</button>
          <p class="tl-meta">Share with students joining {{ selectedCourse.section }}.</p>
        </article>
      </div>

      <!-- right: roster -->
      <InstructorCoursesRosterCard
        v-model:search="search"
        :selected-course="selectedCourse"
        :awaiting="awaiting"
        :roster-rows="rosterRows"
        :status-map="status"
        @open-modal="(type, id) => store.openModal(type, id)"
      />
    </div>

    <footer class="tl-footer">{{ footer }}</footer>

    <InstructorCoursesModals
      :modal="modal"
      :selected-course="selectedCourse"
      :modal-course="modalCourse"
      :modal-assignment="modalAssignment"
      :modal-student="modalStudent"
      :course-students="courseStudents"
      :status-map="status"
      :store="store"
    />

    <Transition name="turnly-toast">
      <div v-if="toast" class="tl-toast" role="status">{{ toast }}</div>
    </Transition>
  </div>
</template>
