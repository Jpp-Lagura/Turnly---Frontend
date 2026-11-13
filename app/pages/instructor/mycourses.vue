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
          <h1>My courses</h1>
          <p>Manage your sections, assignments, and cohort progress.</p>
        </div>
      </header>

      <section class="grid">
        <article class="card">
          <h3>CS 201 · Database Systems</h3>
          <p>42 students enrolled</p>
          <button class="btn-submit" type="button">Open section</button>
        </article>

        <article class="card">
          <h3>IT 401 · Network Security</h3>
          <p>29 students enrolled</p>
          <button class="btn-submit" type="button">Open section</button>
        </article>

        <article class="card">
          <h3>STAT 202 · Applied Statistics</h3>
          <p>36 students enrolled</p>
          <button class="btn-submit" type="button">Open section</button>
        </article>
      </section>
    </main>
  </div>
</template>