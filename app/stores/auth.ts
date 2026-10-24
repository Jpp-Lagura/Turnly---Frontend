export interface AuthUser {
  id: number
  name: string
  email: string
  role: 'student' | 'instructor'
  studentId?: string
  department?: string
}

interface JsonUser {
  id: number | string
  name: string
  email: string
  password: string
  role: 'student' | 'instructor'
  studentId?: string
  department?: string
}

interface AuthResponse {
  token: string
  user: AuthUser
}

function publicUser(user: JsonUser): AuthUser {
  const { name, email, role, studentId, department } = user
  return { id: Number(user.id), name, email, role, studentId, department }
}

export const useAuthStore = defineStore('auth', () => {
  const nuxtApp = useNuxtApp()
  const base = useRuntimeConfig().public.apiBase

  const token = ref<string | null>(useCookie<string | null>('auth_token').value ?? null)
  const user = ref<AuthUser | null>(null)
  const loggedIn = computed(() => !!token.value)

  const homeFor = (r: AuthUser['role']) => `/${r}/dashboard`

  // remember = 7-day cookie, otherwise a session cookie
  function saveToken(value: string | null, remember = false) {
    token.value = value
    nuxtApp.runWithContext(() => {
      const cookie = useCookie<string | null>('auth_token', {
        sameSite: 'lax',
        maxAge: remember ? 60 * 60 * 24 * 7 : undefined,
      })
      cookie.value = value
    })
  }

  async function login(payload: { role: string; email: string; password: string; remember?: boolean }) {
    const users = await $fetch<JsonUser[]>(`${base}/users`, {
      params: { email: payload.email, password: payload.password, role: payload.role },
    })
    const matched = users[0]
    if (!matched) throw new Error('Invalid email or password')

    const res: AuthResponse = { token: `user-${matched.id}`, user: publicUser(matched) }
    saveToken(res.token, payload.remember)
    user.value = res.user
    return res.user
  }

  async function signup(payload: Record<string, unknown>) {
    const account = payload as Partial<JsonUser>
    const users = await $fetch<JsonUser[]>(`${base}/users`, { params: { email: account.email } })
    if (users.length) throw new Error('Email already registered')

    const newUser = await $fetch<JsonUser>(`${base}/users`, {
      method: 'POST',
      body: account,
    })
    const res: AuthResponse = { token: `user-${newUser.id}`, user: publicUser(newUser) }
    saveToken(res.token, true)
    user.value = res.user
    return res.user
  }

  async function fetchMe() {
    if (!token.value) return
    const id = Number(token.value.replace('user-', ''))
    if (!Number.isFinite(id)) {
      saveToken(null)
      user.value = null
      return
    }
    try {
      const matched = await $fetch<JsonUser>(`${base}/users/${id}`)
      user.value = publicUser(matched)
    } catch {
      saveToken(null)
      user.value = null
    }
  }

  function logout() {
    saveToken(null)
    user.value = null
    if (typeof window !== 'undefined') window.localStorage.removeItem('student-dashboard-cache')
  }

  return { token, user, loggedIn, homeFor, login, signup, fetchMe, logout }
})