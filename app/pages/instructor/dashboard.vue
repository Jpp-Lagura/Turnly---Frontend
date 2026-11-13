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
          <h1>Instructor dashboard</h1>
          <p>Track class activity, submissions, and upcoming work.</p>
        </div>
      </header>

      <section class="stats-grid">
        <div class="stat-card stat-indigo">
          <div class="stat-top">
            <span class="stat-label">Courses</span>
          </div>
          <div class="stat-number">6</div>
          <div class="stat-sub">Active this term</div>
        </div>

        <div class="stat-card stat-amber">
          <div class="stat-top">
            <span class="stat-label">Pending reviews</span>
          </div>
          <div class="stat-number">18</div>
          <div class="stat-sub">Needs attention</div>
        </div>

        <div class="stat-card stat-green">
          <div class="stat-top">
            <span class="stat-label">Submissions</span>
          </div>
          <div class="stat-number">142</div>
          <div class="stat-sub">Across all classes</div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <h2>Today’s priorities</h2>
        </div>
        <ul>
          <li>Review 5 overdue assignments from Database Systems.</li>
          <li>Post feedback for the Research Methods proposal workshop.</li>
          <li>Confirm the weekly office hour schedule.</li>
        </ul>
      </section>
    </main>
  </div>
</template>