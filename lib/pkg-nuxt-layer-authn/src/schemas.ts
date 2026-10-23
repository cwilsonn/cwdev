import { z } from 'zod'
import type { PasswordPolicy } from './config'

/** The auth forms' zod schemas; the password length is configuration, so they are built, not constants. */
export function makeAuthSchemas(policy: Pick<PasswordPolicy, 'minLength' | 'maxLength'>) {
  const password = z.string().min(policy.minLength, `Minimum ${policy.minLength} characters`).max(policy.maxLength, `Maximum ${policy.maxLength} characters`)
  const confirmed = <T extends { newPassword: string, confirmPassword: string }>(d: T) => d.newPassword === d.confirmPassword
  const mismatch = { message: 'Passwords do not match', path: ['confirmPassword'] }
  return {
    login: z.object({ email: z.string().email('Enter a valid email'), password: z.string().min(1, 'Password is required') }),
    register: z.object({ name: z.string().min(1, 'Name is required'), email: z.string().email('Enter a valid email'), password }),
    forgotPassword: z.object({ email: z.string().email('Enter a valid email') }),
    resetPassword: z.object({ newPassword: password, confirmPassword: z.string().min(1, 'Required') }).refine(confirmed, mismatch),
    profile: z.object({ name: z.string().min(1, 'Name is required') }),
    changePassword: z.object({ currentPassword: z.string().min(1, 'Required'), newPassword: password, confirmPassword: z.string().min(1, 'Required') }).refine(confirmed, mismatch),
  }
}
export type AuthSchemas = ReturnType<typeof makeAuthSchemas>
