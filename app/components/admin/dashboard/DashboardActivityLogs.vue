<script setup>
import { ChevronDown } from 'lucide-vue-next'

defineProps({
  roleFilter: { type: String, required: true },
  roles: { type: Array, required: true },
  logs: { type: Array, required: true },
})

const emit = defineEmits(['update:roleFilter'])
</script>

<template>
  <section class="admin-panel activity-logs-panel" aria-label="Users Activity logs">
    <div class="logs-head">
      <div>
        <h3>Users Activity logs</h3>
        <p>Recent sign-ins, submissions, grading, and access events</p>
      </div>
      <label class="period-select logs-filter">
        <select
          :value="roleFilter"
          aria-label="Filter activity logs by role"
          @change="emit('update:roleFilter', $event.target.value)"
        >
          <option v-for="role in roles" :key="role" :value="role">
            {{ role === 'All' ? 'All roles' : role }}
          </option>
        </select>
        <ChevronDown :size="14" />
      </label>
    </div>

    <div class="logs-table-wrap">
      <div class="logs-table">
        <div class="logs-row logs-header">
          <span>User</span>
          <span>Activity</span>
          <span class="logs-device-col">Device</span>
          <span class="logs-time-col">Timestamp</span>
          <span>Status</span>
        </div>
        <div v-for="log in logs" :key="log.id" class="logs-row">
          <div class="logs-user">
            <span class="logs-avatar">{{ log.initials }}</span>
            <div>
              <strong>{{ log.name }}</strong>
              <small>{{ log.role }}</small>
            </div>
          </div>
          <div class="logs-action">
            <strong>{{ log.action }}</strong>
            <small>{{ log.detail }}</small>
          </div>
          <span class="logs-device logs-device-col">{{ log.device }}</span>
          <span class="logs-time logs-time-col">{{ log.time }}</span>
          <span class="logs-status" :class="log.status === 'Warning' ? 'is-warning' : 'is-success'">
            {{ log.status }}
          </span>
        </div>
      </div>
    </div>
  </section>
</template>
