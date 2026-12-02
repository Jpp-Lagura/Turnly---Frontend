<script setup>
import { initials, isLate } from '~/utils/assignments-labels'

defineProps({
  assignment: { type: Object, default: null }
})

const emit = defineEmits(['close'])

const DATE_SHORT = { month: 'short', day: 'numeric' }
const DUE_FULL = { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }

const fmt = (iso, opts) =>
  iso ? new Date(iso).toLocaleDateString('en-US', opts) : '-'
const percent = (grade, max) => (max ? Math.round((grade / max) * 100) : 0)
</script>

<template>
  <Transition name="turnly-modal">
    <div v-if="assignment" class="modal-backdrop" @click.self="emit('close')">
    <section class="modal card" role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <div class="card-header">
        <h2 id="detail-title">{{ assignment.title }}</h2>
        <button class="more-btn" type="button" aria-label="Close" @click="emit('close')">✕</button>
      </div>

      <dl class="detail-list">
        <div>
          <dt>Course</dt>
          <dd>{{ assignment.courseCode }} · {{ assignment.courseName }}</dd>
        </div>
        <div>
          <dt>Due</dt>
          <dd>{{ fmt(assignment.dueDate, DUE_FULL) }}</dd>
        </div>
        <div>
          <dt>Submitted</dt>
          <dd>
            {{ assignment.submittedAt ? fmt(assignment.submittedAt, DUE_FULL) : '-' }}
            <span v-if="assignment.submittedAt" :class="isLate(assignment) ? 'late-tag' : 'ontime-tag'">
              {{ isLate(assignment) ? 'Late' : 'On time' }}
            </span>
          </dd>
        </div>
        <div>
          <dt>File</dt>
          <dd>{{ assignment.fileName ?? 'No file' }}</dd>
        </div>
        <div>
          <dt>Grade</dt>
          <dd v-if="assignment.grade !== null">
            {{ assignment.grade }} / {{ assignment.maxGrade }} ({{ percent(assignment.grade, assignment.maxGrade) }}%)
          </dd>
          <dd v-else>Awaiting grade</dd>
        </div>
      </dl>

      <div v-if="assignment.feedback" class="detail-feedback">
        <p class="feedback-text">{{ assignment.feedback.text }}</p>
        <div class="feedback-author">
          <div class="mini-avatar">{{ initials(assignment.feedback.by) }}</div>
          <span>{{ assignment.feedback.by }} · {{ fmt(assignment.feedback.date, DATE_SHORT) }}</span>
        </div>
      </div>
    </section>
    </div>
  </Transition>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(15, 23, 42, 0.45);
}
.modal { max-width: 460px; max-height: 90vh; overflow-y: auto; }

.detail-list { display: grid; gap: 12px; margin: 0 0 16px; }
.detail-list div { display: flex; justify-content: space-between; gap: 16px; font-size: 13px; }
.detail-list dt { color: #64748b; }
.detail-list dd { margin: 0; font-weight: 600; text-align: right; }
.detail-feedback { border-top: 1px solid #f3f4f8; padding-top: 14px; }

.late-tag,
.ontime-tag {
  margin-left: 6px;
  padding: 2px 8px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 600;
}
.late-tag { background: #fde3e2; color: #e5484d; }
.ontime-tag { background: #d9f6e4; color: #22a862; }

:global(:root[data-theme="dark"]) .modal {
  background: #151b28;
  border-color: #262e40;
  color: #e8ecf4;
}
:global(:root[data-theme="dark"]) .detail-list dt {
  color: #8f9bb3;
}
:global(:root[data-theme="dark"]) .detail-feedback {
  border-top-color: #262e40;
}
</style>
