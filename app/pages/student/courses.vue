<script setup>
  definePageMeta({
    layout: 'student-sidebar'
  })


</script>
<template>
<topbar></topbar>
 <page-title></page-title>
  
<main class="page">
 
    
 
    <!-- Summary banner -->
    <div class="summary">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" /><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />
      </svg>
      <span>6 enrolled courses · 5 in progress · 1 completed</span>
    </div>
 
    <!-- Search + pills -->
    <section class="search-row">
      <div class="search">
        <label for="search">Search courses</label>
        <input id="search" type="text" placeholder="Search by course name or code..." />
      </div>
      <div class="pills">
        <button class="pill pill--active">All · 6</button>
        <button class="pill">In Progress · 5</button>
        <button class="pill">Completed · 1</button>
      </div>
    </section>
 
    <!-- Section heading -->
    <div class="section-head">
      <h2>Enrolled courses</h2>
      <span>Fall 2026</span>
    </div>
 
    <!-- Course cards -->
    <section class="grid">
 
      <article class="card card--design">
        <div class="card__top">
          <div class="card__id">
            <span class="icon-box">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
            </span>
            <strong>DESIGN 210</strong>
          </div>
          <span class="status">In progress</span>
        </div>
        <div class="card__body">
          <h3>Interaction Design</h3>
          <p class="prof">Prof. Sofia Rivera</p>
          <p class="pending">2 pending assignments</p>
          <div class="progress-label"><span>Learning progress</span><strong>45%</strong></div>
          <div class="bar"><div class="bar__fill" style="width:45%"></div></div>
          <button class="btn">View Course</button>
        </div>
      </article>
 
      <article class="card card--cs">
        <div class="card__top">
          <div class="card__id">
            <span class="icon-box">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>
            </span>
            <strong>CS 201</strong>
          </div>
          <span class="status">In progress</span>
        </div>
        <div class="card__body">
          <h3>Database Systems</h3>
          <p class="prof">Dr. Elena Brooks</p>
          <p class="pending pending--zero">0 pending assignments</p>
          <div class="progress-label"><span>Learning progress</span><strong>58%</strong></div>
          <div class="bar"><div class="bar__fill" style="width:58%"></div></div>
          <button class="btn">View Course</button>
        </div>
      </article>
 
      <article class="card card--stat">
        <div class="card__top">
          <div class="card__id">
            <span class="icon-box">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/></svg>
            </span>
            <strong>STAT 202</strong>
          </div>
          <span class="status">In progress</span>
        </div>
        <div class="card__body">
          <h3>Applied Statistics</h3>
          <p class="prof">Dr. Amir Patel</p>
          <p class="pending">1 pending assignment</p>
          <div class="progress-label"><span>Learning progress</span><strong>42%</strong></div>
          <div class="bar"><div class="bar__fill" style="width:42%"></div></div>
          <button class="btn">View Course</button>
        </div>
      </article>
 
      <article class="card card--res">
        <div class="card__top">
          <div class="card__id">
            <span class="icon-box">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
            </span>
            <strong>RES 110</strong>
          </div>
          <span class="status">In progress</span>
        </div>
        <div class="card__body">
          <h3>Research Methods</h3>
          <p class="prof">Prof. Daniel Park</p>
          <p class="pending">1 pending assignment</p>
          <div class="progress-label"><span>Learning progress</span><strong>50%</strong></div>
          <div class="bar"><div class="bar__fill" style="width:50%"></div></div>
          <button class="btn">View Course</button>
        </div>
      </article>
 
      <article class="card card--it">
        <div class="card__top">
          <div class="card__id">
            <span class="icon-box">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5z"/><path d="M9 12l2 2 4-4"/></svg>
            </span>
            <strong>IT 401</strong>
          </div>
          <span class="status">In progress</span>
        </div>
        <div class="card__body">
          <h3>Network Security</h3>
          <p class="prof">Dr. Naomi Ellis</p>
          <p class="pending pending--zero">0 pending assignments</p>
          <div class="progress-label"><span>Learning progress</span><strong>66%</strong></div>
          <div class="bar"><div class="bar__fill" style="width:66%"></div></div>
          <button class="btn">View Course</button>
        </div>
      </article>
 
      <article class="card card--eng">
        <div class="card__top">
          <div class="card__id">
            <span class="icon-box">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3l4 4L8 20l-5 1 1-5z"/></svg>
            </span>
            <strong>ENG 105</strong>
          </div>
          <span class="status">Completed</span>
        </div>
        <div class="card__body">
          <h3>Academic Writing</h3>
          <p class="prof">Prof. Olivia Grant</p>
          <p class="pending pending--zero">0 pending assignments</p>
          <div class="progress-label"><span>Learning progress</span><strong>100%</strong></div>
          <div class="bar"><div class="bar__fill" style="width:100%"></div></div>
          <button class="btn">View Course</button>
        </div>
      </article>
 
    </section>
 
    <!-- Help box -->
    <section class="help">
      <div>
        <strong>Missing a course?</strong>
        <p>New enrollments can take up to 24 hours to appear. Your academic advisor can help.</p>
      </div>
      <button class="btn btn--inline">Contact advisor</button>
    </section>
 
    <footer class="foot">SubmitHub · Fall 2026 · All times shown in Eastern Time</footer>
  </main>

</template>

<style src="~/assets/css/student-courses.css"></style>