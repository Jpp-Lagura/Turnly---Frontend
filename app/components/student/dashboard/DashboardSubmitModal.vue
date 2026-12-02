<script setup>
const props = defineProps({
  assignment: { type: Object, default: null },
  submitFn: { type: Function, required: true },
  storeError: { type: String, default: null }
})

const emit = defineEmits(['close'])

const MAX_FILE_SIZE = 20 * 1024 * 1024
const ALLOWED_EXT = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'jpg', 'jpeg', 'png', 'zip']
const DUE_FULL = { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }

const fmtDue = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-US', DUE_FULL) : '-'

const submissionFile = ref(null)
const submissionComment = ref('')
const submissionError = ref('')
const submitting = ref(false)
const fileInput = ref(null)

watch(
  () => props.assignment,
  () => {
    submissionFile.value = null
    submissionComment.value = ''
    submissionError.value = ''
  }
)

function closeModal() {
  if (submitting.value) return
  emit('close')
}

function validateAndSetFile(file) {
  submissionError.value = ''
  submissionFile.value = null
  if (!file) return
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (!ALLOWED_EXT.includes(ext)) {
    submissionError.value = 'Unsupported file type. Use PDF, DOC(X), PPT(X), JPG, PNG or ZIP.'
    return
  }
  if (file.size > MAX_FILE_SIZE) {
    submissionError.value = 'File size must not exceed 20 MB.'
    return
  }
  submissionFile.value = file
}

function setSubmissionFile(event) {
  validateAndSetFile(event.target.files?.[0])
  event.target.value = ''
}

function onFileDrop(event) {
  validateAndSetFile(event.dataTransfer?.files?.[0])
}

async function confirmSubmission() {
  if (!props.assignment || submitting.value) return
  submitting.value = true
  submissionError.value = ''
  try {
    await props.submitFn(
      props.assignment.id,
      submissionFile.value?.name ?? 'submission.pdf',
      submissionComment.value.trim()
    )
    if (props.storeError) {
      submissionError.value = props.storeError
    } else {
      emit('close')
    }
  } catch (e) {
    submissionError.value = e?.message || 'Submission failed. Please try again.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <Transition name="turnly-modal">
    <div v-if="assignment" class="modal-backdrop" @click.self="closeModal">
    <section class="submit-modal" role="dialog" aria-modal="true" aria-labelledby="submit-title">
      <h2 id="submit-title">Ready to submit?</h2>

      <p class="submit-summary">
        {{ assignment.title }}
        · {{ assignment.courseCode }}
        · Due {{ fmtDue(assignment.dueDate) }}
      </p>

      <div
        class="submission-dropzone"
        :class="{ 'has-file': submissionFile }"
        role="button"
        tabindex="0"
        @click="fileInput?.click()"
        @keydown.enter.prevent="fileInput?.click()"
        @keydown.space.prevent="fileInput?.click()"
        @dragover.prevent
        @drop.prevent="onFileDrop"
      >
        <input
          ref="fileInput"
          class="submission-file-input"
          type="file"
          accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.zip"
          @click.stop
          @change="setSubmissionFile"
        >

        <svg class="upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" />
          <path d="M5 14.5v3A2.5 2.5 0 005.5 20h13a2.5 2.5 0 002.5-2.5v-3" />
        </svg>

        <template v-if="submissionFile">
          <strong>{{ submissionFile.name }}</strong>
          <span>{{ Math.max(1, Math.round(submissionFile.size / 1024)) }} KB selected</span>
        </template>
        <template v-else>
          <strong>Drag &amp; drop a file, or browse files</strong>
          <span>PDF, DOCX, PPTX, JPG, PNG · Max 20 MB</span>
        </template>
      </div>

      <p v-if="submissionError" class="submission-error" role="alert">{{ submissionError }}</p>

      <label class="submission-comments" for="submission-comments">Comments (optional)</label>
      <textarea
        id="submission-comments"
        v-model="submissionComment"
        placeholder="Add a note for your instructor..."
        rows="2"
      ></textarea>

      <button
        class="btn-submit submit-confirm"
        type="button"
        :disabled="submitting"
        @click="confirmSubmission"
      >
        {{ submitting ? 'Submitting...' : 'Submit' }}
      </button>

      <button class="btn-view cancel-btn" type="button" :disabled="submitting" @click="closeModal">
        Cancel
      </button>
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
.submission-dropzone { cursor: pointer; }
.submission-error { margin: 8px 0 0; font-size: 12.5px; color: #b42318; }
.btn-submit:disabled,
.cancel-btn:disabled { opacity: 0.6; cursor: wait; }
.cancel-btn { width: 100%; margin-top: 10px; }
</style>
