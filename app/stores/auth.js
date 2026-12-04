
import { apiFetch } from '~/utils/api'
import { ensureInstructorFacultyRecord, nextAutoId } from '~/utils/db'
import { capitalizeRole, recordTransaction } from '~/utils/transactions'
import { createCorrelationId, logActivity } from '~/utils/activity-logs'
import { logAudit } from '~/utils/audit-logs'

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
      void logAudit({
        actor_id: emailMatch?.id ?? null,
        actor_username: emailMatch?.name || emailLower || 'Unknown visitor',
        actor_role: emailMatch?.role || 'Unauthenticated',
        event_category: 'AUTHENTICATION',
        action: 'LOGIN_FAILED',
        target_type: 'AUTH_SESSION',
        target_id: emailLower || 'unknown',
        old_values: null,
        new_values: { identifier: emailLower || 'empty', reason: 'Invalid email or password' },
        status: 'FAILURE',
      })
      throw new Error('Invalid username/email or password.')
    }

    const validRoles = ['student', 'instructor', 'admin']
    if (!validRoles.includes(account.role)) {
      throw new Error('Your account does not have a valid role assigned.')
    }

    await apiFetch(`users/${account.id}`, {
      method: 'PATCH',
      body: { status: 'Active' },
    }).catch(() => {})

    const { password, ...safeUser } = { ...account, status: 'Active' }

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

    void logActivity({
      user: safeUser,
      activity_type: 'AUTH',
      module: 'Authentication',
      action: 'LOGIN',
      description: `Signed in to ${capitalizeRole(account.role)} workspace`,
      reference_id: homeFor(account.role),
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
      status: 'Active',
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
    } else if (payload.role === 'instructor') {
      void ensureInstructorFacultyRecord(createdUser).catch(() => {})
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

    const signupCorr = createCorrelationId()
    void logActivity({
      user: safeUser,
      activity_type: 'USER_ACTION',
      module: 'Authentication',
      action: 'CREATE',
      description: `Registered and signed in as ${capitalizeRole(createdUser.role)}`,
      reference_id: String(createdUser.id),
    })
    void logAudit({
      actor: safeUser,
      event_category: 'USER_MANAGEMENT',
      action: 'USER_CREATED',
      target_type: 'USER',
      target_id: String(createdUser.id),
      old_values: null,
      new_values: {
        name: createdUser.name,
        email: createdUser.email,
        role: createdUser.role,
        status: createdUser.status,
      },
      status: 'SUCCESS',
      correlation_id: signupCorr,
    })

    return safeUser
  }

  async function logout() {
    const current = user.value
    user.value = null

    if (import.meta.client) {
      localStorage.removeItem('turnly_user')
      sessionStorage.removeItem('turnly_user')
    }

    if (current?.id != null) {
      await apiFetch(`users/${current.id}`, {
        method: 'PATCH',
        body: { status: 'Inactive' },
      }).catch(() => {})

      await recordTransaction({
        type: 'Sign-out',
        actor: current.name || 'User',
        actorRole: capitalizeRole(current.role),
        actorEmail: current.email || '',
        userId: current.id,
        description: `Signed out of ${current.role || 'workspace'} session`,
        status: 'Success',
      }).catch(() => {})

      void logActivity({
        user: current,
        activity_type: 'AUTH',
        module: 'Authentication',
        action: 'LOGOUT',
        description: `Signed out of ${capitalizeRole(current.role)} session`,
        reference_id: '/auth',
      })
    }
  }

  function updateSessionUser(patch) {
    if (!user.value) return
    const updated = { ...user.value, ...patch }
    user.value = updated
    if (import.meta.client) {
      if (localStorage.getItem('turnly_user') != null) {
        localStorage.setItem('turnly_user', JSON.stringify(updated))
      } else if (sessionStorage.getItem('turnly_user') != null) {
        sessionStorage.setItem('turnly_user', JSON.stringify(updated))
      }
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
    updateSessionUser,
    homeFor
  }
})
