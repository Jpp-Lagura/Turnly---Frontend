<script setup>
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'

defineProps({
  monthLabel: { type: String, required: true },
  today: { type: Object, required: true },
  calendarCells: { type: Array, required: true },
  deadlines: { type: Array, required: true }
})

const dows = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
</script>

<template>
  <section class="tl-card tl-panel">
    <div class="tl-cal-head">
      {{ monthLabel.split(' ')[0] }} {{ today.year }}
      <div class="tl-cal-nav">
        <button aria-label="Previous month"><ChevronLeft :size="14" /></button>
        <button aria-label="Next month"><ChevronRight :size="14" /></button>
      </div>
    </div>
    <div class="tl-cal-grid">
      <span v-for="(d, i) in dows" :key="i" class="tl-dow">{{ d }}</span>
      <span v-for="(c, i) in calendarCells" :key="i">
        <span v-if="c" class="tl-day" :class="{ 'tl-today': c === today.day, 'tl-deadline': c !== today.day && deadlines.includes(c) }">{{ c }}</span>
      </span>
    </div>
    <div class="tl-legend"><span><i /> Today</span><span><i /> Deadline</span></div>
  </section>
</template>
