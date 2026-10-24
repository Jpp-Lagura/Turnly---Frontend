<!-- layouts/student_sidebar.vue -->
<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})
import {
  LayoutGrid,ClipboardList, FolderCheck, GraduationCap,Settings,
  BookOpen,ArrowBigLeft,Menu,X,
} from 'lucide-vue-next'

const auth = useAuthStore()
const menuOpen = ref(false)
const route = useRoute()

watch(() => route.fullPath, () => {
  menuOpen.value = false
})

function closeMenu() {
  menuOpen.value = false
}

function onEscape(event: KeyboardEvent) {
  if (event.key === 'Escape') closeMenu()
}

onMounted(() => window.addEventListener('keydown', onEscape))
onUnmounted(() => window.removeEventListener('keydown', onEscape))

async function logout() {
  await auth.logout();
  await navigateTo('/auth');
}

</script>

<template>
  <div class="shell">
    <button
      class="mobile-menu-button"
      type="button"
      aria-label="Open navigation menu"
      aria-controls="student-navigation"
      :aria-expanded="menuOpen"
      @click="menuOpen = true"
    >
      <Menu :size="22" />
    </button>

    <div
      v-if="menuOpen"
      class="sidebar-backdrop"
      aria-hidden="true"
      @click="closeMenu"
    ></div>

    <aside id="student-navigation" class="side" :class="{ 'is-open': menuOpen }">
      <div class="side-header">
        <strong class="brand">Turnly</strong>
        <button class="mobile-menu-close" type="button" aria-label="Close navigation menu" @click="closeMenu">
          <X :size="20" />
        </button>
      </div>
      <nav @click="closeMenu">
        <NuxtLink to="/student/dashboard" exact-active-class="active">
          <LayoutGrid :size="18" /> <span>Dashboard</span>
        </NuxtLink>
        <NuxtLink to="/student/courses" exact-active-class="active">
          <BookOpen :size="18" /> <span>My Courses</span>
        </NuxtLink>
        <NuxtLink to="/student/assignments" active-class="active">
          <ClipboardList :size="18" /> <span>Assignments</span>
        </NuxtLink>
        <NuxtLink to="/student/submissions" active-class="active">
          <FolderCheck :size="18" /> <span>Submissions</span>
        </NuxtLink>
        <NuxtLink to="/student/grades" active-class="active">
          <GraduationCap :size="18" /> <span>Grades</span>
        </NuxtLink>
        <NuxtLink to="/student/settings" active-class="active">
          <Settings :size="18" /> <span>Settings</span>
        </NuxtLink>
        <button class="logout-link" type="button" @click="logout">
          <ArrowBigLeft :size="18" /> <span>Logout</span>
        </button>
      </nav>
    </aside>
    <main class="main">
      <slot />
    </main>
  </div>
</template>

<style src="~/assets/css/sidebar-layout.css" scoped></style>