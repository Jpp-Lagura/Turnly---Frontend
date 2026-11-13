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
          <h1>Submissions</h1>
          <p>Review student work and leave feedback for each assignment.</p>
        </div>
      </header>

      <section class="card">
        <div class="card-header">
          <h2>Latest uploads</h2>
        </div>
        <ul>
          <li>Database Systems · Sam Student · 2 hours ago</li>
          <li>Applied Statistics · Maya Lopez · Today</li>
          <li>Network Security · Chris Chen · Yesterday</li>
        </ul>
      </section>
    </main>
  </div>
</template>