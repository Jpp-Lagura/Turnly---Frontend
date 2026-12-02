<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ChevronDown, MoreHorizontal, Plus, Search, X } from 'lucide-vue-next'
import { apiFetch } from '~/utils/api'
import { recordTransaction } from '~/utils/transactions'

definePageMeta({
  middleware: 'auth',
  role: 'admin',
})

const AVATAR_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6']

const search = ref('')
const roleFilter = ref('All')
const statusFilter = ref('All')
const openMenuId = ref(null)
const modalMode = ref(null) // null | 'add' | 'edit'
const editingId = ref(null)
const deleteTarget = ref(null)
const saving = ref(false)
const page = ref(1)
const pageSize = 8
const toast = ref('')
let toastTimer = null

const users = ref([])

function initials(name) {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || '?'
}

function titleRole(role) {
  const r = String(role || 'student').toLowerCase()
  if (r === 'instructor') return 'Instructor'
  if (r === 'admin') return 'Admin'
  return 'Student'
}

function mapApiUser(u, idx = 0) {
  return {
    id: u.id,
    name: u.name || 'User',
    email: u.email || '',
    role: titleRole(u.role),
    status: u.status || 'Active',
    studentId: u.studentId || '',
    department: u.department || '',
    avatar: initials(u.name),
    color: AVATAR_COLORS[idx % AVATAR_COLORS.length],
  }
}

async function loadUsers() {
  try {
    const list = await apiFetch('users')
    if (Array.isArray(list)) {
      users.value = list.map(mapApiUser)
    }
  } catch {
    showToast('Unable to load users from server')
  }
}

await loadUsers()

const form = ref({
  name: '',
  email: '',
  role: 'Student',
  status: 'Active',
  studentId: '',
  department: '',
})

const totalCount = computed(() => users.value.length)
const activeCount = computed(() => users.value.filter((u) => u.status === 'Active').length)
const inactiveCount = computed(() => users.value.filter((u) => u.status === 'Inactive').length)

const filteredUsers = computed(() => {
  const query = search.value.trim().toLowerCase()
  return users.value.filter((user) => {
    const matchesSearch =
      !query ||
      user.name.toLowerCase().includes(query) ||
      user.email.toLowerCase().includes(query) ||
      user.studentId.toLowerCase().includes(query) ||
      user.department.toLowerCase().includes(query)
    const matchesRole = roleFilter.value === 'All' || user.role === roleFilter.value
    const matchesStatus = statusFilter.value === 'All' || user.status === statusFilter.value
    return matchesSearch && matchesRole && matchesStatus
  })
})

const pageCount = computed(() => Math.max(1, Math.ceil(filteredUsers.value.length / pageSize)))
const pagedUsers = computed(() => {
  const p = Math.min(page.value, pageCount.value)
  return filteredUsers.value.slice((p - 1) * pageSize, p * pageSize)
})
const showingStart = computed(() => (filteredUsers.value.length ? (page.value - 1) * pageSize + 1 : 0))
const showingEnd = computed(() => Math.min(page.value * pageSize, filteredUsers.value.length))

watch([search, roleFilter, statusFilter], () => {
  page.value = 1
})

function showToast(message) {
  toast.value = message
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.value = '' }, 2400)
}

function openAddModal() {
  openMenuId.value = null
  editingId.value = null
  form.value = { name: '', email: '', role: 'Student', status: 'Active', studentId: '', department: '' }
  modalMode.value = 'add'
}

function openEditModal(user) {
  openMenuId.value = null
  editingId.value = user.id
  form.value = {
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    studentId: user.studentId || '',
    department: user.department || '',
  }
  modalMode.value = 'edit'
}

function closeModal() {
  modalMode.value = null
  editingId.value = null
}

async function saveUser() {
  const name = form.value.name.trim()
  const email = form.value.email.trim()
  if (!name || !email) return

  const roleLower = form.value.role.toLowerCase()
  const payload = {
    name,
    email,
    role: roleLower,
    status: form.value.status,
    studentId: roleLower === 'student' ? form.value.studentId.trim() || null : null,
    department: roleLower === 'instructor' ? form.value.department.trim() || null : null,
  }

  saving.value = true
  try {
    if (modalMode.value === 'add') {
      const id = Date.now()
      const created = await apiFetch('users', {
        method: 'POST',
        body: { id, ...payload, password: `${roleLower}123` },
      }).catch(() => ({ id, ...payload }))
      users.value.unshift(mapApiUser(created, users.value.length))
      const auth = useAuthStore()
      void recordTransaction({
        type: 'User management',
        actor: auth.user?.name || 'Admin',
        actorRole: 'Admin',
        actorEmail: auth.user?.email || '',
        userId: auth.user?.id ?? null,
        description: `Created ${form.value.role.toLowerCase()} account for ${name}`,
        status: 'Success',
      })
      showToast(`${name} added`)
    } else if (modalMode.value === 'edit' && editingId.value != null) {
      const updated = await apiFetch(`users/${editingId.value}`, {
        method: 'PATCH',
        body: payload,
      }).catch(() => payload)
      const idx = users.value.findIndex((u) => String(u.id) === String(editingId.value))
      if (idx !== -1) {
        users.value[idx] = mapApiUser({ ...users.value[idx], ...updated, id: editingId.value }, idx)
      }
      const auth = useAuthStore()
      void recordTransaction({
        type: 'User management',
        actor: auth.user?.name || 'Admin',
        actorRole: 'Admin',
        actorEmail: auth.user?.email || '',
        userId: auth.user?.id ?? null,
        description: `Updated user account details for ${name}`,
        status: 'Success',
      })
      showToast(`Updated ${name}`)
    }
    closeModal()
  } finally {
    saving.value = false
  }
}

