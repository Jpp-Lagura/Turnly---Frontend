<script setup>
import { X } from 'lucide-vue-next'

defineProps({
  transaction: { type: Object, default: null },
  timeline: { type: Array, required: true },
  formatDateTime: { type: Function, required: true },
  formatTimeOnly: { type: Function, required: true },
  statusClass: { type: Function, required: true },
})

const emit = defineEmits(['close'])
</script>

<template>
  <Transition name="turnly-drawer">
    <div v-if="transaction" class="tx-drawer-backdrop" @click.self="emit('close')">
    <aside class="tx-drawer" role="dialog" aria-modal="true" aria-labelledby="tx-drawer-title">
      <header class="tx-drawer-head">
        <div>
          <span class="tx-drawer-id">{{ transaction.id }}</span>
          <h2 id="tx-drawer-title">{{ transaction.type }}</h2>
        </div>
        <div class="tx-drawer-head-right">
          <span class="tx-pill" :class="statusClass(transaction.status)">
            <i /> {{ transaction.status }}
          </span>
          <button type="button" class="tx-drawer-close" aria-label="Close drawer" @click="emit('close')">
            <X :size="16" />
          </button>
        </div>
      </header>

      <div class="tx-drawer-body">
        <section class="tx-drawer-section">
          <h3>Details</h3>
          <dl class="tx-dl">
            <dt>Time</dt>
            <dd>{{ formatDateTime(transaction.time) }}</dd>
            <dt>Type</dt>
            <dd>{{ transaction.type }}</dd>
            <dt>Actor</dt>
            <dd>{{ transaction.actor }}</dd>
            <dt v-if="transaction.actorRole">Role</dt>
            <dd v-if="transaction.actorRole">{{ transaction.actorRole }}</dd>
            <dt v-if="transaction.actorEmail">Email</dt>
            <dd v-if="transaction.actorEmail">{{ transaction.actorEmail }}</dd>
            <dt>Description</dt>
            <dd>{{ transaction.description }}</dd>
            <dt>Activity count</dt>
            <dd>{{ transaction.activityCount }}</dd>
            <dt v-if="transaction.course">Course</dt>
            <dd v-if="transaction.course">{{ transaction.course }}</dd>
            <dt v-if="transaction.device">Device</dt>
            <dd v-if="transaction.device">{{ transaction.device }}</dd>
            <dt v-if="transaction.ip">IP address</dt>
            <dd v-if="transaction.ip">{{ transaction.ip }}</dd>
          </dl>
        </section>

        <section class="tx-drawer-section">
          <div class="tx-timeline-head">
            <h3>Activity timeline</h3>
            <span>Oldest first · {{ timeline.length }} step{{ timeline.length === 1 ? '' : 's' }}</span>
          </div>

          <ol class="tx-timeline">
            <li v-for="step in timeline" :key="step.id" class="tx-timeline-item">
              <span class="tx-timeline-dot" :class="statusClass(step.status)" aria-hidden="true" />
              <div class="tx-timeline-content">
                <div class="tx-timeline-top">
                  <strong>{{ step.title }}</strong>
                  <time>{{ formatTimeOnly(step.time) }}</time>
                </div>
                <p>{{ step.detail }}</p>
                <small v-if="step.actor">By {{ step.actor }}</small>
              </div>
            </li>
          </ol>
        </section>
      </div>

      <footer class="tx-drawer-foot">
        <button type="button" @click="emit('close')">Close</button>
      </footer>
    </aside>
    </div>
  </Transition>
</template>
