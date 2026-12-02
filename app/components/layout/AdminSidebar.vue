<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import {
  LayoutGrid,
  Users,
  CreditCard,
  BarChart3,
  Bell,
  Settings,
  ArrowBigLeft,
  X,
} from 'lucide-vue-next'
import { ADMIN_NAV_ITEMS } from '~/constants/navigation'
import { useSettingsStore } from '~/stores/settings'
import { initialsOf } from '~/utils/db'

const ICONS = {
  LayoutGrid,
  Users,
  CreditCard,
  BarChart3,
  Bell,
  Settings,
}

const auth = useAuthStore()
const settings = useSettingsStore()
const menuOpen = ref(false)
const route = useRoute()

const adminName = computed(() =>
  String(auth.user?.name || settings.saved.profile.displayName || 'Administrator').trim()
)
const adminInitials = computed(() => initialsOf(adminName.value))
const adminAvatar = computed(() =>
  String(settings.userId) === String(auth.user?.id) ? settings.saved.profile.avatar : null
)
const topbarUser = computed(() => ({
  name: adminName.value,
  role: 'Administrator',
  initials: adminInitials.value,
  avatar: adminAvatar.value,
}))

watch(() => route.fullPath, () => {
  menuOpen.value = false
})

function closeMenu() {
  menuOpen.value = false
}

onMounted(() => {
  void settings.load()
})

useEscapeKey(closeMenu)

async function logout() {
  await auth.logout()
  await navigateTo('/auth')
}
</script>

<template>
  <div class="shell admin-shell">
    <div v-if="menuOpen" class="sidebar-backdrop" aria-hidden="true" @click="closeMenu" />

    <aside id="admin-navigation" class="side admin-side" :class="{ 'is-open': menuOpen }">
      <div class="side-header">
        <strong class="brand">Turnly</strong>
        <button class="mobile-menu-close" type="button" aria-label="Close navigation menu" @click="closeMenu">
          <X :size="20" />
        </button>
      </div>
      <p class="side-section-label">Administration</p>
      <nav @click="closeMenu">
        <NuxtLink
          v-for="item in ADMIN_NAV_ITEMS"
          :key="item.to"
          :to="item.to"
          :exact-active-class="item.exact ? 'active' : undefined"
          :active-class="item.exact ? undefined : 'active'"
        >
          <component :is="ICONS[item.icon]" :size="18" />
          <span>{{ item.label }}</span>
        </NuxtLink>

        <button class="logout-link" type="button" @click="logout">
          <ArrowBigLeft :size="18" />
          <span>Logout</span>
        </button>
      </nav>

      <div class="admin-profile">
        <div class="admin-profile-avatar">
          <img v-if="adminAvatar" :src="adminAvatar" :alt="adminName" />
          <template v-else>{{ adminInitials }}</template>
        </div>
        <div>
          <strong>{{ adminName }}</strong>
          <small>Administrator</small>
        </div>
      </div>
    </aside>

    <main class="main">
      <LayoutTopbar
        :show-menu-button="true"
        :user="topbarUser"
        search-placeholder="Search users, actions..."
        @open-menu="menuOpen = true"
      />
      <slot />
    </main>
  </div>
</template>

<style src="~/assets/css/sidebar-layout.css" scoped></style>
<style scoped>
.admin-side { width: 236px; padding: 18px 20px 14px; }
.admin-side .brand { margin: 0; font-size: 17px; }
.admin-side .side-header { margin-bottom: 30px; }
.side-section-label { margin: 0 0 8px; color: #94a3b8; font-size: 10px; }
.admin-side nav { gap: 5px; }
.admin-side nav a, .admin-side nav .logout-link { min-height: 40px; padding: 9px 12px; font-size: 12px; border-radius: 7px; }
.admin-profile { position: absolute; left: 20px; bottom: 24px; display: flex; align-items: center; gap: 9px; }
.admin-profile-avatar { width: 28px; height: 28px; border-radius: 50%; overflow: hidden; display: grid; place-items: center; background: #eef0f7; color: #64748b; font-size: 9px; font-weight: 700; flex-shrink: 0; }
.admin-profile-avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
:root[data-theme="dark"]:not([data-theme-pref="system"]) .admin-profile strong { color: #e8ecf4; }
:root[data-theme="dark"]:not([data-theme-pref="system"]) .admin-profile-avatar { background: #232b45; color: #e8ecf4; }
.admin-profile strong, .admin-profile small { display: block; }
.admin-profile strong { font-size: 10px; color: #334155; }
.admin-profile small { margin-top: 2px; font-size: 9px; color: #94a3b8; }
@media (max-width: 768px) { .admin-profile { position: static; margin-top: 30px; } }
</style>
