<script setup>
import {
  AlertCircle,
  ChevronDown,
  Clock,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-vue-next'

defineProps({
  search: { type: String, required: true },
  typeFilter: { type: String, required: true },
  statusFilter: { type: String, required: true },
  dateFilter: { type: String, required: true },
  typeOptions: { type: Array, required: true },
  statusOptions: { type: Array, required: true },
  dateOptions: { type: Array, required: true },
  hasActiveFilters: { type: Boolean, required: true },
  loading: { type: Boolean, required: true },
  error: { type: String, required: true },
  totalTransactions: { type: Number, required: true },
  filteredCount: { type: Number, required: true },
  paged: { type: Array, required: true },
  currentPage: { type: Number, required: true },
  pageCount: { type: Number, required: true },
  showingStart: { type: Number, required: true },
  showingEnd: { type: Number, required: true },
  formatDateTime: { type: Function, required: true },
  statusClass: { type: Function, required: true },
})

const emit = defineEmits([
  'update:search',
  'update:typeFilter',
  'update:statusFilter',
  'update:dateFilter',
  'update:page',
  'reset',
  'retry',
  'select',
])
</script>

<template>
  <section class="tx-card">
    <div class="tx-toolbar">
      <div class="tx-filters-left">
        <label class="tx-search">
          <Search :size="15" aria-hidden="true" />
          <input
            :value="search"
            type="search"
            placeholder="Search actor, type, description, or ID..."
            aria-label="Search activity transactions"
            @input="emit('update:search', $event.target.value)"
          >
        </label>

        <label class="tx-select">
          <select
            :value="typeFilter"
            aria-label="Filter by type"
            @change="emit('update:typeFilter', $event.target.value)"
          >
            <option v-for="opt in typeOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>

        <label class="tx-select">
          <select
            :value="statusFilter"
            aria-label="Filter by status"
            @change="emit('update:statusFilter', $event.target.value)"
          >
            <option v-for="opt in statusOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>

        <label class="tx-select">
          <select
            :value="dateFilter"
            aria-label="Filter by date range"
            @change="emit('update:dateFilter', $event.target.value)"
          >
            <option v-for="opt in dateOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>

        <button
          type="button"
          class="tx-reset-btn"
          :disabled="!hasActiveFilters"
          @click="emit('reset')"
        >
          <RotateCcw :size="14" />
          Reset
        </button>
      </div>

      <span class="tx-count-note">
        {{ filteredCount }} record{{ filteredCount === 1 ? '' : 's' }}
      </span>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="tx-state tx-loading" role="status" aria-live="polite">
      <div v-for="n in 5" :key="n" class="tx-skeleton-row" />
      <p>Loading activity transactions...</p>
    </div>

    <!-- Error State -->
    <div v-else-if="error" class="tx-state tx-error" role="alert">
      <AlertCircle :size="26" />
      <h3>Unable to load transactions</h3>
      <p>{{ error }}</p>
      <button type="button" class="tx-retry-btn" @click="emit('retry')">
        <RefreshCw :size="14" />
        Retry
      </button>
    </div>

    <!-- Empty State -->
    <div v-else-if="!filteredCount" class="tx-state tx-empty-box">
      <Clock :size="26" />
      <h3>{{ totalTransactions ? 'No matching transactions' : 'No transactions yet' }}</h3>
      <p>
        {{
          totalTransactions
            ? 'Try adjusting your search term or resetting the URL filters.'
            : 'Workspace activity and audit logs will appear here once recorded.'
        }}
      </p>
      <button
        v-if="hasActiveFilters"
        type="button"
        class="tx-retry-btn"
        @click="emit('reset')"
      >
        <RotateCcw :size="14" />
        Reset filters
      </button>
    </div>

    <!-- Table -->
    <template v-else>
      <div class="tx-table-wrap">
        <table class="tx-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Type</th>
              <th>Actor</th>
              <th>Description</th>
              <th>Activity count</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="tx in paged"
              :key="tx.id"
              class="tx-row-clickable"
              tabindex="0"
              :aria-label="`Inspect ${tx.type} by ${tx.actor}`"
              @click="emit('select', tx)"
              @keydown.enter.prevent="emit('select', tx)"
              @keydown.space.prevent="emit('select', tx)"
            >
              <td class="tx-time" data-label="Time">{{ formatDateTime(tx.time) }}</td>
              <td data-label="Type"><span class="tx-type-tag">{{ tx.type }}</span></td>
              <td data-label="Actor">
                <div class="tx-actor-cell">
                  <strong>{{ tx.actor }}</strong>
                  <small v-if="tx.actorRole">{{ tx.actorRole }}</small>
                </div>
              </td>
              <td class="tx-desc" data-label="Description">{{ tx.description }}</td>
              <td class="tx-count-col" data-label="Activity count">
                <span class="tx-activity-badge">{{ tx.activityCount }}</span>
              </td>
              <td class="tx-status-col" data-label="Status">
                <span class="tx-pill" :class="statusClass(tx.status)">
                  <i /> {{ tx.status }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer class="tx-footer">
        <span>Showing {{ showingStart }}–{{ showingEnd }} of {{ filteredCount }} transactions</span>
        <div class="tx-pagination">
          <button type="button" :disabled="currentPage <= 1" @click="emit('update:page', currentPage - 1)">Previous</button>
          <button
            v-for="p in pageCount"
            :key="p"
            type="button"
            :class="{ current: p === currentPage }"
            @click="emit('update:page', p)"
          >
            {{ p }}
          </button>
          <button type="button" :disabled="currentPage >= pageCount" @click="emit('update:page', currentPage + 1)">Next</button>
        </div>
      </footer>
    </template>
  </section>
</template>
