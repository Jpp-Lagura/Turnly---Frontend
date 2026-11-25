<script setup lang="ts">
import { computed } from 'vue'
import { Bell, Search, Menu } from 'lucide-vue-next'

type TopbarUser = {
  name?: string
  role?: string
  initials?: string
}

const props = withDefaults(defineProps<{
  user?: TopbarUser | null
  notificationCount?: number | null
  searchPlaceholder?: string
  showMenuButton?: boolean
}>(), {
  user: null,
  notificationCount: null,
  searchPlaceholder: 'Search courses, assignments...',
  showMenuButton: false,
})

const emit = defineEmits<{ openMenu: [] }>()

const auth = useAuthStore()
const profile = computed(() => props.user ?? auth.user ?? {})
const name = computed(() => profile.value.name || 'User')
const initials = computed(() =>
  profile.value.initials ||
  name.value.split(/\s+/).filter(Boolean).map(part => part[0]).join('').slice(0, 2).toUpperCase()
)
const role = computed(() => {
  const value = profile.value.role
  if (!value) return ''
  return value.charAt(0).toUpperCase() + value.slice(1)
})
const notificationLabel = computed(() =>
  props.notificationCount === null
    ? 'Notifications'
    : `Notifications, ${props.notificationCount} unread`
)
</script>

<template>
  <header class="topbar">
    <!-- Hamburger – only visible on mobile, rendered by sidebar components -->
    <button
      v-if="showMenuButton"
      class="topbar-hamburger"
      type="button"
      aria-label="Open navigation menu"
      @click="emit('openMenu')"
    >
      <Menu :size="22" />
    </button>

    <label class="search-box">
      <Search :size="16" aria-hidden="true" />
      <input type="search" :placeholder="searchPlaceholder" />
      <kbd>⌘ K</kbd>
    </label>

    <div class="topbar-right">
      <button class="icon-btn" type="button" :aria-label="notificationLabel">
        <Bell :size="18" aria-hidden="true" />
        <span v-if="notificationCount === null" class="notif-dot" />
        <span v-else-if="notificationCount > 0" class="notif-count">{{ notificationCount }}</span>
      </button>

      <div class="user-chip">
        <div class="avatar">{{ initials }}</div>
        <div class="user-info">
          <div class="user-name">{{ name }}</div>
          <div class="user-role">{{ role }}</div>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.notif-count {
  position: absolute;
  top: -4px;
  right: -5px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border: 2px solid #fff;
  border-radius: 9px;
  background: #0f172a;
  color: #fff;
  font-size: 9px;
  line-height: 12px;
  text-align: center;
}

:global(:root[data-theme="dark"]) .notif-count {
  border-color: #151b28;
  background: #f1f3f9;
  color: #0d111a;
}
</style>
