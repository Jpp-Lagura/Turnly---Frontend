// shared/utils/authSchemas.ts
import { z } from 'zod'

export const roleSchema = z.enum(['student', 'instructor'])
export type Role = z.infer<typeof roleSchema>

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address.'))

const password = z.string().min(8, 'Use at least 8 characters.')
const name = z.string().trim().min(2, 'Enter your full name.')
const terms = z.boolean().refine((v) => v === true, 'Accept the terms to continue.')

export const loginSchema = z.object({
  role: roleSchema,
  email,
  password: z.string().min(1, 'Enter your password.'), // no strength rules on login
  remember: z.boolean().optional(),
})

export const signupSchema = z.discriminatedUnion('role', [
  z.object({
    role: z.literal('student'),
    name,
    email,
    password,
    terms,
    studentId: z.string().trim().min(1, 'Enter your student ID.'),
  }),
  z.object({
    role: z.literal('instructor'),
    name,
    email,
    password,
    terms,
    department: z.string().min(1, 'Select your department.'),
  }),
])