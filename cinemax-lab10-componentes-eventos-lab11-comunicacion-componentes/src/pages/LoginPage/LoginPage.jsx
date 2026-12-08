import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'
import { describeRequestError } from '../../services/apiClient'

function LoginPage() {
  const { isAuthenticated, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from =
    typeof location.state?.from === 'string' ? location.state.from : '/'
  const [form, setForm] = useState({ username: '', password: '' })
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (isAuthenticated) {
      navigate(from, { replace: true })
    }
  }, [isAuthenticated, from, navigate])

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setError(null)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await signIn(form)
      navigate(from, { replace: true })
    } catch (requestError) {
      const described = describeRequestError(requestError)
      setError(
        described.status === 401
          ? 'Invalid username or password.'
          : described.message,
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="container login-page">
      <div className="login-card">
        <p className="page-heading__eyebrow">Account</p>
        <h1>Sign in</h1>
        <p className="login-card__subtitle">
          Use the account created in the Django administration. The server
          issues short-lived JWT tokens that the API client renews
          automatically.
        </p>

        {error ? (
          <div className="login-card__error" role="alert">
            {error}
          </div>
        ) : null}

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="login-form__field">
            <label htmlFor="login-username">Username</label>
            <input
              id="login-username"
              name="username"
              type="text"
              autoComplete="username"
              value={form.username}
              onChange={handleChange}
              required
            />
          </div>

          <div className="login-form__field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={handleChange}
              required
            />
          </div>

          <button
            type="submit"
            className="button button--primary"
            disabled={submitting || !form.username || !form.password}
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="login-card__back">
          <Link to="/">← Back to the catalog</Link>
        </p>
      </div>
    </section>
  )
}

export default LoginPage
