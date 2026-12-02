<script setup>
import {
  Upload, Bell, MessageSquareText, TrendingUp,
  UserPlus, FileUp, Award, Zap, Star, ArrowRight,
  Instagram, Linkedin, Twitter
} from 'lucide-vue-next'
import {
  LANDING_FEATURES,
  LANDING_STEPS,
  LANDING_STATS,
  LANDING_TESTIMONIALS
} from '~/constants/landing'

definePageMeta({
  layout: 'landing'
})

const ICONS = { Upload, Bell, MessageSquareText, TrendingUp, UserPlus, FileUp, Award }
</script>

<template>
  <div class="landing">
    <!-- NAVBAR -->
    <header class="navbar">
      <div class="nav-brand">
        <span class="brand-mark">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
          </svg>
        </span>
        Turnly
      </div>

      <nav class="nav-links" aria-label="Main">
        <a href="#home">Home</a>
        <a href="#features">Features</a>
        <a href="#how-it-works">How it Works</a>
        <a href="#contact">Contact</a>
      </nav>

      <div class="nav-actions">
        <NuxtLink to="/auth" class="btn-text">Login</NuxtLink>
        <NuxtLink to="/auth?mode=signup" class="btn-primary">Sign Up</NuxtLink>
      </div>
    </header>

    <!-- HERO + SUBMIT PREVIEW (side by side) -->
    <section id="home" class="hero-wrap">
      <div class="hero-grid">
        <div class="hero">
          <h1>Submit, Track, and Grade Assignments, All in One Place</h1>
          <p>
            From first upload to final grade, Turnly keeps students and
            instructors in sync. Stay organized, meet deadlines, and leave room
            for better learning.
          </p>

          <div class="hero-actions">
            <NuxtLink to="/auth?mode=signup" class="btn-primary">
              <Zap :size="16" />
              Get Started
            </NuxtLink>
            <a href="#features" class="btn-text">Learn More</a>
          </div>

          <div class="trust-row">
            <div class="avatar-stack">
              <span class="mini-avatar">J</span>
              <span class="mini-avatar">A</span>
              <span class="mini-avatar">M</span>
            </div>
            <span>Made for real campus life</span>
          </div>
        </div>

        <div class="submit-preview">
          <div class="submit-card">
            <div class="submit-header">
              <h3>Submit Assignment</h3>
              <span class="submit-badge">Due Oct 13, 2026</span>
            </div>

            <div class="submit-body">
              <div class="assignment-info">
                <div class="assignment-icon">
                  <FileUp :size="22" />
                </div>
                <div>
                  <div class="assignment-title">Database Design Report</div>
                  <div class="assignment-meta">CS 201 · 2.4 MB · PDF</div>
                </div>
              </div>

              <div class="upload-zone">
                <div class="upload-place">
                  <Upload :size="24" class="upload-icon" />
                  <p class="upload-label">Drag files here or click to browse</p>
                  <span class="upload-sub">PDF, DOCX, PPTX, JPG, PNG up to 20 MB</span>
                </div>
              </div>

              <div class="submit-actions">
                <a href="#" class="btn-primary btn-large">
                  <Award :size="18" />
                  Submit Work
                </a>
                <a href="#" class="btn-secondary">Save Draft</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- FEATURES -->
    <section id="features" class="features">
      <span class="eyebrow">EVERYTHING YOU NEED</span>
      <h2>Stay focused on what matters</h2>
      <p class="section-sub">A smarter way to manage coursework, from start to finish.</p>

      <div class="feature-grid">
        <div v-for="feature in LANDING_FEATURES" :key="feature.title" class="feature-card">
          <div class="feature-icon" :class="feature.iconClass">
            <component :is="ICONS[feature.icon]" :size="18" />
          </div>
          <h3>{{ feature.title }}</h3>
          <p>{{ feature.description }}</p>
        </div>
      </div>
    </section>

    <!-- HOW IT WORKS -->
    <section id="how-it-works" class="steps">
      <span class="eyebrow">SIMPLIFIED ON DESIGN</span>
      <h2>Three steps. One clear workflow.</h2>
      <p class="section-sub">No complicated setup. Just a better way to work together.</p>

      <div class="steps-grid">
        <div v-for="step in LANDING_STEPS" :key="step.title" class="step-card">
          <div class="step-icon">
            <component :is="ICONS[step.icon]" :size="20" />
          </div>
          <h3>{{ step.title }}</h3>
          <p>{{ step.description }}</p>
        </div>
      </div>
    </section>

    <!-- STATS -->
    <section class="stats">
      <div v-for="stat in LANDING_STATS" :key="stat.label" class="stat">
        <div class="stat-number">{{ stat.number }}</div>
        <div class="stat-label">{{ stat.label }}</div>
      </div>
    </section>

    <!-- TESTIMONIALS -->
    <section class="testimonials">
      <span class="eyebrow">A LITTLE LOVE FROM CAMPUS</span>
      <h2>Better days start with less busywork</h2>
      <p class="section-sub">For the people learning, teaching, and doing the work.</p>

      <div class="testimonial-grid">
        <div v-for="item in LANDING_TESTIMONIALS" :key="item.name" class="testimonial-card">
          <div class="stars" aria-label="5 out of 5 stars">
            <Star v-for="n in 5" :key="n" :size="14" />
          </div>
          <p class="testimonial-text">{{ item.quote }}</p>
          <div class="testimonial-author">
            <span class="avatar-photo" :style="{ background: item.avatarBg }">{{ item.initials }}</span>
            <div>
              <div class="author-name">{{ item.name }}</div>
              <div class="author-role">{{ item.role }}</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- CTA BANNER -->
    <section class="cta-wrap">
      <div class="cta-banner">
        <div>
          <h2>Ready to simplify your coursework?</h2>
          <p>Your next semester, a little more organized. Start with Turnly.</p>
        </div>
        <NuxtLink to="/auth?mode=signup" class="btn-primary">
          <ArrowRight :size="16" />
          Sign Up
        </NuxtLink>
      </div>
    </section>

    <!-- FOOTER -->
    <footer id="contact" class="footer">
      <div class="footer-top">
        <div class="footer-brand">
          <div class="footer-logo">
            <span class="logo-icon-footer">◆</span>
            Turnly
          </div>
          <p>A shared space for learning to move forward. Built for students. Designed for instructors.</p>

          <div class="social-row">
            <a href="#" aria-label="Instagram"><Instagram :size="15" /></a>
            <a href="#" aria-label="LinkedIn"><Linkedin :size="15" /></a>
            <a href="#" aria-label="Twitter"><Twitter :size="15" /></a>
          </div>
        </div>

        <div class="footer-col">
          <h4>Explore</h4>
          <a href="#home">Home</a>
          <a href="#features">Features</a>
          <a href="#how-it-works">How It Works</a>
          <a href="#contact">Contact</a>
        </div>

        <div class="footer-col">
          <h4>Resources</h4>
          <a href="#">Help Center</a>
          <a href="#">Student Guide</a>
          <a href="#">Instructor Guide</a>
          <a href="#">Privacy &amp; Security</a>
        </div>

        <div class="footer-col">
          <h4>Let's talk</h4>
          <p class="footer-text">hello@turnly.edu</p>
          <p class="footer-text">Monday–Friday<br />9:00 AM–5:00 PM ET</p>
        </div>
      </div>

      <div class="footer-bottom">
        <span>© 2026 Turnly. All rights reserved.</span>
        <div class="footer-bottom-links">
          <a href="#">Privacy Policy</a>
          <span>·</span>
          <a href="#">Terms of Service</a>
        </div>
      </div>
    </footer>
  </div>
</template>

<style src="~/assets/css/landing.css" scoped></style>
