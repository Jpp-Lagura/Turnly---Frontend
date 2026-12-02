<script setup>
defineProps({
  cards: { type: Array, required: true },
  loading: { type: Boolean, default: false },
})
</script>

<template>
  <section class="tx-stats" aria-label="Activity summary metrics">
    <article v-for="card in cards" :key="card.label" class="tx-stat" :class="`tone-${card.tone}`">
      <span class="tx-stat-label">{{ card.label }}</span>
      <strong>{{ loading ? '—' : card.value }}</strong>
      <small>{{ card.note }}</small>
    </article>
  </section>
</template>