async function toggleStatus(user) {
  const nextStatus = user.status === 'Active' ? 'Inactive' : 'Active'
  openMenuId.value = null
  user.status = nextStatus
  await apiFetch(`users/${user.id}`, {
    method: 'PATCH',
    body: { status: nextStatus },
  }).catch(() => {})
  const auth = useAuthStore()
  void recordTransaction({
    type: 'User management',
    actor: auth.user?.name || 'Admin',
    actorRole: 'Admin',
    actorEmail: auth.user?.email || '',
    userId: auth.user?.id ?? null,
    description: `Marked ${user.name} as ${nextStatus}`,
    status: 'Success',
  })
  showToast(`${user.name} is now ${nextStatus.toLowerCase()}`)
}

function confirmDelete(user) {
  openMenuId.value = null
  deleteTarget.value = user
}

async function removeUser(user) {
  if (!user) return
  openMenuId.value = null
  deleteTarget.value = null
  users.value = users.value.filter((item) => String(item.id) !== String(user.id))
  await apiFetch(`users/${user.id}`, { method: 'DELETE' }).catch(() => {})
  const auth = useAuthStore()
  void recordTransaction({
    type: 'User management',
    actor: auth.user?.name || 'Admin',
    actorRole: 'Admin',
    actorEmail: auth.user?.email || '',
    userId: auth.user?.id ?? null,
    description: `Deleted user account ${user.name}`,
    status: 'Warning',
  })
  showToast(`Deleted ${user.name}`)
}

function detailLabel(user) {
  if (user.role === 'Student') return user.studentId ? `ID · ${user.studentId}` : 'Student account'
  if (user.role === 'Instructor') return user.department || 'Faculty'
  return 'Platform Admin'
}

function onDocClick(e) {
  if (!e.target?.closest?.('.um-actions')) openMenuId.value = null
}

useEscapeKey(() => {
  closeModal()
  deleteTarget.value = null
  openMenuId.value = null
})

onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))
</script>

