<script setup>
defineProps({
  role: { type: String, required: true },
  form: { type: Object, required: true },
  errors: { type: Object, required: true },
  loading: { type: Boolean, default: false }
})

const emit = defineEmits(['submit', 'clear', 'switch-mode'])
const showPassword = ref(false)
</script>

<template>
  <form
    id="loginForm"
    novalidate
    @submit.prevent="emit('submit')"
  >
    <!-- EMAIL -->
    <div
      class="field"
      data-field
      :class="{ invalid: errors.email }"
    >
      <label for="l-email">Username or Email</label>

      <div class="input">
        <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </svg>

        <input
          id="l-email"
          v-model.trim="form.email"
          type="text"
          autocomplete="email"
          placeholder="Username or Email"
          :aria-invalid="!!errors.email"
          @input="emit('clear', 'email')"
        >
      </div>

      <span v-if="errors.email" class="err">
        {{ errors.email[0] }}
      </span>
    </div>

    <!-- PASSWORD -->
    <div
      class="field"
      data-field
      :class="{ invalid: errors.password }"
    >
      <div class="label-row">
        <label for="l-pw">Password</label>
        <a href="#" @click.prevent>Forgot password?</a>
      </div>

      <div class="input has-toggle">
        <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="4" y="11" width="16" height="9" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>

        <input
          id="l-pw"
          v-model="form.password"
          :type="showPassword ? 'text' : 'password'"
          autocomplete="current-password"
          placeholder="Enter Password"
          :aria-invalid="!!errors.password"
          @input="emit('clear', 'password')"
        >

        <button
          type="button"
          class="toggle"
          :aria-label="showPassword ? 'Hide password' : 'Show password'"
          @click="showPassword = !showPassword"
        >
          {{ showPassword ? 'Hide' : 'Show' }}
        </button>
      </div>

      <span v-if="errors.password" class="err">
        {{ errors.password[0] }}
      </span>
    </div>

    <!-- REMEMBER ME -->
    <label class="check">
      <input v-model="form.remember" type="checkbox">
      <span>Keep me logged in on this device</span>
    </label>

    <!-- SUBMIT -->
    <button
      id="loginBtn"
      class="btn"
      type="submit"
      :disabled="loading"
    >
      {{ loading ? 'Please wait...' : `Log in as ${role}` }}
    </button>

    <p class="switch">
      New to Turnly?
      <button type="button" @click="emit('switch-mode', 'signup')">
        Create an account
      </button>
    </p>
  </form>
</template>
