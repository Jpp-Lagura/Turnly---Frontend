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
          <h1>Gradebook</h1>
          <p>Monitor assessment performance and track grades by course.</p>
        </div>
      </header>

      <section class="card">
        <div class="card-header">
          <h2>Course summary</h2>
        </div>
        <table class="assignments-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Course</th>
              <th>Average</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Sam Student</td>
              <td>CS 201</td>
              <td>92%</td>
              <td>On track</td>
            </tr>
            <tr>
              <td>Alex Nguyen</td>
              <td>STAT 202</td>
              <td>87%</td>
              <td>On track</td>
            </tr>
          </tbody>
        </table>
      </section>
    </main>
  </div>
</template>