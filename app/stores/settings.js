import { defineStore } from 'pinia'
import defaults from '~/data/settings.json'
import { formatDate, formatTime } from '~/utils/datetime'

const clone = (v) => JSON.parse(JSON.stringify(v))
const KEY = (id) => `submithub:settings:${id}`
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SAMPLE = '2026-10-13T14:18:00Z'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const passwordOk = (p) => p.length >= 8 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p)

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    // Replace with the logged-in user's id (e.g. from your auth store).
    userId: 'stu-001',
    loaded: false,
    hasSaved: false,
    savedAt: null,

    saved: clone(defaults.preferences), // what is applied
    draft: clone(defaults.preferences), // what the form edits
    account: clone(defaults.account),

    semesters: defaults.semesters,
    options: defaults.options
  }),

  getters: {
    isDirty: (s) => JSON.stringify(s.draft) !== JSON.stringify(s.saved),

    errors(state) {
      const p = state.draft.profile
      const n = state.draft.notifications
      const e = {}
      if (!p.firstName.trim()) e.firstName = 'First name is required.'
      if (!p.lastName.trim()) e.lastName = 'Last name is required.'
      if (p.displayName.trim().length > 60) e.displayName = 'Use 60 characters or fewer.'
      const email = p.email.trim()
      if (email && !EMAIL_RE.test(email)) e.email = 'Enter a valid email address.'
      else if (!email && n.delivery !== 'in-app') e.email = 'Add a contact email to receive email notifications.'
      return e
    },

    isValid() {
      return Object.keys(this.errors).length === 0
    },

    initials(state) {
      const p = state.draft.profile
      const src = (p.displayName || `${p.firstName} ${p.lastName}`).trim()
      return src.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?'
    },

    profileSubtitle(state) {
      const sem = state.draft.workspace.semester.replace(/^(\w+)\s(\d{4})$/, '$1 semester $2')
      return `${state.account.role} · ${sem}`
    },

    /* Formatters that follow the saved preferences. Use them anywhere in the app. */
    fmtDate: (s) => (v) => formatDate(v, s.saved.appearance.dateFormat, s.saved.appearance.timezone),
    fmtTime: (s) => (v) => formatTime(v, s.saved.appearance.timeFormat, s.saved.appearance.timezone),

    dateFormatOptions: (s) =>
      s.options.dateFormats.map((o) => ({ value: o.value, label: formatDate(SAMPLE, o.value, 'UTC') })),

    timeFormatOptions: (s) =>
      s.options.timeFormats.map((o) => ({ value: o.value, label: `${o.name} (${formatTime(SAMPLE, o.value, 'UTC')})` })),

    bannerText(state) {
      if (!state.hasSaved) return 'Preferences shown are a suggested setup. Save changes to apply your choices.'
      const when = `${this.fmtDate(state.savedAt)} at ${this.fmtTime(state.savedAt)}`
      return `Your preferences were last saved on ${when}.`
    }
  },

  actions: {
    /* Call once on the client (onMounted). */
    load() {
      if (!import.meta.client || this.loaded) return
      try {
        const raw = localStorage.getItem(KEY(this.userId))
        if (raw) {
          const stored = JSON.parse(raw)
          const base = defaults.preferences
          const prefs = {}
          for (const k of Object.keys(base)) prefs[k] = { ...base[k], ...(stored.preferences?.[k] ?? {}) }
          this.saved = prefs
          this.draft = clone(prefs)
          this.account = { ...this.account, ...(stored.account ?? {}) }
          this.savedAt = stored.savedAt ?? null
          this.hasSaved = Boolean(stored.savedAt)
        }
      } catch {
        /* ignore corrupted storage and keep defaults */
      }
      this.loaded = true
      this.applyTheme(this.saved.appearance.theme)
    },

    persist() {
      if (!import.meta.client) return
      try {
        localStorage.setItem(
          KEY(this.userId),
          JSON.stringify({ preferences: this.saved, account: this.account, savedAt: this.savedAt })
        )
      } catch {
        /* storage full or blocked */
      }
    },

    save() {
      if (!this.isValid) return false
      const next = clone(this.draft)
      next.profile.firstName = next.profile.firstName.trim()
      next.profile.lastName = next.profile.lastName.trim()
      next.profile.email = next.profile.email.trim()
      next.profile.displayName = next.profile.displayName.trim() || `${next.profile.firstName} ${next.profile.lastName}`
      this.saved = next
      this.draft = clone(next)
      this.savedAt = new Date().toISOString()
      this.hasSaved = true
      this.persist()
      this.applyTheme(next.appearance.theme)
      return true
    },

    discard() {
      this.draft = clone(this.saved)
      this.applyTheme(this.saved.appearance.theme)
    },

    /* Theme: applies immediately across the app and persists across pages. */
    setTheme(theme) {
      this.draft.appearance.theme = theme
      this.saved.appearance.theme = theme
      this.applyTheme(theme)
      this.persist()
    },

    applyTheme(theme) {
      if (!import.meta.client) return
      const dark =
        theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
      const el = document.documentElement
      el.dataset.theme = dark ? 'dark' : 'light'
      el.dataset.themePref = theme
    },

    /* Photo: validated, cropped square and downscaled before storing. */
    async setAvatar(file) {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return 'Use a PNG, JPG or WebP image.'
      if (file.size > 3 * 1024 * 1024) return 'Image is larger than 3 MB.'
      try {
        const bmp = await createImageBitmap(file)
        const size = 256
        const side = Math.min(bmp.width, bmp.height)
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = size
        canvas.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size)
        this.draft.profile.avatar = canvas.toDataURL('image/jpeg', 0.85)
        return ''
      } catch {
        return 'Could not read that image.'
      }
    },

    removeAvatar() {
      this.draft.profile.avatar = null
    },

    /* ---- Security (applied immediately, not part of the draft) ---- */

    // TODO: replace the simulated delay with your API, e.g.
    // await $fetch('/api/account/password', { method: 'POST', body: { current, next } })
    async changePassword({ current, next, confirm }) {
      if (!current) return { ok: false, error: 'Enter your current password.' }
      if (!passwordOk(next)) return { ok: false, error: 'New password does not meet the requirements.' }
      if (next === current) return { ok: false, error: 'New password must be different from the current one.' }
      if (next !== confirm) return { ok: false, error: 'Passwords do not match.' }
      await wait(600)
      this.account.passwordChangedAt = new Date().toISOString()
      this.persist()
      return { ok: true }
    },

    // TODO: verify the code on your server before turning this on.
    async enableTwoFactor(code) {
      if (!/^\d{6}$/.test(code)) return { ok: false, error: 'Enter the 6-digit code.' }
      await wait(500)
      this.account.twoFactor = true
      this.persist()
      return { ok: true }
    },

    disableTwoFactor() {
      this.account.twoFactor = false
      this.persist()
    },

    signOutSession(id) {
      this.account.sessions = this.account.sessions.filter((s) => s.id !== id || s.current)
      this.persist()
    },

    signOutOthers() {
      this.account.sessions = this.account.sessions.filter((s) => s.current)
      this.persist()
    }
  }
})