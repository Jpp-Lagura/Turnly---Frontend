<script setup lang="ts">
import {
  LayoutGrid,
  ClipboardList,
  FolderCheck,
  GraduationCap,
  Calendar,
  Settings,
  BookOpen,
  ArrowBigLeft,
  X,
} from 'lucide-vue-next'
import { STUDENT_NAV_ITEMS } from '~/constants/navigation'

const ICONS: Record<string, unknown> = {
  LayoutGrid,
  BookOpen,
  ClipboardList,
  FolderCheck,
  GraduationCap,
  Calendar,
  Settings,
}

const auth = useAuthStore()
const menuOpen = ref(false)
const route = useRoute()

watch(() => route.fullPath, () => {
  menuOpen.value = false
})

function closeMenu() {
  menuOpen.value = false
}

useEscapeKey(closeMenu)

async function logout() {
  await auth.logout()
  await navigateTo('/auth')
}
</script>

<template>
  <div class="shell">
    <!-- Backdrop (mobile) -->
    <div
      v-if="menuOpen"
      class="sidebar-backdrop"
      aria-hidden="true"
      @click="closeMenu"
    />

    <!-- Sidebar -->
    <aside id="student-navigation" class="side" :class="{ 'is-open': menuOpen }">
      <div class="side-header">
        <strong class="brand">Turnly</strong>
        <button class="mobile-menu-close" type="button" aria-label="Close navigation menu" @click="closeMenu">
          <X :size="20" />
        </button>
      </div>
      <nav @click="closeMenu">
        <NuxtLink
          v-for="item in STUDENT_NAV_ITEMS"
          :key="item.to"
          :to="item.to"
          :exact-active-class="item.exact ? 'active' : undefined"
          :active-class="item.exact ? undefined : 'active'"
        >
          <component :is="ICONS[item.icon]" :size="18" />
          <span>{{ item.label }}</span>
        </NuxtLink>
        <button class="logout-link" type="button" @click="logout">
          <ArrowBigLeft :size="18" /> <span>Logout</span>
        </button>
      </nav>
    </aside>

    <!-- Main area -->
    <main class="main">
      <LayoutTopbar :show-menu-button="true" @open-menu="menuOpen = true" />
      <slot />
    </main>
  </div>
</template>

<style src="~/assets/css/sidebar-layout.css" scoped></style>
