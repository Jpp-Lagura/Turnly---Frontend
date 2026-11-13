
<script setup>
import { z } from 'zod'

definePageMeta({
  middleware: 'guest'
})

const auth = useAuthStore()

// ========================================
// VALIDATION SCHEMAS
// ========================================

const loginSchema = z.object({
  role: z.enum(['student', 'instructor']),
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
  remember: z.boolean().optional()
})

const signupSchema = z.object({
  role: z.enum(['student', 'instructor']),
  name: z.string().min(2, 'Full name must be at least 2 characters.'),
  studentId: z.string().optional(),
  department: z.string().optional(),
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  terms: z.boolean().refine(value => value === true, {
    message: 'You must accept the Terms of Service.'
  })
}).superRefine((data, ctx) => {
  if (data.role === 'student' && !data.studentId?.trim()) {
    ctx.addIssue({
      code: 'custom',
      path: ['studentId'],
      message: 'Student ID is required.'
    })
  }

  if (data.role === 'instructor' && !data.department?.trim()) {
    ctx.addIssue({
      code: 'custom',
      path: ['department'],
      message: 'Please select your department.'
    })
  }
})

// ========================================
// STATE
// ========================================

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

const showLoginPw = ref(false)
const showSignupPw = ref(false)

const errors = ref({})
const serverError = ref('')
const loading = ref(false)

// ========================================
// COMPUTED
// ========================================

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

// ========================================
// FORM FUNCTIONS
// ========================================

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

function buildPayload() {
  return isLogin.value
    ? {
        role: role.value,
        ...login
      }
    : {
        role: role.value,
        ...signup
      }
}

// ========================================
// VALIDATION
// ========================================

