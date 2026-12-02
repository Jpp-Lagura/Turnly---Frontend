<script setup>
import { TrendingUp } from 'lucide-vue-next'

defineProps({
  period: { type: String, required: true },
  series: { type: Object, required: true },
  transactionCount: { type: Number, required: true },
})
</script>

<template>
  <div class="admin-bottom-grid">
    <section class="admin-panel user-chart-panel">
      <div class="chart-summary">
        <h3>User growth</h3>
        <strong>{{ series.growthTotal }}</strong>
        <p><b class="positive"><TrendingUp :size="12" /> {{ series.growthDelta }}</b> vs previous period</p>
      </div>
      <div class="line-chart" aria-label="User growth line chart">
        <svg viewBox="0 0 540 155" preserveAspectRatio="none" role="img">
          <g class="chart-grid">
            <line x1="34" y1="18" x2="526" y2="18" />
            <line x1="34" y1="53" x2="526" y2="53" />
            <line x1="34" y1="88" x2="526" y2="88" />
            <line x1="34" y1="123" x2="526" y2="123" />
          </g>
          <text x="2" y="21">20K</text>
          <text x="2" y="56">15K</text>
          <text x="2" y="91">10K</text>
          <text x="9" y="126">5K</text>
          <path class="area" :d="series.area" />
          <path class="growth-line" :d="series.path" />
          <circle cx="526" :cy="series.endY" r="3.5" />
          <g class="x-labels">
            <text
              v-for="(bar, idx) in series.bars"
              :key="bar.label"
              :x="34 + idx * 79"
              y="144"
            >
              {{ bar.label }}
            </text>
          </g>
        </svg>
      </div>
    </section>

    <section class="admin-panel activity-panel">
      <div class="chart-summary">
        <h3>Activity trends</h3>
        <strong>{{ transactionCount }} transactions</strong>
        <p>Platform activity distribution ({{ period }})</p>
      </div>
      <div class="activity-chart-wrap" aria-label="Activity trends bar chart">
        <div class="activity-chart">
          <div v-for="bar in series.bars" :key="bar.label" class="activity-column">
            <div class="activity-bar" :style="{ height: `${bar.value}%` }" />
          </div>
        </div>
        <div class="activity-labels">
          <span v-for="bar in series.bars" :key="bar.label">{{ bar.label }}</span>
        </div>
      </div>
    </section>
  </div>
</template>
