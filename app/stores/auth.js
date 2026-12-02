
import { apiFetch } from '~/utils/api'

/**
 * @typedef {object} AuthUser
 * @property {string | number} id
 * @property {string} name
 * @property {string} email
 * @property {'student' | 'instructor' | 'admin'} role
 * @property {string} studentId
 * @property {string} department
 */

export const useAuthStore = defineStore('auth', () => {
  /** @type {import('vue').Ref<AuthUser | null>} */
  const user = ref(null)
  const users = ref([])

  const isAuthenticated = computed(() => !!user.value)

  function initialize() {
    if (!import.meta.client) return

    try {
      const savedUser =
        localStorage.getItem('turnly_user') ||
        sessionStorage.getItem('turnly_user')

      user.value = savedUser
        ? JSON.parse(savedUser)
        : null
    } catch {
      localStorage.removeItem('turnly_user')
      sessionStorage.removeItem('turnly_user')
      user.value = null
    }
  }

  async function login(payload) {
    initialize()
    const records = await apiFetch('users')
    if (!Array.isArray(records)) {
      throw new TypeError('The users API response must be an array.')
    }
    users.value = records

    const account = users.value.find((item) =>
      item.email.toLowerCase() === payload.email.trim().toLowerCase() &&
      item.password === payload.password &&
      item.role === payload.role
    )

    if (!account) {
      throw new Error('Invalid email, password, or account role.')
    }

    const { password, ...safeUser } = account

    user.value = safeUser

    if (import.meta.client) {
      if (payload.remember) {
        localStorage.setItem(
          'turnly_user',
          JSON.stringify(safeUser)
        )
      } else {
        sessionStorage.setItem(
          'turnly_user',
          JSON.stringify(safeUser)
        )
        localStorage.removeItem('turnly_user')
      }
    }

    return safeUser
  }

  async function signup(payload) {
    initialize()
    const records = await apiFetch('users')
    if (!Array.isArray(records)) {
      throw new TypeError('The users API response must be an array.')
    }
    users.value = records

    const emailExists = users.value.some(
      (item) =>
        item.email.toLowerCase() === payload.email.trim().toLowerCase()
    )

    if (emailExists) {
      throw new Error('This email is already registered.')
    }

    const newUser = {
      id: Date.now(),
      name: payload.name.trim(),
      studentId: payload.role === 'student'
        ? payload.studentId.trim()
        : '',
      department: payload.role === 'instructor'
        ? payload.department
        : '',
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
      role: payload.role
    }

    const createdUser = await apiFetch('users', {
      method: 'POST',
      body: newUser
    })
    users.value.push(createdUser)

    if (payload.role === 'student') {
      void apiFetch('students', {
        method: 'POST',
        body: { id: `stu-${createdUser.id}`, userId: createdUser.id, name: createdUser.name }
      }).catch(() => {})
    }

    const { password, ...safeUser } = createdUser

    user.value = safeUser

    if (import.meta.client) {
      localStorage.setItem(
        'turnly_user',
        JSON.stringify(safeUser)
      )
    }

    return safeUser
  }

  function logout() {
    user.value = null

    if (import.meta.client) {
      localStorage.removeItem('turnly_user')
      sessionStorage.removeItem('turnly_user')
    }
  }

  function homeFor(role) {
    if (role === 'student') return '/student/dashboard'
    if (role === 'admin') return '/admin/dashboard'
    return '/instructor/dashboard'
  }

  return {
    user,
    users,
    isAuthenticated,
    initialize,
    login,
    signup,
    logout,
    homeFor
  }
})
