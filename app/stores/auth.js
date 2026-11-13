
import initialUsers from '~/data/users.json'

export const useAuthStore = defineStore('auth', () => {
  const user = ref(null)
  const users = ref([...initialUsers])

  const isAuthenticated = computed(() => !!user.value)

  function initialize() {
    if (!import.meta.client) return

    try {
      const savedUsers = localStorage.getItem('turnly_users')
      const savedUser =
        localStorage.getItem('turnly_user') ||
        sessionStorage.getItem('turnly_user')

      users.value = savedUsers
        ? JSON.parse(savedUsers)
        : [...initialUsers]

      user.value = savedUser
        ? JSON.parse(savedUser)
        : null
    } catch {
      localStorage.removeItem('turnly_users')
      localStorage.removeItem('turnly_user')

      users.value = [...initialUsers]
      user.value = null
    }
  }

  function saveUsers() {
    if (!import.meta.client) return

    localStorage.setItem(
      'turnly_users',
      JSON.stringify(users.value)
    )
  }

  async function login(payload) {
    initialize()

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

    users.value.push(newUser)

    saveUsers()

    const { password, ...safeUser } = newUser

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
    return role === 'student'
      ? '/student/dashboard'
      : '/instructor/dashboard'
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