<template>
  <div class="user-management">
    <header class="um-heading">
      <div>
        <h1>Users Management</h1>
        <p>Manage the students, instructors, and administrators using Turnly.</p>
      </div>
      <button class="um-add-button" type="button" @click="openAddModal">
        <Plus :size="15" />
        Add User
      </button>
    </header>

    <section class="um-stats" aria-label="User statistics">
      <article class="um-stat">
        <div>
          <span>Total users</span>
          <span class="um-stat-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </span>
        </div>
        <strong>{{ totalCount }}</strong>
      </article>
      <article class="um-stat">
        <div>
          <span>Active users</span>
          <span class="um-stat-icon tone-green">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></svg>
          </span>
        </div>
        <strong>{{ activeCount }}</strong>
      </article>
      <article class="um-stat">
        <div>
          <span>Inactive users</span>
          <span class="um-stat-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>
          </span>
        </div>
        <strong>{{ inactiveCount }}</strong>
      </article>
    </section>

    <section class="um-directory">
      <div class="um-dir-head">
        <div>
          <h2>User directory</h2>
          <p>Manage all active and inactive accounts on your platform.</p>
        </div>
      </div>

      <div class="um-toolbar">
        <label class="um-search">
          <Search :size="15" />
          <input v-model="search" type="search" placeholder="Search users by name, email, or ID..." aria-label="Search users">
        </label>
        <div class="um-filters">
          <label class="um-select">
            <select v-model="roleFilter" aria-label="Filter by role">
              <option value="All">All roles</option>
              <option value="Student">Student</option>
              <option value="Instructor">Instructor</option>
              <option value="Admin">Admin</option>
            </select>
            <ChevronDown :size="14" />
          </label>
          <label class="um-select">
            <select v-model="statusFilter" aria-label="Filter by status">
              <option value="All">All statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
            <ChevronDown :size="14" />
          </label>
        </div>
      </div>

      <div class="um-table-wrap">
        <table class="um-table">
          <thead>
            <tr>
              <th>User</th>
              <th>ID / Department</th>
              <th>Role</th>
              <th>Status</th>
              <th style="text-align: right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in pagedUsers" :key="user.id">
              <td>
                <div class="um-user">
                  <span class="um-avatar" :style="{ backgroundColor: user.color }">{{ user.avatar }}</span>
                  <div>
                    <strong>{{ user.name }}</strong>
                    <small>{{ user.email }}</small>
                  </div>
                </div>
              </td>
              <td class="um-muted">{{ detailLabel(user) }}</td>
              <td><span class="um-role" :class="user.role.toLowerCase()">{{ user.role }}</span></td>
              <td><span class="um-status" :class="{ inactive: user.status === 'Inactive' }"><i />{{ user.status }}</span></td>
              <td class="um-actions">
                <button type="button" class="um-edit-btn" @click="openEditModal(user)">Edit</button>
                <button type="button" class="um-delete-btn" @click="confirmDelete(user)">Delete</button>
                <button
                  type="button"
                  class="um-more-btn"
                  aria-label="More actions"
                  @click.stop="openMenuId = openMenuId === user.id ? null : user.id"
                >
                  <MoreHorizontal :size="16" />
                </button>
                <div v-if="openMenuId === user.id" class="um-action-menu">
                  <button type="button" @click="toggleStatus(user)">
                    Mark {{ user.status === 'Active' ? 'inactive' : 'active' }}
                  </button>
                  <button class="danger" type="button" @click="confirmDelete(user)">Delete user</button>
                </div>
              </td>
            </tr>
            <tr v-if="pagedUsers.length === 0">
              <td colspan="5" class="um-empty">No users match your filters.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer class="um-footer">
        <span>Showing {{ showingStart }} to {{ showingEnd }} of {{ filteredUsers.length }} users</span>
        <div class="um-pagination">
          <button type="button" :disabled="page <= 1" @click="page--">Previous</button>
          <button
            v-for="p in pageCount"
            :key="p"
            type="button"
            :class="{ current: p === page }"
            @click="page = p"
          >
            {{ p }}
          </button>
          <button type="button" :disabled="page >= pageCount" @click="page++">Next</button>
        </div>
      </footer>
    </section>

    <!-- Add / Edit User Modal -->
    <div v-if="modalMode" class="um-modal-backdrop" @click.self="closeModal">
      <section class="um-modal" role="dialog" aria-modal="true" aria-labelledby="user-modal-title">
        <header>
          <h2 id="user-modal-title">{{ modalMode === 'add' ? 'Add user' : 'Edit user' }}</h2>
          <button type="button" aria-label="Close" @click="closeModal"><X :size="16" /></button>
        </header>
        <label>
          Full name
          <input v-model="form.name" type="text" placeholder="Enter full name">
        </label>
        <label>
          Email
          <input v-model="form.email" type="email" placeholder="Enter email address">
        </label>
        <div class="um-modal-grid">
          <label>
            Role
            <select v-model="form.role">
              <option>Student</option>
              <option>Instructor</option>
              <option>Admin</option>
            </select>
          </label>
          <label>
            Status
            <select v-model="form.status">
              <option>Active</option>
              <option>Inactive</option>
            </select>
          </label>
        </div>
        <label v-if="form.role === 'Student'">
          Student ID
          <input v-model="form.studentId" type="text" placeholder="e.g. 261-01234">
        </label>
        <label v-else-if="form.role === 'Instructor'">
          Department
          <input v-model="form.department" type="text" placeholder="e.g. Information Technology">
        </label>
        <footer>
          <button type="button" @click="closeModal">Cancel</button>
          <button
            class="primary"
            type="button"
            :disabled="saving || !form.name.trim() || !form.email.trim()"
            @click="saveUser"
          >
            {{ saving ? 'Saving...' : modalMode === 'add' ? 'Add user' : 'Save changes' }}
          </button>
        </footer>
      </section>
    </div>

    <!-- Delete Confirmation Modal -->
    <div v-if="deleteTarget" class="um-modal-backdrop" @click.self="deleteTarget = null">
      <section class="um-modal um-modal-sm" role="dialog" aria-modal="true" aria-labelledby="delete-user-title">
        <header>
          <h2 id="delete-user-title">Delete user</h2>
          <button type="button" aria-label="Close" @click="deleteTarget = null"><X :size="16" /></button>
        </header>
        <p class="um-confirm-text">
          Are you sure you want to delete <strong>{{ deleteTarget.name }}</strong> ({{ deleteTarget.email }})? This action cannot be undone.
        </p>
        <footer>
          <button type="button" @click="deleteTarget = null">Cancel</button>
          <button class="danger" type="button" @click="removeUser(deleteTarget)">Delete</button>
        </footer>
      </section>
    </div>

    <div v-if="toast" class="um-toast" role="status">{{ toast }}</div>
  </div>
</template>

<style src="~/assets/css/admin-users.css"></style>
