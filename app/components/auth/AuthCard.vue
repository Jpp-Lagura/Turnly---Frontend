<script setup>
import { z } from 'zod'
import { loginSchema, signupSchema } from '~/utils/auth-schemas'

const auth = useAuthStore()

const mode = ref('login')
const role = ref('student')

const login = reactive({
  email: '',
  password: '',
  remember: false
})

const signup = reactive({
  name: '',
  studentId: '',
  department: '',
  email: '',
  password: '',
  terms: false
})

const errors = ref({})
const serverError = ref('')
const loading = ref(false)

const isLogin = computed(() => mode.value === 'login')

const title = computed(() =>
  isLogin.value ? 'Welcome back' : 'Create your account'
)

const lead = computed(() => {
  if (isLogin.value) {
    return 'Log in to pick up where you left off.'
  }

  return role.value === 'student'
    ? 'Join your courses and start submitting.'
    : 'Set up your courses and start grading.'
})

function resetFeedback() {
  errors.value = {}
  serverError.value = ''
}

function setMode(next) {
  mode.value = next
  resetFeedback()
}

watch(role, resetFeedback)

function onTabKeydown(e) {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return

  setMode(isLogin.value ? 'signup' : 'login')

  nextTick(() => {
    document.getElementById(`tab-${mode.value}`)?.focus()
  })
}

function clear(key) {
  if (errors.value[key]) {
    delete errors.value[key]
  }
}

function validate() {
  const data = isLogin.value
    ? { role: role.value, ...login }
    : { role: role.value, ...signup }

  const result = isLogin.value
    ? loginSchema.safeParse(data)
    : signupSchema.safeParse(data)

  if (result.success) {
    errors.value = {}
    return true
  }

  errors.value = z.flattenError(result.error).fieldErrors
  return false
}

async function submit() {
  resetFeedback()

  if (isLogin.value && login.email.trim().toLowerCase() === 'admin') {
    if (!login.password) {
      errors.value = { password: ['Password is required.'] }
      return
    }

    loading.value = true
    try {
      const authenticatedUser = await auth.login({
        email: 'admin',
        password: login.password,
        role: 'admin',
        remember: login.remember
      })
      await navigateTo(auth.homeFor(authenticatedUser.role))
    } catch (error) {
      serverError.value = error?.message || 'Something went wrong. Please try again.'
    } finally {
      loading.value = false
    }
    return
  }

  if (!validate()) return

  loading.value = true

  try {
    const authenticatedUser = isLogin.value
      ? await auth.login({
          email: login.email,
          password: login.password,
          role: role.value,
          remember: login.remember
        })
      : await auth.signup({
          name: signup.name,
          studentId: signup.studentId,
          department: signup.department,
          email: signup.email,
          password: signup.password,
          terms: signup.terms,
          role: role.value
        })

    await navigateTo(auth.homeFor(authenticatedUser.role))
  } catch (error) {
    serverError.value = error?.message || 'Something went wrong. Please try again.'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  auth.initialize()
})
</script>

<template>
  <main class="auth">
    <NuxtLink class="brand" to="/" aria-label="Turnly home">
      <span class="brand-mark">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
        </svg>
      </span>
      Turnly
    </NuxtLink>

    <section id="card" class="card">
      <!-- LOGIN / SIGNUP TABS -->
      <div
        id="tabs"
        class="tabs"
        :data-mode="mode"
        role="tablist"
        aria-label="Account"
        @keydown="onTabKeydown"
      >
        <button
          id="tab-login"
          class="tab"
          role="tab"
          type="button"
          :aria-selected="mode === 'login'"
          :tabindex="mode === 'login' ? 0 : -1"
          @click="setMode('login')"
        >
          Log in
        </button>

        <button
          id="tab-signup"
          class="tab"
          role="tab"
          type="button"
          :aria-selected="mode === 'signup'"
          :tabindex="mode === 'signup' ? 0 : -1"
          @click="setMode('signup')"
        >
          Sign up
        </button>
      </div>

      <header class="head">
        <h1 id="title">{{ title }}</h1>
        <p id="lead">{{ lead }}</p>
      </header>

      <AuthRoleSelector v-model="role" />

      <div id="panel" role="tabpanel" :aria-labelledby="`tab-${mode}`">
        <p v-if="serverError" class="form-error" role="alert">
          {{ serverError }}
        </p>

        <AuthLoginForm
          v-if="isLogin"
          :role="role"
          :form="login"
          :errors="errors"
          :loading="loading"
          @submit="submit"
          @clear="clear"
          @switch-mode="setMode"
        />

        <AuthSignupForm
          v-else
          :role="role"
          :form="signup"
          :errors="errors"
          :loading="loading"
          @submit="submit"
          @clear="clear"
          @switch-mode="setMode"
        />
      </div>
    </section>

    <NuxtLink class="back" to="/">
      ← Back to home
    </NuxtLink>
  </main>
</template>

<style src="~/assets/css/auth.css"></style>

<style scoped>
.form-error {
  margin: 0 0 14px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fef2f2;
  color: #b42318;
  font-size: 14px;
}
</style>
