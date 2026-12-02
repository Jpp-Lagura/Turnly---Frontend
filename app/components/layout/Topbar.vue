<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Bell, Search, Menu } from 'lucide-vue-next'
import NotificationModal from '~/components/layout/NotificationModal.vue'
import { useSettingsStore } from '~/stores/settings'

type TopbarUser = {
  name?: string
  role?: string
  initials?: string
  avatar?: string | null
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
const notificationsOpen = ref(false)
const notificationsViewed = ref(false)
const notificationAnchor = ref<HTMLElement | null>(null)

const auth = useAuthStore()
const settings = useSettingsStore()
const profile = computed(() => props.user ?? auth.user ?? {})
const name = computed(() => profile.value.name || 'User')
const avatar = computed(() =>
  profile.value.avatar ??
  (String(settings.userId) === String(auth.user?.id) ? settings.saved.profile.avatar : null)
)
const initials = computed(() =>
  profile.value.initials ||
  name.value.split(/\s+/).filter(Boolean).map(part => part[0]).join('').slice(0, 2).toUpperCase()
)
const role = computed(() => {
  const value = profile.value.role
  if (!value) return ''
  return value.charAt(0).toUpperCase() + value.slice(1)
})
const effectiveNotificationCount = computed(() =>
  props.notificationCount ?? (notificationsViewed.value ? 0 : null)
)
const notificationLabel = computed(() =>
  effectiveNotificationCount.value === null
    ? 'Notifications'
    : `Notifications, ${effectiveNotificationCount.value} unread`
)

function toggleNotifications() {
  notificationsViewed.value = true
  notificationsOpen.value = !notificationsOpen.value
}

function closeNotificationsOnOutsideClick(event: PointerEvent) {
  if (!notificationsOpen.value) return
  const anchor = notificationAnchor.value
  if (!anchor) return
  // Check composedPath first so clicking a button that unmounts itself (e.g. "Try again") stays inside the panel.
  const path = typeof event.composedPath === 'function' ? event.composedPath() : []
  if (path.includes(anchor)) return
  if (!(event.target instanceof Node) || !anchor.contains(event.target)) {
    notificationsOpen.value = false
  }
}

onMounted(() => document.addEventListener('pointerdown', closeNotificationsOnOutsideClick))
onBeforeUnmount(() => document.removeEventListener('pointerdown', closeNotificationsOnOutsideClick))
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
      <div ref="notificationAnchor" class="notification-anchor">
        <button
          class="icon-btn"
          type="button"
          :aria-label="notificationLabel"
          aria-haspopup="dialog"
          :aria-expanded="notificationsOpen"
          aria-controls="notification-panel"
          @click="toggleNotifications"
        >
          <Bell :size="18" aria-hidden="true" />
          <span v-if="effectiveNotificationCount === null" class="notif-dot" />
          <span v-else-if="effectiveNotificationCount > 0" class="notif-count">{{ effectiveNotificationCount }}</span>
        </button>
        <Transition name="turnly-pop">
          <NotificationModal v-if="notificationsOpen" @close="notificationsOpen = false" />
        </Transition>
      </div>

      <div class="user-chip">
        <div class="avatar">
          <img v-if="avatar" :src="avatar" :alt="name" />
          <template v-else>{{ initials }}</template>
        </div>
        <div class="user-info">
          <div class="user-name">{{ name }}</div>
          <div class="user-role">{{ role }}</div>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.avatar {
  overflow: hidden;
}

.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.notification-anchor {
  position: relative;
}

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

:root[data-theme="dark"] .notif-count {
  border-color: #151b28;
  background: #f1f3f9;
  color: #0d111a;
}

@media (max-width: 520px) {
  .avatar {
  overflow: hidden;
}

.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.notification-anchor {
    position: static;
  }
}
</style>
