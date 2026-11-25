import { z } from 'zod'

export const DEPARTMENTS = [
  'Computer Science',
  'Information Technology',
  'Engineering',
  'Business',
  'Education',
  'Sciences',
  'Arts and Humanities'
]

export const loginSchema = z.object({
  role: z.enum(['student', 'instructor']),
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
  remember: z.boolean().optional()
})

export const signupSchema = z
  .object({
    role: z.enum(['student', 'instructor']),
    name: z.string().min(2, 'Full name must be at least 2 characters.'),
    studentId: z.string().optional(),
    department: z.string().optional(),
    email: z.string().email('Please enter a valid email address.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    terms: z.boolean().refine((value) => value === true, {
      message: 'You must accept the Terms of Service.'
    })
  })
  .superRefine((data, ctx) => {
    if (data.role === 'student' && !data.studentId?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['studentId'],
        message: 'Student ID is required.'
      })
    }

    if (data.role === 'instructor' && !data.department?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['department'],
        message: 'Please select your department.'
      })
    }
  })
