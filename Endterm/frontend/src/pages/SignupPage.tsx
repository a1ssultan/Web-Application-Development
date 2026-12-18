import { useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { Button } from '../components/Button'
import { TextField } from '../components/Field'
import { FormError } from '../components/Modal'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import type { ApiError } from '../services/api'
import {
  hasErrors,
  required,
  safeNextPath,
  validateEmail,
  validatePassword,
  type FormErrors,
} from '../utils/validation'

export function SignupPage() {
  const { user, signup } = useAuth()
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const [form, setForm] = useState({ full_name: '', email: '', password: '', repeat: '' })
  const [errors, setErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const next = safeNextPath(searchParams.get('next'))
  if (user) return <Navigate to={next ?? '/'} replace />

  const field = (name: keyof typeof form) => ({
    value: form[name],
    error: errors[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [name]: event.target.value }),
  })

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = {
      full_name: required(form.full_name, 'Full name'),
      email: validateEmail(form.email),
      password: validatePassword(form.password),
      repeat: form.repeat === form.password ? undefined : 'Passwords do not match',
    }
    setErrors(found)
    setFormError('')
    if (hasErrors(found)) return
    setBusy(true)
    try {
      await signup({ full_name: form.full_name, email: form.email, password: form.password })
      toast.success('Your account is ready')
    } catch (reason) {
      const error = reason as ApiError
      setErrors(error.fieldErrors)
      setFormError(error.status === 422 ? 'Please correct the highlighted fields' : error.message)
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-sm px-4">
      <PageHeader title="Create an account" />
      <form onSubmit={submit} noValidate className="card grid gap-4 p-6">
        <TextField label="Full name" autoComplete="name" maxLength={100} {...field('full_name')} />
        <TextField label="Email" type="email" autoComplete="email" {...field('email')} />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters"
          {...field('password')}
        />
        <TextField label="Repeat password" type="password" autoComplete="new-password" {...field('repeat')} />
        {formError && <FormError message={formError} />}
        <Button type="submit" loading={busy}>
          Sign up
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to={next ? `/login?next=${encodeURIComponent(next)}` : '/login'} className="link">
          Log in
        </Link>
      </p>
    </div>
  )
}
