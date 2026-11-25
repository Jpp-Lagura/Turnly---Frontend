<script setup>
import { X } from 'lucide-vue-next'

const props = defineProps({
  modal: { type: Object, default: null },
  modalAssignment: { type: Object, default: null },
  modalSubs: { type: Array, required: true },
  course: { type: Object, required: true },
  counts: { type: Object, required: true },
  store: { type: Object, required: true }
})

const subStatus = { 'needs-review': ['Needs review', 'tl-pill-amber'], graded: ['Graded', 'tl-pill-green'] }
const form = reactive({ title: '', dueAt: '', points: 100, description: '' })
const scores = reactive({})
const error = ref('')

watch(
  () => props.modal,
  (m) => {
    error.value = ''
    if (m?.type === 'create') Object.assign(form, { title: '', dueAt: '2026-10-20T23:59', points: 100, description: '' })
    if (m?.type === 'edit' && props.modalAssignment) {
      const a = props.modalAssignment
      Object.assign(form, { title: a.title, dueAt: a.dueAt, points: a.points, description: a.description })
    }
    if (m?.type === 'submissions') props.modalSubs.forEach((s) => (scores[s.id] = s.score ?? s.draftScore ?? ''))
  }
)

function save(publish) {
  const ok = props.modal.type === 'create'
    ? props.store.createAssignment({ ...form }, publish)
    : props.store.updateAssignment(props.modal.id, { ...form })
  if (!ok) error.value = 'Add a title and a due date.'
}
</script>

<template>
  <div v-if="modal" class="tl-overlay" @click.self="store.closeModal()">
    <!-- create / edit -->
    <form v-if="modal.type === 'create' || (modal.type === 'edit' && modalAssignment)" class="tl-modal" role="dialog" aria-modal="true" @submit.prevent="save(false)">
      <div class="tl-modal-head">
        <h3>{{ modal.type === 'create' ? 'Create assignment' : 'Edit assignment' }}</h3>
        <button type="button" class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button>
      </div>
      <label class="tl-field-label" for="f-title">Title</label>
      <input id="f-title" v-model="form.title" class="tl-input" placeholder="Midterm project" />
      <div class="tl-two">
        <div><label class="tl-field-label" for="f-due">Due date</label><input id="f-due" v-model="form.dueAt" class="tl-input" type="datetime-local" /></div>
        <div><label class="tl-field-label" for="f-pts">Points</label><input id="f-pts" v-model="form.points" class="tl-input" type="number" min="1" /></div>
      </div>
      <label class="tl-field-label" for="f-desc">Description</label>
      <textarea id="f-desc" v-model="form.description" class="tl-textarea" placeholder="What should students submit?" />
      <p v-if="error" class="tl-error" role="alert">{{ error }}</p>
      <div class="tl-modal-foot tl-between">
        <button v-if="modal.type === 'edit'" type="button" class="tl-link" @click="store.togglePublish(modal.id)">{{ modalAssignment.published ? 'Move to drafts' : 'Publish' }}</button>
        <span v-else />
        <div class="tl-modal-actions">
          <button type="button" class="tl-btn" @click="store.closeModal()">Cancel</button>
          <template v-if="modal.type === 'create'">
            <button type="submit" class="tl-btn">Save as draft</button>
            <button type="button" class="tl-btn tl-btn-dark" @click="save(true)">Publish</button>
          </template>
          <button v-else type="submit" class="tl-btn tl-btn-dark">Save changes</button>
        </div>
      </div>
    </form>

    <!-- submissions -->
    <div v-else-if="modal.type === 'submissions' && modalAssignment" class="tl-modal tl-modal-wide" role="dialog" aria-modal="true">
      <div class="tl-modal-head">
        <h3>{{ modalAssignment.title }}</h3>
        <button class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button>
      </div>
      <p class="tl-line">{{ modalAssignment.submitted }} / {{ modalAssignment.total }} submitted · {{ modalAssignment.needReview }} need review</p>
      <ul v-if="modalSubs.length" class="tl-list">
        <li v-for="s in modalSubs" :key="s.id">
          <span class="tl-who"><b>{{ s.name }}</b><span class="tl-pill" :class="subStatus[s.status][1]"><span class="tl-dot" /> {{ subStatus[s.status][0] }}</span></span>
          <span v-if="s.status === 'needs-review'" class="tl-grade">
            <input v-model="scores[s.id]" class="tl-input" type="number" min="0" max="100" placeholder="/ 100" :aria-label="`Score for ${s.name}`" />
            <button class="tl-btn tl-btn-sm" @click="store.saveDraft(s.id, scores[s.id])">Save draft</button>
            <button class="tl-btn tl-btn-dark tl-btn-sm" @click="store.publishGrade(s.id, scores[s.id])">Publish</button>
          </span>
          <span v-else class="tl-muted">{{ s.score }} / 100</span>
        </li>
      </ul>
      <p v-else class="tl-empty">
        {{ modalAssignment.graded >= modalAssignment.total && modalAssignment.total ? `All ${modalAssignment.total} submissions are graded and published.` : 'No submissions yet.' }}
      </p>
      <div class="tl-modal-foot"><button class="tl-btn tl-btn-dark" @click="store.closeModal()">Done</button></div>
    </div>

    <!-- course -->
    <div v-else-if="modal.type === 'course'" class="tl-modal" role="dialog" aria-modal="true">
      <div class="tl-modal-head">
        <h3>{{ course.title }}</h3>
        <button class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button>
      </div>
      <dl class="tl-dl">
        <dt>Course</dt><dd>{{ course.code }} · {{ course.term }}</dd>
        <dt>Section</dt><dd>{{ course.section }}</dd>
        <dt>Students</dt><dd>{{ course.students }}</dd>
        <dt>Assignments</dt><dd>{{ counts.all }} ({{ counts.published }} published, {{ counts.draft }} drafts)</dd>
      </dl>
      <div class="tl-modal-foot"><button class="tl-btn tl-btn-dark" @click="store.closeModal()">Close</button></div>
    </div>
  </div>
</template>
