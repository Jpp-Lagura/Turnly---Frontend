<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Plus } from 'lucide-vue-next'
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
      const createdAt = new Date(id).toISOString()
      const created = await apiFetch('users', {
        method: 'POST',
        body: { id, ...payload, createdAt, password: `${roleLower}123` },
      }).catch(() => ({ id, ...payload, createdAt }))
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

    <AdminUsersStatsGrid
      :total="totalCount"
      :active="activeCount"
      :inactive="inactiveCount"
    />

    <AdminUsersTableCard
      v-model:search="search"
      v-model:role-filter="roleFilter"
      v-model:status-filter="statusFilter"
      v-model:page="page"
      :users="pagedUsers"
      :total-filtered="filteredUsers.length"
      :page-count="pageCount"
      :showing-start="showingStart"
      :showing-end="showingEnd"
      :open-menu-id="openMenuId"
      :detail-label="detailLabel"
      @edit="openEditModal"
      @confirm-delete="confirmDelete"
      @toggle-status="toggleStatus"
      @toggle-menu="openMenuId = openMenuId === $event ? null : $event"
    />

    <AdminUsersModals
      :modal-mode="modalMode"
      :form="form"
      :saving="saving"
      :delete-target="deleteTarget"
      @close-modal="closeModal"
      @save-user="saveUser"
      @cancel-delete="deleteTarget = null"
      @confirm-remove="removeUser"
    />

    <div v-if="toast" class="um-toast" role="status">{{ toast }}</div>
  </div>
</template>

<style src="~/assets/css/admin-users.css"></style>
