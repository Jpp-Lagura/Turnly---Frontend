<script setup>
import { X } from 'lucide-vue-next'

defineProps({
  modalMode: { type: String, default: null },
  form: { type: Object, required: true },
  saving: { type: Boolean, default: false },
  deleteTarget: { type: Object, default: null },
})

const emit = defineEmits(['closeModal', 'saveUser', 'cancelDelete', 'confirmRemove'])
</script>

<template>
  <div>
    <!-- Add / Edit User Modal -->
    <div v-if="modalMode" class="um-modal-backdrop" @click.self="emit('closeModal')">
      <section class="um-modal" role="dialog" aria-modal="true" aria-labelledby="user-modal-title">
        <header>
          <h2 id="user-modal-title">{{ modalMode === 'add' ? 'Add user' : 'Edit user' }}</h2>
          <button type="button" aria-label="Close" @click="emit('closeModal')"><X :size="16" /></button>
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
          <button type="button" @click="emit('closeModal')">Cancel</button>
          <button
            class="primary"
            type="button"
            :disabled="saving || !form.name.trim() || !form.email.trim()"
            @click="emit('saveUser')"
          >
            {{ saving ? 'Saving...' : modalMode === 'add' ? 'Add user' : 'Save changes' }}
          </button>
        </footer>
      </section>
    </div>

    <!-- Delete Confirmation Modal -->
    <div v-if="deleteTarget" class="um-modal-backdrop" @click.self="emit('cancelDelete')">
      <section class="um-modal um-modal-sm" role="dialog" aria-modal="true" aria-labelledby="delete-user-title">
        <header>
          <h2 id="delete-user-title">Delete user</h2>
          <button type="button" aria-label="Close" @click="emit('cancelDelete')"><X :size="16" /></button>
        </header>
        <p class="um-confirm-text">
          Are you sure you want to delete <strong>{{ deleteTarget.name }}</strong> ({{ deleteTarget.email }})? This action cannot be undone.
        </p>
        <footer>
          <button type="button" @click="emit('cancelDelete')">Cancel</button>
          <button class="danger" type="button" @click="emit('confirmRemove', deleteTarget)">Delete</button>
        </footer>
      </section>
    </div>
  </div>
</template>
