import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('~/utils/api', () => ({ apiFetch: vi.fn() }))
vi.mock('~/utils/transactions', () => ({
  capitalizeRole: (r) => {
    const val = String(r || '').trim().toLowerCase()
    return val ? val.charAt(0).toUpperCase() + val.slice(1) : ''
  },
  recordTransaction: vi.fn().mockResolvedValue(null),
}))
vi.mock('~/utils/activity-logs', () => ({
  createCorrelationId: () => 'TXN-TEST1234',
  logActivity: vi.fn().mockResolvedValue(null),
}))
vi.mock('~/utils/audit-logs', () => ({
  logAudit: vi.fn().mockResolvedValue(null),
}))

import { apiFetch } from '~/utils/api'
import { logAudit } from '~/utils/audit-logs'
import { useAuthStore } from '~/stores/auth'

const mockUsers = [
  { id: '1', name: 'Site Admin', email: 'admin', password: 'admin-password', role: 'admin', status: 'Inactive' },
  { id: '2', name: 'Mia Santos', email: 'mia@school.test', password: 'Password123', role: 'student', studentId: '261-01234', status: 'Active' },
  { id: '3', name: 'Broken User', email: 'broken@school.test', password: 'Password123', role: 'guest', status: 'Active' },
]

describe('useAuthStore', () => {
  beforeEach(() => {
    apiFetch.mockReset()
  })

  describe('initialize and session persistence', () => {
    it('hydrates user from localStorage or sessionStorage and clears corrupted JSON', () => {
      localStorage.setItem('turnly_user', '{corrupt-json')
      const auth = useAuthStore()
      auth.initialize()
      expect(auth.user).toBeNull()
      expect(auth.isAuthenticated).toBe(false)
      expect(localStorage.getItem('turnly_user')).toBeNull()

      sessionStorage.setItem('turnly_user', JSON.stringify({ id: '2', name: 'Mia', role: 'student' }))
      auth.initialize()
      expect(auth.isAuthenticated).toBe(true)
      expect(auth.user?.name).toBe('Mia')
    })
  })

  describe('login', () => {
    it('authenticates case-insensitive email, strips password, updates storage according to remember flag, and PATCHes status Active', async () => {
      apiFetch.mockImplementation(async (path) => (path === 'users' ? mockUsers : {}))
      const auth = useAuthStore()

      const safeUser = await auth.login({
        email: '  MIA@school.test ',
        password: 'Password123',
        remember: false,
      })

      expect(safeUser).not.toHaveProperty('password')
      expect(safeUser).toMatchObject({ id: '2', name: 'Mia Santos', role: 'student', status: 'Active' })
      expect(auth.isAuthenticated).toBe(true)
      expect(sessionStorage.getItem('turnly_user')).toBeTruthy()
      expect(localStorage.getItem('turnly_user')).toBeNull()
      expect(apiFetch).toHaveBeenCalledWith('users/2', { method: 'PATCH', body: { status: 'Active' } })

      // With remember: true, persists to localStorage
      await auth.login({ email: 'admin', password: 'admin-password', remember: true })
      expect(JSON.parse(localStorage.getItem('turnly_user')).role).toBe('admin')
    })

    it('rejects wrong password or unknown identifier and records a LOGIN_FAILED audit event', async () => {
      apiFetch.mockResolvedValue(mockUsers)
      const auth = useAuthStore()

      await expect(auth.login({ email: 'mia@school.test', password: 'wrong' }))
        .rejects.toThrow('Invalid username/email or password.')

      expect(auth.isAuthenticated).toBe(false)
      expect(logAudit).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'LOGIN_FAILED',
          status: 'FAILURE',
        })
      )
    })

    it('rejects accounts without a valid workspace role and malformed API payloads', async () => {
      const auth = useAuthStore()

      apiFetch.mockResolvedValueOnce(mockUsers)
      await expect(auth.login({ email: 'broken@school.test', password: 'Password123' }))
        .rejects.toThrow('does not have a valid role assigned')

      apiFetch.mockResolvedValueOnce({ notAnArray: true })
      await expect(auth.login({ email: 'mia@school.test', password: 'Password123' }))
        .rejects.toThrow(TypeError)
    })
  })

  describe('signup, logout, updateSessionUser, and homeFor', () => {
    it('registers a new student, prevents duplicate emails, links a students record, and logs USER_CREATED', async () => {
      const serverUsers = [...mockUsers]
      apiFetch.mockImplementation(async (path, opts = {}) => {
        if (path === 'users' && !opts.method) return serverUsers
        if (path === 'users' && opts.method === 'POST') return opts.body
        if (path === 'students' && !opts.method) return [{ id: 'stu-001', userId: '2' }]
        if (path === 'students' && opts.method === 'POST') return opts.body
        return {}
      })

      const auth = useAuthStore()

      await expect(
        auth.signup({
          role: 'student',
          name: 'Duplicate Mia',
          studentId: '261-99999',
          email: 'MIA@school.test',
          password: 'Password123',
        })
      ).rejects.toThrow('This email is already registered.')

      const created = await auth.signup({
        role: 'student',
        name: '  Leo Cruz ',
        studentId: ' 261-54321 ',
        department: 'Should be ignored for student',
        email: ' LEO@school.test ',
        password: 'Password123',
      })

      expect(created).not.toHaveProperty('password')
      expect(created).toMatchObject({
        id: '4',
        name: 'Leo Cruz',
        studentId: '261-54321',
        department: '',
        email: 'leo@school.test',
        role: 'student',
        status: 'Active',
      })
      expect(apiFetch).toHaveBeenCalledWith(
        'students',
        expect.objectContaining({
          method: 'POST',
          body: { id: 'stu-002', userId: '4', name: 'Leo Cruz' },
        })
      )
      expect(logAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'USER_CREATED' }))
    })

    it('updates session user in active storage, signs out cleanly, and maps role home routes', async () => {
      apiFetch.mockResolvedValue({})
      const auth = useAuthStore()
      auth.user = { id: '2', name: 'Mia Santos', email: 'mia@school.test', role: 'student' }
      localStorage.setItem('turnly_user', JSON.stringify(auth.user))

      auth.updateSessionUser({ name: 'Mia S. Cruz' })
      expect(auth.user.name).toBe('Mia S. Cruz')
      expect(JSON.parse(localStorage.getItem('turnly_user')).name).toBe('Mia S. Cruz')

      await auth.logout()
      expect(auth.user).toBeNull()
      expect(localStorage.getItem('turnly_user')).toBeNull()
      expect(apiFetch).toHaveBeenCalledWith('users/2', { method: 'PATCH', body: { status: 'Inactive' } })

      expect(auth.homeFor('student')).toBe('/student/dashboard')
      expect(auth.homeFor('admin')).toBe('/admin/dashboard')
      expect(auth.homeFor('instructor')).toBe('/instructor/dashboard')
    })
  })
})
