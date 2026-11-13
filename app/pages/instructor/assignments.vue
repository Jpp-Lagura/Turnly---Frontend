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
          <h1>Assignments</h1>
          <p>Review class work and manage deadlines across your sections.</p>
        </div>
      </header>

      <section class="card">
        <div class="card-header">
          <h2>Upcoming submissions</h2>
        </div>
        <ul>
          <li>Database Systems · Problem Set 4 · Due Thursday</li>
          <li>Network Security · Lab Reflection · Due Friday</li>
          <li>Applied Statistics · Descriptive Analysis · Due Monday</li>
        </ul>
      </section>
    </main>
  </div>
</template>