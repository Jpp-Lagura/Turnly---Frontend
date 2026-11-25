<script setup>
import { X } from 'lucide-vue-next'

const props = defineProps({
  modal: { type: Object, default: null },
  selectedCourse: { type: Object, default: null },
  modalCourse: { type: Object, default: null },
  modalAssignment: { type: Object, default: null },
  modalStudent: { type: Object, default: null },
  courseStudents: { type: Array, required: true },
  statusMap: { type: Object, required: true },
  store: { type: Object, required: true }
})

const form = reactive({ code: '', title: '', section: 'Section A' })
const newStudent = ref('')
const score = ref('')
const error = ref('')

watch(
  () => props.modal,
  (m) => {
    error.value = ''
    if (m?.type === 'create') Object.assign(form, { code: '', title: '', section: 'Section A' })
    if (m?.type === 'view-student') score.value = props.modalStudent?.score ?? ''
    if (m?.type === 'roster') newStudent.value = ''
  }
)

function submitCourse() {
  if (!props.store.createCourse({ ...form })) error.value = 'Enter a course code and a title.'
}

function submitStudent() {
  if (props.store.addStudent(newStudent.value)) newStudent.value = ''
}
</script>

<template>
  <div v-if="modal" class="tl-overlay" @click.self="store.closeModal()">
    <!-- create course -->
    <form v-if="modal.type === 'create'" class="tl-modal" role="dialog" aria-modal="true" aria-labelledby="m-title" @submit.prevent="submitCourse">
      <div class="tl-modal-head"><h3 id="m-title">Create course</h3><button type="button" class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button></div>
      <label class="tl-field-label" for="f-code">Course code</label>
      <input id="f-code" v-model="form.code" class="tl-input" placeholder="CS 301" autofocus />
      <label class="tl-field-label" for="f-title">Title</label>
      <input id="f-title" v-model="form.title" class="tl-input" placeholder="Operating Systems" />
      <label class="tl-field-label" for="f-sec">Section</label>
      <input id="f-sec" v-model="form.section" class="tl-input" placeholder="Section A" />
      <p v-if="error" class="tl-error" role="alert">{{ error }}</p>
      <div class="tl-modal-foot"><button type="button" class="tl-btn" @click="store.closeModal()">Cancel</button><button class="tl-btn tl-btn-dark">Create course</button></div>
    </form>

    <!-- manage course -->
    <div v-else-if="modal.type === 'manage-course' && modalCourse" class="tl-modal" role="dialog" aria-modal="true">
      <div class="tl-modal-head"><h3>{{ modalCourse.title }}</h3><button class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button></div>
      <dl class="tl-dl">
        <dt>Course</dt><dd>{{ modalCourse.code }} · {{ modalCourse.term }}</dd>
        <dt>Section</dt><dd>{{ modalCourse.section }}</dd>
        <dt>Students</dt><dd>{{ modalCourse.students }}</dd>
        <dt>Published</dt><dd>{{ modalCourse.publishedAssignments }} assignments</dd>
        <dt>Enrollment code</dt><dd>{{ modalCourse.enrollmentCode }}</dd>
      </dl>
      <div class="tl-modal-foot">
        <button class="tl-btn" @click="store.closeModal()">Close</button>
        <button class="tl-btn tl-btn-dark" @click="store.toggleArchive(modalCourse.id)">{{ modalCourse.archived ? 'Restore course' : 'Archive course' }}</button>
      </div>
    </div>

    <!-- assignment -->
    <div v-else-if="modal.type === 'assignment' && modalAssignment" class="tl-modal" role="dialog" aria-modal="true">
      <div class="tl-modal-head"><h3>{{ modalAssignment.title }}</h3><button class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button></div>
      <p class="tl-meta">Due {{ modalAssignment.due }}</p>
      <div class="tl-progress-row"><span>{{ modalAssignment.submitted }} / {{ modalAssignment.total }} submitted</span><span>{{ Math.round(modalAssignment.submitted / modalAssignment.total * 100) }}%</span></div>
      <div class="tl-bar"><i :style="{ width: `${modalAssignment.submitted / modalAssignment.total * 100}%` }" /></div>
      <div class="tl-modal-foot"><button class="tl-btn tl-btn-dark" @click="store.closeModal()">Close</button></div>
    </div>

    <!-- view student -->
    <form v-else-if="modal.type === 'view-student' && modalStudent" class="tl-modal" role="dialog" aria-modal="true" @submit.prevent="store.markReviewed(modalStudent.id, score)">
      <div class="tl-modal-head"><h3>{{ modalStudent.name }}</h3><button type="button" class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button></div>
      <dl class="tl-dl">
        <dt>Course</dt><dd>{{ selectedCourse.code }} · {{ modalStudent.section }}</dd>
        <dt>Report</dt><dd>{{ modalStudent.report }}</dd>
        <dt>SQL practice</dt><dd>{{ modalStudent.sql }}</dd>
        <dt>Status</dt><dd><span class="tl-pill" :class="statusMap[modalStudent.reviewStatus][1]"><span class="tl-dot" /> {{ statusMap[modalStudent.reviewStatus][0] }}</span></dd>
      </dl>
      <template v-if="modalStudent.reviewStatus !== 'not-submitted'">
        <label class="tl-field-label" for="f-score">Score (out of 100)</label>
        <input id="f-score" v-model="score" class="tl-input" type="number" min="0" max="100" placeholder="90" />
      </template>
      <p v-else class="tl-meta">This student has not submitted the report yet.</p>
      <div class="tl-modal-foot">
        <button type="button" class="tl-btn" @click="store.closeModal()">Cancel</button>
        <button class="tl-btn tl-btn-dark" :disabled="modalStudent.reviewStatus === 'not-submitted'">{{ modalStudent.reviewStatus === 'reviewed' ? 'Update score' : 'Mark as reviewed' }}</button>
      </div>
    </form>

    <!-- roster -->
    <div v-else-if="modal.type === 'roster' && selectedCourse" class="tl-modal tl-modal-wide" role="dialog" aria-modal="true">
      <div class="tl-modal-head"><h3>{{ selectedCourse.code }} roster</h3><button class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button></div>
      <form class="tl-inline" @submit.prevent="submitStudent">
        <input v-model="newStudent" class="tl-input" placeholder="Add a student by name" aria-label="Student name" />
        <button class="tl-btn tl-btn-dark">Add</button>
      </form>
      <ul class="tl-list">
        <li v-for="s in courseStudents" :key="s.id"><span><b>{{ s.name }}</b><small>{{ s.section }}</small></span><button class="tl-link" @click="store.removeStudent(s.id)">Remove</button></li>
        <li v-if="!courseStudents.length" class="tl-empty">No students yet.</li>
      </ul>
      <p class="tl-meta">{{ selectedCourse.students }} enrolled · {{ courseStudents.length }} listed here</p>
      <div class="tl-modal-foot"><button class="tl-btn tl-btn-dark" @click="store.closeModal()">Done</button></div>
    </div>
  </div>
</template>
