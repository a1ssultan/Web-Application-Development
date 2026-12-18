import { useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { Button } from '../components/Button'
import { TextField } from '../components/Field'
import { FormError } from '../components/Modal'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import type { ApiError } from '../services/api'
import { hasErrors, required, safeNextPath, validateEmail, type FormErrors } from '../utils/validation'

export function LoginPage() {
  const { user, login } = useAuth()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const next = safeNextPath(searchParams.get('next'))
  // Also runs right after a successful login
  if (user) return <Navigate to={next ?? (user.role === 'ADMIN' ? '/admin' : '/')} replace />

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = { email: validateEmail(email), password: required(password, 'Password') }
    setErrors(found)
    setFormError('')
    if (hasErrors(found)) return
    setBusy(true)
    try {
      await login({ email, password })
    } catch (error) {
      setFormError((error as ApiError).message)
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-sm px-4">
      <PageHeader title="Log in">{next && 'Log in to continue. You will return to the page you came from.'}</PageHeader>
      <form onSubmit={submit} noValidate className="card grid gap-4 p-6">
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          error={errors.email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          error={errors.password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {formError && <FormError message={formError} />}
        <Button type="submit" loading={busy}>
          Log in
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        No account yet?{' '}
        <Link to={next ? `/signup?next=${encodeURIComponent(next)}` : '/signup'} className="link">
          Sign up
        </Link>
      </p>
    </div>
  )
}
