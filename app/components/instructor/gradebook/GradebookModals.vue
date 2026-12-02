<script setup>
import { reactive, watch } from 'vue'
import { X } from 'lucide-vue-next'

const props = defineProps({
  modal: { type: Object, default: null },
  course: { type: Object, required: true },
  assignments: { type: Array, required: true },
  saving: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'save-grades'])

const scores = reactive({})

watch(
  () => props.modal,
  (m) => {
    if (m?.type === 'edit' && m.record) {
      for (const a of props.assignments) {
        const entry = m.record.scores?.[a.id]
        scores[a.id] = entry?.score ?? entry?.draftScore ?? ''
      }
    }
  }
)

function entryStatusLabel(record, assignmentId) {
  const entry = record?.scores?.[assignmentId]
  if (!entry || entry.status === 'missing') return 'Not submitted'
  if (entry.status === 'graded') return 'Published'
  if (entry.draftScore != null) return 'Draft saved'
  return 'Needs review'
}
</script>

<template>
  <div v-if="modal" class="tl-overlay" @click.self="emit('close')">
    <!-- Edit student grades -->
    <div
      v-if="modal.type === 'edit' && modal.record"
      class="tl-modal"
      role="dialog"
      aria-modal="true"
    >
      <div class="tl-modal-head">
        <h3>Edit grades · {{ modal.record.name }}</h3>
        <button type="button" class="tl-icon-btn" aria-label="Close" @click="emit('close')">
          <X :size="16" />
        </button>
      </div>

      <p class="tl-gb-sub">{{ course.code }} · {{ modal.record.section }}</p>

      <div class="tl-gb-edit-list">
        <div v-for="a in assignments" :key="a.id" class="tl-gb-edit-row">
          <div class="tl-gb-edit-top">
            <b>{{ a.title }}</b>
            <span class="tl-pill tl-pill-dark">{{ entryStatusLabel(modal.record, a.id) }}</span>
          </div>
          <div class="tl-gb-edit-input">
            <input
              v-model="scores[a.id]"
              class="tl-input"
              type="number"
              min="0"
              :max="a.points"
              placeholder="Score"
              :aria-label="`Score for ${a.title}`"
            />
            <span>/ {{ a.points }} points</span>
          </div>
        </div>
      </div>

      <div class="tl-modal-foot">
        <button type="button" class="tl-btn" @click="emit('close')">Cancel</button>
        <button
          type="button"
          class="tl-btn"
          :disabled="saving"
          @click="emit('save-grades', modal.record.id, { ...scores }, false)"
        >
          Save draft
        </button>
        <button
          type="button"
          class="tl-btn tl-btn-dark"
          :disabled="saving"
          @click="emit('save-grades', modal.record.id, { ...scores }, true)"
        >
          {{ saving ? 'Publishing...' : 'Publish grades' }}
        </button>
      </div>
    </div>

    <!-- Course info -->
    <div v-else-if="modal.type === 'course'" class="tl-modal" role="dialog" aria-modal="true">
      <div class="tl-modal-head">
        <h3>{{ course.title }}</h3>
        <button type="button" class="tl-icon-btn" aria-label="Close" @click="emit('close')">
          <X :size="16" />
        </button>
      </div>
      <dl class="tl-dl">
        <dt>Course code</dt>
        <dd>{{ course.code }}</dd>
        <dt>Term</dt>
        <dd>{{ course.term }}</dd>
        <dt>Section</dt>
        <dd>{{ course.section }}</dd>
        <dt>Enrolled</dt>
        <dd>{{ course.students }} students</dd>
      </dl>
      <div class="tl-modal-foot">
        <NuxtLink to="/instructor/mycourses" class="tl-btn" style="text-decoration: none;" @click="emit('close')">
          Go to My Courses
        </NuxtLink>
        <button type="button" class="tl-btn tl-btn-dark" @click="emit('close')">Done</button>
      </div>
    </div>
  </div>
</template>
