<script setup lang="ts">
definePageMeta({
  layout: 'instructor-sidebar',
  role: 'instructor',
})
</script>

<template>
  <div class="page-wrap">
    <Topbar />

    <main class="main">
      <header class="page-header">
        <div>
          <h1>Settings</h1>
          <p>Adjust your instructor profile and teaching preferences.</p>
        </div>
      </header>

      <section class="card">
        <div class="card-header">
          <h2>Account preferences</h2>
        </div>
        <ul>
          <li>Email notifications: enabled</li>
          <li>Office hours visibility: public</li>
          <li>Default grading scale: 100-point</li>
        </ul>
      </section>
    </main>
  </div>
</template>