<script setup>
import { FileText, Download } from 'lucide-vue-next'

const props = defineProps({
  selected: { type: Object, required: true },
  position: { type: Number, required: true },
  toReviewCount: { type: Number, required: true },
  reviewMeta: { type: Object, required: true },
  draft: { type: Object, required: true }
})

const emit = defineEmits(['update-draft', 'publish', 'save-draft'])

const score = computed({
  get: () => props.draft.score,
  set: (v) => emit('update-draft', { score: v })
})
const feedback = computed({
  get: () => props.draft.feedback,
  set: (v) => emit('update-draft', { feedback: v })
})
</script>

<template>
  <section class="tl-card tl-panel">
    <div class="tl-review-head">
      <h2>Review &amp; Grade</h2>
      <span class="tl-sub" style="margin:0">{{ position }} of {{ toReviewCount }}</span>
    </div>

    <div class="tl-student">
      <span class="tl-avatar">{{ selected.initials }}</span>
      <div><b>{{ selected.name }}</b><small>Submitted {{ selected.submittedAt }}</small></div>
    </div>
    <div class="tl-review-title">{{ reviewMeta.assignment }}</div>
    <div class="tl-review-sub">{{ reviewMeta.course }} · Due {{ reviewMeta.due }}</div>

    <div class="tl-preview">
      <div class="tl-doc">
        <h4>Database Design Report</h4>
        <small>{{ selected.name }} · {{ reviewMeta.course }}</small>
        <p>1. Entity relationship model</p>
        <div class="tl-boxes"><span>Books</span><span>Users</span><span>Checkout</span></div>
        <div class="tl-line" /><div class="tl-line" /><div class="tl-line" />
      </div>
    </div>

    <div class="tl-file">
      <span class="tl-ic"><FileText :size="12" /></span>
      <div><b>{{ selected.file }}</b><small>{{ selected.size }} · {{ selected.pages }} pages</small></div>
      <button aria-label="Download file"><Download :size="14" /></button>
    </div>

    <template v-if="selected.note">
      <span class="tl-field-label">Student's note</span>
      <p class="tl-note">“{{ selected.note }}”</p>
    </template>

    <label class="tl-field-label" for="score">Score (out of 100)</label>
    <input id="score" v-model="score" class="tl-input" type="number" min="0" max="100" :placeholder="reviewMeta.scorePlaceholder" />
    <p class="tl-hint">Draft score · not yet visible to the student</p>

    <label class="tl-field-label" for="fb">Feedback</label>
    <textarea id="fb" v-model="feedback" class="tl-textarea" :placeholder="reviewMeta.feedbackPlaceholder" />

    <div class="tl-actions">
      <button class="tl-btn tl-btn-dark" @click="emit('publish')">Publish Grade</button>
      <button class="tl-btn" @click="emit('save-draft')">Save Draft</button>
    </div>
  </section>
</template>
