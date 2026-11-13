<script setup>
import { ref, watch, nextTick, computed, onBeforeUnmount } from 'vue'
import { useSubmissionsStore } from '@/stores/submissions'

const store = useSubmissionsStore()
const closeBtn = ref(null)

const item = computed(() => store.modalItem)
const fb = computed(() => item.value?.feedback)
const total = computed(() => {
  const r = fb.value?.rubric
  return r ? { score: r.reduce((a, c) => a + c.score, 0), max: r.reduce((a, c) => a + c.max, 0) } : null
})

function onKey(e) {
  if (e.key === 'Escape') store.closeModal()
}

// Esc to close, scroll lock, and focus the close button when a modal opens
watch(
  () => store.modalType,
  async (type) => {
    if (type) {
      document.addEventListener('keydown', onKey)
      document.body.style.overflow = 'hidden'
      await nextTick()
      closeBtn.value?.focus()
    } else {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }
)

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <!-- ========== Modals ========== -->
    <Transition name="modal">
      <div v-if="store.modalType" class="modal-backdrop" @click.self="store.closeModal">

        <!-- Details modal -->
        <div
          v-if="store.modalType === 'details'"
          class="modal"
          role="dialog" aria-modal="true" aria-labelledby="m-title"
        >
          <button ref="closeBtn" class="modal-close" aria-label="Close" @click="store.closeModal">✕</button>

          <h3 id="m-title">{{ item.assignment }}</h3>
          <p class="muted">{{ item.course }}</p>

          <dl>
            <dt>Submitted</dt>
            <dd>{{ store.fmtDate(item.submittedAt) }}, {{ store.fmtTime(item.submittedAt) }}</dd>

            <dt>File</dt>
            <dd>{{ item.file }} <span class="muted">· {{ item.size }}</span></dd>

            <dt>Status</dt>
            <dd><span class="pill" :class="store.toneOf(item.status)">{{ item.status }}</span></dd>

            <template v-if="item.grade">
              <dt>Grade</dt>
              <dd>{{ item.grade }}</dd>
            </template>
          </dl>

          <div class="modal-actions">
            <button v-if="item.feedback" class="btn" @click="store.openFeedback(item)">View feedback</button>
            <button class="btn" @click="store.download(item)">Download</button>
            <button class="btn" @click="store.closeModal">Close</button>
          </div>
        </div>

        <!-- Feedback modal -->
        <div
          v-else-if="store.modalType === 'feedback' && fb"
          class="modal wide"
          role="dialog" aria-modal="true" aria-labelledby="m-title"
        >
          <button ref="closeBtn" class="modal-close" aria-label="Close" @click="store.closeModal">✕</button>

          <h3 id="m-title">Feedback · {{ item.assignment }}</h3>
          <p class="muted">
            {{ item.course }} · {{ fb.instructor }} · {{ store.fmtDate(fb.date) }}
          </p>

          <div v-if="item.grade" class="grade-big">
            <span>{{ item.grade }}</span>
            <small class="muted">Final grade</small>
          </div>

          <h4>Instructor comment</h4>
          <p class="comment" :class="{ warn: item.status === 'Needs Revision' }">{{ fb.comment }}</p>

          <template v-if="fb.rubric">
            <h4>Rubric</h4>
            <ul class="rubric">
              <li v-for="r in fb.rubric" :key="r.criterion">
                <span>{{ r.criterion }}</span>
                <div class="bar"><i :style="{ width: (r.score / r.max) * 100 + '%' }" /></div>
                <b>{{ r.score }}/{{ r.max }}</b>
              </li>
              <li class="total">
                <span>Total</span><span /><b>{{ total.score }}/{{ total.max }}</b>
              </li>
            </ul>
          </template>

          <template v-if="fb.revise">
            <h4>Before you resubmit</h4>
            <ul class="checklist">
              <li v-for="r in fb.revise" :key="r">{{ r }}</li>
            </ul>
          </template>

          <div class="modal-actions">
            <button class="btn" @click="store.download(item)">Download my file</button>
            <button class="btn" @click="store.closeModal">Close</button>
          </div>
        </div>

      </div>
    </Transition>

    <!-- ========== Toast ========== -->
    <Transition name="toast">
      <div v-if="store.toast" class="toast" role="status">{{ store.toast }}</div>
    </Transition>
  </Teleport>
</template>