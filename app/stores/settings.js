import { defineStore } from 'pinia'
import { fetchTables } from '~/utils/db'
import { formatDate, formatTime } from '~/utils/datetime'

const clone = (v) => JSON.parse(JSON.stringify(v))
const KEY = (id) => `submithub:settings:${id}`
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SAMPLE = '2026-10-13T14:18:00Z'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const passwordOk = (p) => p.length >= 8 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p)
let themeTransitionTimer

const DEFAULT_SEMESTERS = ['Fall 2026', 'Spring 2026']
const DEFAULT_OPTIONS = {
  themes: [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' }
  ],
  timezones: [
    { value: 'America/New_York', label: 'Eastern Time (New York)' },
    { value: 'America/Chicago', label: 'Central Time (Chicago)' },
    { value: 'America/Denver', label: 'Mountain Time (Denver)' },
    { value: 'America/Los_Angeles', label: 'Pacific Time (Los Angeles)' },
    { value: 'UTC', label: 'UTC' }
  ],
  dateFormats: [
    { value: 'mdy-short', name: 'Month day, year' },
    { value: 'dmy-short', name: 'Day month year' },
    { value: 'mdy', name: 'MM/DD/YYYY' },
    { value: 'iso', name: 'YYYY-MM-DD' }
  ],
  timeFormats: [
    { value: '12h', name: '12-hour' },
    { value: '24h', name: '24-hour' }
  ],
  notificationTypes: [
    { key: 'assignmentReminders', title: 'Assignment reminders', text: 'Get notified before an assignment is due.' },
    { key: 'gradePosted', title: 'Grades posted', text: 'Know when an instructor posts a grade.' },
    { key: 'instructorFeedback', title: 'Instructor feedback', text: 'Get updates when feedback is added to your work.' },
    { key: 'courseAnnouncements', title: 'Course announcements', text: 'Stay up to date with announcements from your courses.' }
  ],
  remindBefore: [
    { value: '1-hour', label: '1 hour before' },
    { value: '1-day', label: '1 day before' },
    { value: '3-days', label: '3 days before' }
  ],
  delivery: [
    { value: 'in-app', label: 'In-app only' },
    { value: 'email', label: 'Email only' },
    { value: 'both', label: 'In-app and email' }
  ]
}

const emptyPreferences = () => ({
  profile: { firstName: '', lastName: '', displayName: '', email: '', avatar: null },
  workspace: { semester: 'Fall 2026' },
  appearance: { theme: 'light', timezone: 'America/New_York', dateFormat: 'mdy-short', timeFormat: '12h' },
  notifications: {
    assignmentReminders: true,
    gradePosted: true,
    instructorFeedback: true,
    courseAnnouncements: true,
    remindBefore: '1-day',
    delivery: 'in-app'
  }
})

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    userId: 1,
    loaded: false,
    hasSaved: false,
    savedAt: null,

    saved: emptyPreferences(),
    draft: emptyPreferences(),
    account: { role: 'Student', passwordChangedAt: null, twoFactor: false, sessions: [] },
    semesters: DEFAULT_SEMESTERS,
    options: clone(DEFAULT_OPTIONS)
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
    setIdentity(user) {
      if (!user) return
      const nameParts = user.name.trim().split(/\s+/)
      const profile = {
        ...this.saved.profile,
        firstName: nameParts.shift() ?? '',
        lastName: nameParts.join(' '),
        displayName: user.name,
        email: user.email,
      }

      this.userId = user.id
      this.account.role = user.role === 'instructor' ? 'Instructor' : user.role === 'admin' ? 'Admin' : 'Student'
      this.saved.profile = profile
      this.draft.profile = clone(profile)
    },

    async load() {
      if (!import.meta.client || this.loaded) return
      const { settings, sessions } = await fetchTables(['settings', 'sessions'])
      const record =
        settings.find((item) => String(item.userId) === String(this.userId)) ??
        settings[0]

      const base = emptyPreferences()
      if (record) {
        for (const k of Object.keys(base)) {
          base[k] = { ...base[k], ...(record[k] ?? {}) }
        }
      }

      const userSessions = sessions.filter((s) =>
        record ? String(s.userId) === String(record.userId) : true
      )

      this.saved = clone(base)
      this.draft = clone(base)
      this.account = {
        role: record?.account?.role || 'Student',
        passwordChangedAt: record?.account?.passwordChangedAt ?? null,
        twoFactor: Boolean(record?.account?.twoFactorEnabled),
        sessions: clone(userSessions.length ? userSessions : sessions)
      }
      this.semesters = DEFAULT_SEMESTERS
      this.options = clone(DEFAULT_OPTIONS)

      try {
        const raw = localStorage.getItem(KEY(this.userId))
        if (raw) {
          const stored = JSON.parse(raw)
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
      this.applyTheme(this.saved.appearance.theme, false)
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
      this.applyTheme(next.appearance.theme, false)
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

    applyTheme(theme, animate = true) {
      if (!import.meta.client) return
      const el = document.documentElement
      clearTimeout(themeTransitionTimer)
      if (animate) {
        el.classList.add('theme-transition')
        themeTransitionTimer = setTimeout(() => {
          el.classList.remove('theme-transition')
          themeTransitionTimer = null
        }, 320)
      } else {
        el.classList.remove('theme-transition')
      }
      el.dataset.theme = theme === 'light' ? 'light' : 'dark'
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
      this.account.sessions = this.account.sessions.filter((s) => s.id !== id)
      this.persist()
    },

    signOutOtherSessions() {
      this.account.sessions = this.account.sessions.filter((s) => s.current)
      this.persist()
    },

    resetAll() {
      if (import.meta.client) localStorage.removeItem(KEY(this.userId))
      this.loaded = false
      this.hasSaved = false
      this.savedAt = null
      return this.load()
    }
  }
})
