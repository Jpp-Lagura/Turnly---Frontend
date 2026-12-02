
import { apiFetch } from '~/utils/api'
import { nextAutoId } from '~/utils/db'
import { capitalizeRole, recordTransaction } from '~/utils/transactions'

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

    const emailLower = payload.email.trim().toLowerCase()
    const emailMatch = users.value.find((item) => item.email.toLowerCase() === emailLower)
    const account = users.value.find((item) =>
      item.email.toLowerCase() === emailLower &&
      item.password === payload.password
    )

    if (!account) {
      const now = Date.now()
      await recordTransaction({
        type: 'Failed sign-in',
        actor: emailMatch?.name || payload.email.trim() || 'Unknown visitor',
        actorRole: emailMatch?.role ? capitalizeRole(emailMatch.role) : 'Guest',
        actorEmail: emailLower,
        userId: emailMatch?.id ?? null,
        description: 'Failed sign-in attempt with invalid credentials',
        status: 'Failed',
        timeline: [
          {
            id: 'ev-1',
            time: new Date(now - 2000).toISOString(),
            title: 'Login attempted',
            detail: `Submitted ${emailLower || 'empty identifier'} for authentication`,
            actor: emailMatch?.name || 'Visitor',
            status: 'Pending',
          },
          {
            id: 'ev-2',
            time: new Date(now).toISOString(),
            title: 'Authentication rejected',
            detail: 'Username/email or password did not match any workspace account',
            actor: 'Auth Service',
            status: 'Failed',
          },
        ],
      })
      throw new Error('Invalid username/email or password.')
    }

    const validRoles = ['student', 'instructor', 'admin']
    if (!validRoles.includes(account.role)) {
      throw new Error('Your account does not have a valid role assigned.')
    }

    if (String(account.status || 'Active').toLowerCase() === 'inactive') {
      const now = Date.now()
      await recordTransaction({
        type: 'Failed sign-in',
        actor: account.name,
        actorRole: capitalizeRole(account.role),
        actorEmail: account.email,
        userId: account.id,
        description: 'Blocked sign-in attempt for inactive account',
        status: 'Warning',
        timeline: [
          {
            id: 'ev-1',
            time: new Date(now - 1500).toISOString(),
            title: 'Credentials verified',
            detail: `Matched ${account.email} (${account.role})`,
            actor: 'Auth Service',
            status: 'Success',
          },
          {
            id: 'ev-2',
            time: new Date(now).toISOString(),
            title: 'Sign-in blocked',
            detail: 'Account status is Inactive',
            actor: 'Auth Service',
            status: 'Warning',
          },
        ],
      })
      throw new Error('This account is inactive. Please contact an administrator.')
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

    const now = Date.now()
    await recordTransaction({
      type: 'Sign-in',
      actor: account.name,
      actorRole: capitalizeRole(account.role),
      actorEmail: account.email,
      userId: account.id,
      description: `Signed in to ${account.role} workspace`,
      status: 'Success',
      timeline: [
        {
          id: 'ev-1',
          time: new Date(now - 1500).toISOString(),
          title: 'Credentials verified',
          detail: `Authenticated ${account.email} with role ${account.role}`,
          actor: 'Auth Service',
          status: 'Success',
        },
        {
          id: 'ev-2',
          time: new Date(now).toISOString(),
          title: 'Session issued',
          detail: `Redirected ${account.name} to ${homeFor(account.role)}`,
          actor: 'Auth Service',
          status: 'Success',
        },
      ],
    })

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

    const nowMs = Date.now()
    const newUser = {
      id: nextAutoId(users.value),
      name: payload.name.trim(),
      studentId: payload.role === 'student'
        ? payload.studentId.trim()
        : '',
      department: payload.role === 'instructor'
        ? payload.department
        : '',
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
      role: payload.role,
      createdAt: new Date(nowMs).toISOString()
    }

    const createdUser = await apiFetch('users', {
      method: 'POST',
      body: newUser
    })
    users.value.push(createdUser)

    if (payload.role === 'student') {
      const serverStudents = await apiFetch('students').catch(() => [])
      const studentRowId = nextAutoId(serverStudents, 'stu-', 3)
      void apiFetch('students', {
        method: 'POST',
        body: { id: studentRowId, userId: createdUser.id, name: createdUser.name }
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

    const now = Date.now()
    await recordTransaction({
      type: 'Sign-in',
      actor: createdUser.name,
      actorRole: capitalizeRole(createdUser.role),
      actorEmail: createdUser.email,
      userId: createdUser.id,
      description: `Registered and signed in to ${createdUser.role} workspace`,
      status: 'Success',
      timeline: [
        {
          id: 'ev-1',
          time: new Date(now - 2000).toISOString(),
          title: 'Account created',
          detail: `Registered ${createdUser.email} as ${createdUser.role}`,
          actor: 'Auth Service',
          status: 'Success',
        },
        {
          id: 'ev-2',
          time: new Date(now).toISOString(),
          title: 'Session issued',
          detail: `Redirected ${createdUser.name} to ${homeFor(createdUser.role)}`,
          actor: 'Auth Service',
          status: 'Success',
        },
      ],
    })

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
