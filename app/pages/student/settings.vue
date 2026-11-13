<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import { storeToRefs } from 'pinia'
import { useSettingsStore } from '~/stores/settings'

definePageMeta({ layout: 'student-sidebar', middleware: 'auth', role: 'student' })

const store = useSettingsStore()
const { draft } = storeToRefs(store)

/* ---------- tabs ---------- */
const tabs = [
  { key: 'profile', label: 'Profile & account' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'appearance', label: 'Appearance' },
  { key: 'security', label: 'Security' }
]
const activeTab = ref('profile')
function goTo(key) {
  activeTab.value = key
  document.getElementById(`st-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/* ---------- validation display ---------- */
const touched = reactive({})
const attempted = ref(false)
const showErr = (f) => ((touched[f] || attempted.value) ? store.errors[f] : '')

/* ---------- toast ---------- */
const toast = ref('')
let toastTimer
function showToast(msg) {
  toast.value = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.value = ''), 2600)
}

/* ---------- save / cancel ---------- */
function onSave() {
  attempted.value = true
  if (!store.isValid) {
    goTo('profile')
    return
  }
  store.save()
  attempted.value = false
  Object.keys(touched).forEach((k) => delete touched[k])
  showToast('Settings saved')
}
function onCancel() {
  store.discard()
  attempted.value = false
  Object.keys(touched).forEach((k) => delete touched[k])
  showToast('Changes discarded')
}

/* ---------- photo ---------- */
const photoInput = ref(null)
const photoMsg = ref('')
async function onPhoto(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  photoMsg.value = await store.setAvatar(file)
}

/* ---------- modals ---------- */
const modal = ref(null) // 'password' | 'twofactor' | 'sessions' | null
const busy = ref(false)
const formError = ref('')

const pw = reactive({ current: '', next: '', confirm: '', show: false })
const rules = computed(() => [
  { label: 'At least 8 characters', ok: pw.next.length >= 8 },
  { label: 'Upper and lower case letters', ok: /[a-z]/.test(pw.next) && /[A-Z]/.test(pw.next) },
  { label: 'At least one number', ok: /\d/.test(pw.next) }
])
const code = ref('')

function openModal(name) {
  formError.value = ''
  Object.assign(pw, { current: '', next: '', confirm: '', show: false })
  code.value = ''
  modal.value = name
}
const closeModal = () => {
  if (!busy.value) modal.value = null
}

async function submitPassword() {
  busy.value = true
  formError.value = ''
  const r = await store.changePassword({ current: pw.current, next: pw.next, confirm: pw.confirm })
  busy.value = false
  if (!r.ok) return (formError.value = r.error)
  modal.value = null
  showToast('Password updated')
}

async function submitTwoFactor() {
  busy.value = true
  formError.value = ''
  const r = await store.enableTwoFactor(code.value)
  busy.value = false
  if (!r.ok) return (formError.value = r.error)
  modal.value = null
  showToast('Two-step verification is on')
}
function turnOffTwoFactor() {
  store.disableTwoFactor()
  modal.value = null
  showToast('Two-step verification is off')
}

const otherSessions = computed(() => store.account.sessions.filter((s) => !s.current))

/* ---------- lifecycle ---------- */
let mq
const onSystemChange = () => store.applyTheme(store.draft.appearance.theme)
const onKey = (e) => e.key === 'Escape' && closeModal()
const onBeforeUnload = (e) => {
  if (store.isDirty) {
    e.preventDefault()
    e.returnValue = ''
  }
}

onMounted(() => {
  store.load()
  mq = window.matchMedia('(prefers-color-scheme: dark)')
  mq.addEventListener('change', onSystemChange)
  window.addEventListener('keydown', onKey)
  window.addEventListener('beforeunload', onBeforeUnload)
})

onBeforeUnmount(() => {
  mq?.removeEventListener('change', onSystemChange)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('beforeunload', onBeforeUnload)
  clearTimeout(toastTimer)
  if (store.isDirty) store.discard() // also reverts a previewed theme
})

onBeforeRouteLeave(() => {
  if (!store.isDirty) return true
  return window.confirm('You have unsaved changes. Leave without saving?')
})
</script>

<template>
  <div class="st">
    <!-- Header -->
    <header class="st-head">
      <div>
        <h1 class="st-title">Settings</h1>
        <p class="st-sub">Make SubmitHub work for you. Manage your profile and workspace preferences.</p>
      </div>
      <div class="st-semester">
        <label for="st-sem">Semester</label>
        <div class="st-select">
          <select id="st-sem" v-model="draft.workspace.semester">
            <option v-for="s in store.semesters" :key="s" :value="s">{{ s }}</option>
          </select>
          <svg class="st-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </div>
      </div>
    </header>

    <!-- Tabs -->
    <nav class="st-tabs" aria-label="Settings sections">
      <button
        v-for="t in tabs"
        :key="t.key"
        type="button"
        class="st-tab"
        :class="{ 'is-active': activeTab === t.key }"
        :aria-current="activeTab === t.key ? 'true' : undefined"
        @click="goTo(t.key)"
      >
        {{ t.label }}
      </button>
    </nav>

    <div class="st-grid">
      <!-- LEFT -->
      <div class="st-col">
        <!-- Profile -->
        <section id="st-profile" class="st-card">
          <h2 class="st-h2">Profile &amp; account</h2>
          <p class="st-muted">Your name is shown on assignments and submissions.</p>

          <div class="st-me">
            <span class="st-avatar">
              <img v-if="draft.profile.avatar" :src="draft.profile.avatar" alt="Your profile photo" />
              <template v-else>{{ store.initials }}</template>
            </span>
            <div class="st-me-text">
              <strong>{{ draft.profile.displayName || `${draft.profile.firstName} ${draft.profile.lastName}` }}</strong>
              <small>{{ store.profileSubtitle }}</small>
            </div>
            <div class="st-me-actions">
              <button v-if="draft.profile.avatar" type="button" class="st-btn st-btn--ghost" @click="store.removeAvatar">Remove</button>
              <button type="button" class="st-btn" @click="photoInput?.click()">Change photo</button>
            </div>
            <input ref="photoInput" type="file" hidden accept="image/png,image/jpeg,image/webp" @change="onPhoto" />
          </div>
          <p v-if="photoMsg" class="st-err">{{ photoMsg }}</p>

          <div class="st-row2">
            <div class="st-field">
              <label for="st-first">First name</label>
              <input id="st-first" v-model="draft.profile.firstName" class="st-input" type="text" autocomplete="given-name" placeholder="First name" @blur="touched.firstName = true" />
              <p v-if="showErr('firstName')" class="st-err">{{ showErr('firstName') }}</p>
            </div>
            <div class="st-field">
              <label for="st-last">Last name</label>
              <input id="st-last" v-model="draft.profile.lastName" class="st-input" type="text" autocomplete="family-name" placeholder="Last name" @blur="touched.lastName = true" />
              <p v-if="showErr('lastName')" class="st-err">{{ showErr('lastName') }}</p>
            </div>
          </div>

          <div class="st-field">
            <label for="st-display">Display name</label>
            <input id="st-display" v-model="draft.profile.displayName" class="st-input" type="text" placeholder="How your name appears" @blur="touched.displayName = true" />
            <p v-if="showErr('displayName')" class="st-err">{{ showErr('displayName') }}</p>
          </div>

          <div class="st-field">
            <label for="st-email">Contact email {{ draft.notifications.delivery === 'in-app' ? '(optional)' : '' }}</label>
            <input id="st-email" v-model="draft.profile.email" class="st-input" type="email" autocomplete="email" placeholder="Add your preferred email address" @blur="touched.email = true" />
            <p v-if="showErr('email')" class="st-err">{{ showErr('email') }}</p>
            <p v-else class="st-hint">Use your institution's account portal to update your sign-in email.</p>
          </div>
        </section>

        <!-- Appearance & region -->
        <section id="st-appearance" class="st-card">
          <h2 class="st-h2">Appearance &amp; region</h2>
          <p class="st-muted">Choose how your workspace looks and displays time.</p>

          <div class="st-label" id="st-theme-label">Theme</div>
          <div class="st-themes" role="radiogroup" aria-labelledby="st-theme-label">
            <button
              v-for="t in store.options.themes"
              :key="t.value"
              type="button"
              role="radio"
              class="st-theme"
              :class="{ 'is-on': draft.appearance.theme === t.value }"
              :aria-checked="draft.appearance.theme === t.value"
              @click="store.setTheme(t.value)"
            >
              <span class="st-prev" :class="`is-${t.value}`" aria-hidden="true"><i /><i /><i /></span>
              <span class="st-theme-name"><b class="st-radio" />{{ t.label }}</span>
            </button>
          </div>

          <div class="st-field">
            <label for="st-tz">Timezone</label>
            <div class="st-select">
              <select id="st-tz" v-model="draft.appearance.timezone">
                <option v-for="z in store.options.timezones" :key="z.value" :value="z.value">{{ z.label }}</option>
              </select>
              <svg class="st-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </div>
          </div>

          <div class="st-row2">
            <div class="st-field">
              <label for="st-date">Date format</label>
              <div class="st-select">
                <select id="st-date" v-model="draft.appearance.dateFormat">
                  <option v-for="o in store.dateFormatOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
                </select>
                <svg class="st-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </div>
            </div>
            <div class="st-field">
              <label for="st-time">Time format</label>
              <div class="st-select">
                <select id="st-time" v-model="draft.appearance.timeFormat">
                  <option v-for="o in store.timeFormatOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
                </select>
                <svg class="st-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </div>
            </div>
          </div>
          <p class="st-hint">Assignment deadlines use Eastern Time across your workspace.</p>
        </section>
      </div>

      <!-- RIGHT -->
      <div class="st-col">
        <!-- Notifications -->
        <section id="st-notifications" class="st-card">
          <h2 class="st-h2">Notifications</h2>
          <p class="st-muted">Stay informed without losing focus.</p>

          <ul class="st-checks">
            <li v-for="n in store.options.notificationTypes" :key="n.key">
              <label class="st-check">
                <input v-model="draft.notifications[n.key]" type="checkbox" />
                <span class="st-box">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                </span>
                <span class="st-check-text">
                  <strong>{{ n.title }}</strong>
                  <small>{{ n.text }}</small>
                </span>
              </label>
            </li>
          </ul>

          <div class="st-row2 st-divider">
            <div class="st-field">
              <label for="st-remind">Remind me</label>
              <div class="st-select">
                <select id="st-remind" v-model="draft.notifications.remindBefore" :disabled="!draft.notifications.assignmentReminders">
                  <option v-for="o in store.options.remindBefore" :key="o.value" :value="o.value">{{ o.label }}</option>
                </select>
                <svg class="st-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </div>
            </div>
            <div class="st-field">
              <label for="st-delivery">Delivery</label>
              <div class="st-select">
                <select id="st-delivery" v-model="draft.notifications.delivery" @change="touched.email = true">
                  <option v-for="o in store.options.delivery" :key="o.value" :value="o.value">{{ o.label }}</option>
                </select>
                <svg class="st-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </div>
            </div>
          </div>
          <p class="st-hint">You can review all notifications from the bell in your workspace.</p>
        </section>

        <!-- Security -->
        <section id="st-security" class="st-card">
          <h2 class="st-h2">Security</h2>
          <p class="st-muted">Keep your account and coursework protected.</p>

          <div class="st-sec">
            <div>
              <strong>Password</strong>
              <small>
                {{ store.account.passwordChangedAt
                  ? `Last changed ${store.fmtDate(store.account.passwordChangedAt)}.`
                  : 'Manage your sign-in credentials securely.' }}
              </small>
            </div>
            <button type="button" class="st-btn st-btn--bold" @click="openModal('password')">Change password</button>
          </div>

          <div class="st-sec st-sec--box">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /><path d="m9 12 2 2 4-4" />
            </svg>
            <div class="st-sec-grow">
              <strong>Two-step verification</strong>
              <small>{{ store.account.twoFactor ? 'On. Your account has an extra layer of protection.' : 'Add an extra layer of account protection.' }}</small>
            </div>
            <button type="button" class="st-btn st-btn--bold" @click="openModal('twofactor')">
              {{ store.account.twoFactor ? 'Manage' : 'Set up' }}
            </button>
          </div>

          <div class="st-sec">
            <div>
              <strong>Account sessions</strong>
              <small>Review where you're signed in.</small>
            </div>
            <button type="button" class="st-btn st-btn--bold" @click="openModal('sessions')">Manage sessions</button>
          </div>
        </section>
      </div>
    </div>

    <!-- Info banner -->
    <div class="st-info" role="status">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
      <span>{{ store.bannerText }}</span>
    </div>

    <!-- Action bar -->
    <div class="st-actions">
      <div>
        <strong>Your workspace, your way</strong>
        <small :class="{ 'is-dirty': store.isDirty }">
          {{ store.isDirty ? 'You have unsaved changes.' : 'Changes apply to your SubmitHub account.' }}
        </small>
      </div>
      <div class="st-actions-btns">
        <button type="button" class="st-btn" :disabled="!store.isDirty" @click="onCancel">Cancel</button>
        <button type="button" class="st-btn st-btn--dark" :disabled="!store.isDirty" @click="onSave">Save changes</button>
      </div>
    </div>

    <footer class="st-foot">SubmitHub · Fall 2026 · All times shown in Eastern Time</footer>

    <!-- Toast -->
    <Transition name="st-toast">
      <div v-if="toast" class="st-toast" role="status">{{ toast }}</div>
    </Transition>

    <!-- Modals -->
    <div v-if="modal" class="st-overlay" @click.self="closeModal">
      <div class="st-modal" role="dialog" aria-modal="true">
        <!-- Password -->
        <form v-if="modal === 'password'" @submit.prevent="submitPassword">
          <div class="st-modal-head">
            <h3>Change password</h3>
            <button type="button" class="st-x" aria-label="Close" @click="closeModal">×</button>
          </div>
          <div class="st-field">
            <label for="pw-cur">Current password</label>
            <input id="pw-cur" v-model="pw.current" class="st-input" :type="pw.show ? 'text' : 'password'" autocomplete="current-password" />
          </div>
          <div class="st-field">
            <label for="pw-new">New password</label>
            <input id="pw-new" v-model="pw.next" class="st-input" :type="pw.show ? 'text' : 'password'" autocomplete="new-password" />
          </div>
          <ul class="st-rules">
            <li v-for="r in rules" :key="r.label" :class="{ 'is-ok': r.ok }">{{ r.ok ? '✓' : '○' }} {{ r.label }}</li>
          </ul>
          <div class="st-field">
            <label for="pw-con">Confirm new password</label>
            <input id="pw-con" v-model="pw.confirm" class="st-input" :type="pw.show ? 'text' : 'password'" autocomplete="new-password" />
          </div>
          <label class="st-inline"><input v-model="pw.show" type="checkbox" /> Show passwords</label>
          <p v-if="formError" class="st-err">{{ formError }}</p>
          <div class="st-modal-actions">
            <button type="button" class="st-btn" @click="closeModal">Cancel</button>
            <button type="submit" class="st-btn st-btn--dark" :disabled="busy">{{ busy ? 'Updating…' : 'Update password' }}</button>
          </div>
        </form>

        <!-- Two-step -->
        <div v-else-if="modal === 'twofactor'">
          <div class="st-modal-head">
            <h3>Two-step verification</h3>
            <button type="button" class="st-x" aria-label="Close" @click="closeModal">×</button>
          </div>

          <template v-if="store.account.twoFactor">
            <p class="st-text">Two-step verification is on. You'll be asked for a code when you sign in on a new device.</p>
            <div class="st-modal-actions">
              <button type="button" class="st-btn" @click="closeModal">Close</button>
              <button type="button" class="st-btn st-btn--danger" @click="turnOffTwoFactor">Turn off</button>
            </div>
          </template>

          <form v-else @submit.prevent="submitTwoFactor">
            <p class="st-text">Enter the 6-digit code from your authenticator app to turn on two-step verification.</p>
            <div class="st-field">
              <label for="tf-code">Verification code</label>
              <input id="tf-code" v-model="code" class="st-input st-code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000" />
            </div>
            <p v-if="formError" class="st-err">{{ formError }}</p>
            <div class="st-modal-actions">
              <button type="button" class="st-btn" @click="closeModal">Cancel</button>
              <button type="submit" class="st-btn st-btn--dark" :disabled="busy">{{ busy ? 'Verifying…' : 'Turn on' }}</button>
            </div>
          </form>
        </div>

        <!-- Sessions -->
        <div v-else-if="modal === 'sessions'">
          <div class="st-modal-head">
            <h3>Account sessions</h3>
            <button type="button" class="st-x" aria-label="Close" @click="closeModal">×</button>
          </div>
          <ul class="st-sessions">
            <li v-for="s in store.account.sessions" :key="s.id">
              <div>
                <strong>{{ s.device }}<span v-if="s.current" class="st-tag">This device</span></strong>
                <small>{{ s.location }} · {{ store.fmtDate(s.lastActive) }}, {{ store.fmtTime(s.lastActive) }}</small>
              </div>
              <button v-if="!s.current" type="button" class="st-btn" @click="store.signOutSession(s.id)">Sign out</button>
            </li>
          </ul>
          <div class="st-modal-actions">
            <button type="button" class="st-btn" @click="closeModal">Close</button>
            <button type="button" class="st-btn st-btn--danger" :disabled="!otherSessions.length" @click="store.signOutOthers">
              Sign out other sessions
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style src="../../assets/css/student-settings.css"></style>