function validate() {
  const data = buildPayload()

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

// ========================================
// LOGIN / SIGNUP
// ========================================

async function submit() {
  resetFeedback()

  if (!validate()) return

  loading.value = true

  try {
    let authenticatedUser

    if (isLogin.value) {
      authenticatedUser = await auth.login({
        email: login.email,
        password: login.password,
        role: role.value,
        remember: login.remember
      })
    } else {
      authenticatedUser = await auth.signup({
        name: signup.name,
        studentId: signup.studentId,
        department: signup.department,
        email: signup.email,
        password: signup.password,
        terms: signup.terms,
        role: role.value
      })
    }

    await navigateTo(auth.homeFor(authenticatedUser.role))

  } catch (error) {
    serverError.value =
      error?.message || 'Something went wrong. Please try again.'
  } finally {
    loading.value = false
  }
}

// ========================================
// INITIALIZE AUTHENTICATION
// ========================================

onMounted(() => {
  auth.initialize()
})
</script>

<template>
  <main class="auth">
    <NuxtLink class="brand" to="/" aria-label="Turnly home">
      <span class="brand-mark">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>
        </svg>
      </span>
      Turnly
    </NuxtLink>

    <section class="card" id="card">

      <!-- LOGIN / SIGNUP TABS -->
      <div
        class="tabs"
        id="tabs"
        :data-mode="mode"
        role="tablist"
        aria-label="Account"
        @keydown="onTabKeydown"
      >
        <button
          class="tab"
          role="tab"
          id="tab-login"
          type="button"
          :aria-selected="mode === 'login'"
          :tabindex="mode === 'login' ? 0 : -1"
          @click="setMode('login')"
        >
          Log in
        </button>

        <button
          class="tab"
          role="tab"
          id="tab-signup"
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

      <!-- STUDENT / INSTRUCTOR SELECTOR -->
      <fieldset class="roles">
        <legend>I am a</legend>

        <div class="role-grid">

          <div class="role">
            <input
              type="radio"
              name="role"
              id="role-student"
              value="student"
              v-model="role"
            >

            <label for="role-student">
              <span class="role-ic">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <path d="m2 9 10-5 10 5-10 5z"/>
                  <path d="M6 11.5V16c0 1.2 2.7 3 6 3s6-1.8 6-3v-4.5"/>
                </svg>
              </span>

              <span class="role-tx">
                <b>Student</b>
                <small>Submit and track work</small>
              </span>
            </label>
          </div>

          <div class="role">
            <input
              type="radio"
              name="role"
              id="role-instructor"
              value="instructor"
              v-model="role"
            >

            <label for="role-instructor">
              <span class="role-ic">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="4" width="18" height="12" rx="2"/>
                  <path d="M8 20h8M12 16v4"/>
                </svg>
              </span>

              <span class="role-tx">
                <b>Instructor</b>
                <small>Review and grade</small>
              </span>
            </label>
          </div>

        </div>
      </fieldset>

      <div id="panel" role="tabpanel" :aria-labelledby="`tab-${mode}`">

        <p v-if="serverError" class="form-error" role="alert">
          {{ serverError }}
        </p>

        <!-- ================================= -->
        <!-- LOGIN FORM -->
        <!-- ================================= -->

        <form
          v-if="isLogin"
          id="loginForm"
          novalidate
          @submit.prevent="submit"
        >

          <!-- EMAIL -->
          <div
            class="field"
            data-field
            :class="{ invalid: errors.email }"
          >
            <label for="l-email">Email</label>

            <div class="input">
              <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2"/>
                <path d="m3 7 9 6 9-6"/>
              </svg>

              <input
                id="l-email"
                v-model.trim="login.email"
                type="email"
                autocomplete="email"
                placeholder="Email"
                :aria-invalid="!!errors.email"
                @input="clear('email')"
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
                <rect x="4" y="11" width="16" height="9" rx="2"/>
                <path d="M8 11V8a4 4 0 0 1 8 0v3"/>
              </svg>

              <input
                id="l-pw"
                v-model="login.password"
                :type="showLoginPw ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="Enter Password"
                :aria-invalid="!!errors.password"
                @input="clear('password')"
              >

              <button
                type="button"
                class="toggle"
                :aria-label="showLoginPw ? 'Hide password' : 'Show password'"
                @click="showLoginPw = !showLoginPw"
              >
                {{ showLoginPw ? 'Hide' : 'Show' }}
              </button>
            </div>

            <span v-if="errors.password" class="err">
              {{ errors.password[0] }}
            </span>
          </div>

          <!-- REMEMBER ME -->
          <label class="check">
            <input v-model="login.remember" type="checkbox">
            <span>Keep me logged in on this device</span>
          </label>

          <!-- SUBMIT -->
          <button
            class="btn"
            type="submit"
            id="loginBtn"
            :disabled="loading"
          >
            {{ loading ? 'Please wait...' : `Log in as ${role}` }}
          </button>

          <p class="switch">
            New to Turnly?
            <button type="button" @click="setMode('signup')">
              Create an account
            </button>
          </p>

        </form>

        <!-- ================================= -->
        <!-- SIGNUP FORM -->
        <!-- ================================= -->

        <form
          v-else
          id="signupForm"
          novalidate
          @submit.prevent="submit"
        >

          <!-- FULL NAME -->
          <div
            class="field"
            data-field
            :class="{ invalid: errors.name }"
          >
            <label for="s-name">Full name</label>

            <div class="input">
              <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="8" r="4"/>
                <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>
              </svg>

              <input
                id="s-name"
                v-model.trim="signup.name"
                type="text"
                autocomplete="name"
                placeholder="Full Name"
                :aria-invalid="!!errors.name"
                @input="clear('name')"
              >
            </div>

            <span v-if="errors.name" class="err">
              {{ errors.name[0] }}
            </span>
          </div>

          <!-- STUDENT ID -->
          <div
            v-if="role === 'student'"
            class="field"
            data-field
            id="studentField"
            :class="{ invalid: errors.studentId }"
          >
            <label for="s-id">Student ID</label>

            <div class="input">
              <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2"/>
                <circle cx="9" cy="11" r="2"/>
                <path d="M6 16c.6-1.4 1.8-2 3-2s2.4.6 3 2M15 10h3M15 14h3"/>
              </svg>

              <input
                id="s-id"
                v-model.trim="signup.studentId"
                type="text"
                inputmode="numeric"
                placeholder="e.g. 261-01234"
                :aria-invalid="!!errors.studentId"
                @input="clear('studentId')"
              >
            </div>

            <span v-if="errors.studentId" class="err">
              {{ errors.studentId[0] }}
            </span>
          </div>

          <!-- INSTRUCTOR DEPARTMENT -->
          <div
            v-else
            class="field"
            data-field
            id="instructorField"
            :class="{ invalid: errors.department }"
          >
            <label for="s-dept">Department</label>

            <div class="input">
              <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 21V7l8-4 8 4v14M9 21v-6h6v6"/>
              </svg>

              <select
                id="s-dept"
                v-model="signup.department"
                :aria-invalid="!!errors.department"
                @change="clear('department')"
              >
                <option value="">Select your department</option>
                <option>Computer Science</option>
                <option>Information Technology</option>
                <option>Engineering</option>
                <option>Business</option>
                <option>Education</option>
                <option>Sciences</option>
                <option>Arts and Humanities</option>
              </select>
            </div>

            <span v-if="errors.department" class="err">
              {{ errors.department[0] }}
            </span>
          </div>

          <!-- EMAIL -->
          <div
            class="field"
            data-field
            :class="{ invalid: errors.email }"
          >
            <label for="s-email">School email</label>

            <div class="input">
              <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2"/>
                <path d="m3 7 9 6 9-6"/>
              </svg>

              <input
                id="s-email"
                v-model.trim="signup.email"
                type="email"
                autocomplete="email"
                placeholder="Email"
                :aria-invalid="!!errors.email"
                @input="clear('email')"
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
            <label for="s-pw">Password</label>

            <div class="input has-toggle">
              <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <rect x="4" y="11" width="16" height="9" rx="2"/>
                <path d="M8 11V8a4 4 0 0 1 8 0v3"/>
              </svg>

              <input
                id="s-pw"
                v-model="signup.password"
                :type="showSignupPw ? 'text' : 'password'"
                autocomplete="new-password"
                placeholder="Create password"
                :aria-invalid="!!errors.password"
                @input="clear('password')"
              >

              <button
                type="button"
                class="toggle"
                :aria-label="showSignupPw ? 'Hide password' : 'Show password'"
                @click="showSignupPw = !showSignupPw"
              >
                {{ showSignupPw ? 'Hide' : 'Show' }}
              </button>
            </div>

            <span v-if="errors.password" class="err">
              {{ errors.password[0] }}
            </span>

            <span v-else class="hint">
              At least 8 characters.
            </span>
          </div>

          <!-- TERMS -->
          <label class="check" id="termsRow">
            <input
              id="terms"
              v-model="signup.terms"
              type="checkbox"
              @change="clear('terms')"
            >

            <span>
              I agree to the
              <a href="#" @click.prevent>Terms of Service</a>
              and
              <a href="#" @click.prevent>Privacy Policy</a>.
            </span>
          </label>

          <span v-if="errors.terms" class="err terms-err">
            {{ errors.terms[0] }}
          </span>

          <!-- SUBMIT -->
          <button
            class="btn"
            type="submit"
            id="signupBtn"
            :disabled="loading"
          >
            {{ loading ? 'Please wait...' : `Create ${role} account` }}
          </button>

          <p class="switch">
            Already have an account?
            <button type="button" @click="setMode('login')">
              Log in
            </button>
          </p>

        </form>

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

.terms-err {
  display: block;
  margin: -6px 0 12px;
}
</style>
