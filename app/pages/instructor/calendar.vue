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
          <h1>Calendar</h1>
          <p>Keep track of assignment due dates, office hours, and class events.</p>
        </div>
      </header>

      <section class="card">
        <div class="card-header">
          <h2>This week</h2>
        </div>
        <ul>
          <li>Mon · Office hours · 2:00 PM</li>
          <li>Wed · Lab review · 10:30 AM</li>
          <li>Fri · Assignment feedback deadline · 5:00 PM</li>
        </ul>
      </section>
    </main>
  </div>
</template>