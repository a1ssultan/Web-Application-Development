import { useState, type FormEvent } from 'react'
import { Button } from '../components/Button'
import { TextField } from '../components/Field'
import { FormError } from '../components/Modal'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import type { ApiError } from '../services/api'
import type { ProfileUpdate, User } from '../types'
import { formatDate } from '../utils/format'
import { hasErrors, required, validateEmail, validatePassword, type FormErrors } from '../utils/validation'

export function ProfilePage() {
  const { user, logout } = useAuth()
  const toast = useToast()
  if (!user) return null // ProtectedRoute has already checked this

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6">
      <PageHeader
        title="Profile"
        action={
          <Button
            variant="secondary"
            onClick={() => logout().catch((error: ApiError) => toast.error(error.message))}
          >
            Log out of this device
          </Button>
        }
      >
        {user.role === 'ADMIN' ? 'Administrator' : 'Customer'} since {formatDate(user.created_at)}
      </PageHeader>
      <div className="grid gap-6">
        <DetailsForm user={user} />
        <PasswordForm />
      </div>
    </div>
  )
}

/** Shared submit logic of the two profile forms. */
function useProfileForm() {
  const { updateProfile } = useAuth()
  const toast = useToast()
  const [errors, setErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(found: FormErrors, data: ProfileUpdate, message: string): Promise<boolean> {
    setErrors(found)
    setFormError('')
    if (hasErrors(found)) return false
    setBusy(true)
    try {
      await updateProfile(data)
      toast.success(message)
      return true
    } catch (error) {
      setFormError((error as ApiError).message)
      return false
    } finally {
      setBusy(false)
    }
  }
  return { errors, formError, busy, save }
}

function DetailsForm({ user }: { user: User }) {
  const { errors, formError, busy, save } = useProfileForm()
  const [fullName, setFullName] = useState(user.full_name)
  const [email, setEmail] = useState(user.email)
  const [password, setPassword] = useState('')
  const emailChanged = email.trim().toLowerCase() !== user.email

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = {
      full_name: required(fullName, 'Full name'),
      email: validateEmail(email),
      current_password: emailChanged ? required(password, 'Current password') : undefined,
    }
    const data: ProfileUpdate = { full_name: fullName }
    if (emailChanged) Object.assign(data, { email, current_password: password })
    if (await save(found, data, 'Profile updated')) setPassword('')
  }

  return (
    <form onSubmit={submit} noValidate className="card grid gap-4 p-6">
      <h2 className="text-lg">Account information</h2>
      <TextField
        label="Full name"
        autoComplete="name"
        maxLength={100}
        value={fullName}
        error={errors.full_name}
        onChange={(event) => setFullName(event.target.value)}
      />
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        value={email}
        error={errors.email}
        onChange={(event) => setEmail(event.target.value)}
      />
      {emailChanged && (
        <TextField
          label="Current password"
          type="password"
          autoComplete="current-password"
          hint="Needed to change the email address"
          value={password}
          error={errors.current_password}
          onChange={(event) => setPassword(event.target.value)}
        />
      )}
      {formError && <FormError message={formError} />}
      <div>
        <Button type="submit" loading={busy}>
          Save changes
        </Button>
      </div>
    </form>
  )
}

function PasswordForm() {
  const { errors, formError, busy, save } = useProfileForm()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = {
      current_password: required(current, 'Current password'),
      new_password: validatePassword(next),
    }
    const data = { current_password: current, new_password: next }
    if (await save(found, data, 'Password changed. Other devices are logged out')) {
      setCurrent('')
      setNext('')
    }
  }

  return (
    <form onSubmit={submit} noValidate className="card grid gap-4 p-6">
      <h2 className="text-lg">Change password</h2>
      <TextField
        label="Current password"
        type="password"
        autoComplete="current-password"
        value={current}
        error={errors.current_password}
        onChange={(event) => setCurrent(event.target.value)}
      />
      <TextField
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters. Other devices will be logged out"
        value={next}
        error={errors.new_password}
        onChange={(event) => setNext(event.target.value)}
      />
      {formError && <FormError message={formError} />}
      <div>
        <Button type="submit" loading={busy}>
          Change password
        </Button>
      </div>
    </form>
  )
}
