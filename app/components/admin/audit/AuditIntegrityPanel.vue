<script setup>
import { AlertTriangle, CheckCircle2, Fingerprint, Info, RefreshCw } from 'lucide-vue-next'

defineProps({
  verification: { type: Object, default: null },
  verifying: { type: Boolean, default: false },
  canVerify: { type: Boolean, default: false },
  formatDateTime: { type: Function, required: true },
})

const emit = defineEmits(['verify', 'inspect-id'])
</script>

<template>
  <section class="al-integrity-card" aria-label="Audit log hash chain consistency check">
    <div class="al-integrity-top">
      <div class="al-integrity-left">
        <div class="al-integrity-heading">
          <span class="al-integrity-kicker">Audit Health</span>
          <h2>Hash chain consistency</h2>
        </div>
        <span
          class="al-integrity-badge"
          :class="{
            'is-ok': verification && verification.supported && verification.brokenCount === 0,
            'is-warn': verification && (!verification.supported || verification.brokenCount > 0),
          }"
        >
          <CheckCircle2 v-if="verification && verification.supported && verification.brokenCount === 0" :size="15" />
          <AlertTriangle v-else-if="verification && verification.brokenCount > 0" :size="15" />
          <Fingerprint v-else :size="15" />
          <template v-if="!verification">Consistency check not run</template>
          <template v-else-if="!verification.supported">Web Crypto SHA-256 unavailable</template>
          <template v-else-if="verification.brokenCount === 0">
            Hash Chain Consistent ({{ verification.validCount }}/{{ verification.checked }} verified)
          </template>
          <template v-else>
            {{ verification.brokenCount }} Consistency Issue{{ verification.brokenCount === 1 ? '' : 's' }} Found
          </template>
        </span>

        <span v-if="verification?.verifiedAt" class="al-integrity-time">
          Last checked {{ formatDateTime(verification.verifiedAt) }}
        </span>
      </div>

      <button
        v-if="canVerify"
        type="button"
        class="al-verify-btn"
        :disabled="verifying"
        @click="emit('verify')"
      >
        <RefreshCw :size="13" :class="{ 'is-spinning': verifying }" />
        {{ verifying ? 'Verifying...' : 'Verify Hash Chain' }}
      </button>
    </div>

    <div v-if="verification?.issues?.length" class="al-integrity-issues" role="alert">
      <strong>Flagged records in <code>audit_logs</code>:</strong>
      <ul>
        <li v-for="issue in verification.issues" :key="issue.id">
          <button type="button" class="al-issue-link" @click="emit('inspect-id', issue.id)">
            {{ issue.id }} ({{ issue.event_id }})
          </button>
          <span>— {{ issue.reason }}</span>
        </li>
      </ul>
    </div>

    <p class="al-integrity-disclaimer">
      <Info :size="13" aria-hidden="true" />
      <span>
        <strong>Frontend-only limitation:</strong> SHA-256 chaining checks local record consistency in <code>audit_logs</code>, and UI permissions control interface access only. JSON files remain modifiable outside the app; tamper-proof immutability requires trusted server-side storage.
      </span>
    </p>
  </section>
</template>
