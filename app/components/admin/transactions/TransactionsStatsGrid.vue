<script setup>
import { Activity, Award, FileCheck2, LogIn, ShieldAlert } from 'lucide-vue-next'

defineProps({
  cards: { type: Array, required: true },
  loading: { type: Boolean, default: false },
})

const ICONS = {
  Total: Activity,
  'Sign-ins today': LogIn,
  'Failed sign-ins': ShieldAlert,
  'Submissions today': FileCheck2,
  'Grades today': Award,
}
</script>

<template>
  <section class="tx-stats" aria-label="Activity summary metrics">
    <article v-for="card in cards" :key="card.label" class="tx-stat" :class="`tone-${card.tone}`">
      <div class="tx-stat-head">
        <span class="tx-stat-label">{{ card.label }}</span>
        <span class="tx-stat-icon" :class="`tone-${card.tone}`" aria-hidden="true">
          <component :is="ICONS[card.label] || Activity" :size="15" />
        </span>
      </div>
      <strong>{{ loading ? '—' : card.value }}</strong>
      <small>{{ card.note }}</small>
    </article>
  </section>
</template>
