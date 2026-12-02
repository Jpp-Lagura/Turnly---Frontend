<script setup>
import { FileText, Eye } from 'lucide-vue-next'

const props = defineProps({
  selected: { type: Object, default: null },
  assignment: { type: Object, required: true },
  statusMap: { type: Object, required: true },
  score: { type: [String, Number], default: '' },
  feedback: { type: String, default: '' }
})

const emit = defineEmits(['update:score', 'open-review', 'open-pdf', 'publish'])

const root = ref(null)
defineExpose({
  scrollIntoView: (options) => root.value?.scrollIntoView(options)
})

const scoreModel = computed({
  get: () => props.score,
  set: (v) => emit('update:score', v)
})
</script>

<template>
  <section ref="root" class="tl-bottom">
    <article class="tl-card tl-detail">
      <template v-if="selected">
        <h3>{{ selected.status === 'needs-review' ? 'Continue reviewing' : 'Selected submission' }} · {{ selected.name }}</h3>
        <p class="tl-status-line">
          <span class="tl-pill" :class="statusMap[selected.status][1]"><span class="tl-dot" /> {{ statusMap[selected.status][0] }}</span>
          <span v-if="selected.status === 'needs-review'">{{ selected.draftScore != null ? 'Draft saved · Not published' : 'No draft yet' }}</span>
          <span v-else-if="selected.status === 'graded'">Published · {{ selected.scoreLabel }}</span>
          <span v-else>Not submitted yet</span>
        </p>
        <button
          v-if="selected.file"
          type="button"
          class="tl-file-btn"
          @click="emit('open-pdf', selected)"
        >
          <span class="tl-file-btn-left">
            <span class="tl-file-ic"><FileText :size="14" /></span>
            <span>{{ selected.file }} · {{ selected.size }} · {{ selected.pages }} pages</span>
          </span>
          <span class="tl-file-view"><Eye :size="13" /> View PDF</span>
        </button>
        <p v-if="selected.note" class="tl-quote">“{{ selected.note }}”</p>
      </template>
      <p v-else class="tl-empty">Select a submission to start reviewing.</p>
    </article>

    <article class="tl-card tl-detail">
      <h3>Draft grade</h3>
      <template v-if="selected && selected.status !== 'missing'">
        <label class="tl-field-label" for="d-score">Score (out of {{ assignment.points }})</label>
        <input id="d-score" v-model="scoreModel" class="tl-input" type="number" min="0" :max="assignment.points" placeholder="90" />
        <p class="tl-hint">{{ selected.status === 'graded' ? 'This grade is visible to the student.' : 'This score is private until you publish the grade.' }}</p>
        <div class="tl-actions">
          <button class="tl-btn tl-btn-dark" @click="emit('open-review')">Open full review</button>
          <button class="tl-btn" @click="emit('publish', selected.id, score, feedback)">{{ selected.status === 'graded' ? 'Update Grade' : 'Publish Grade' }}</button>
        </div>
      </template>
      <p v-else class="tl-empty">{{ selected ? 'Nothing to grade until this student submits.' : 'Select a submission to grade it.' }}</p>
    </article>
  </section>
</template>
