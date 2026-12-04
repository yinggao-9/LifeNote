import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../api/client';
import { formatValidationErrors, messageForCode } from '../utils/errors';
import ErrorBanner from '../components/ErrorBanner';
import AuthShell from '../components/AuthShell';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Already signed in: skip the login form.
  if (user) return <Navigate to="/" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    // Read values from the form itself: browser autofill can fill the
    // fields without firing onChange, leaving React state stale.
    const form = e.currentTarget;
    const emailValue = form.elements.email.value.trim();
    const passwordValue = form.elements.password.value;
    try {
      await login(emailValue, passwordValue);
      navigate('/');
    } catch (err) {
      if (err instanceof ApiError && err.code === 400 && err.data) {
        setError(formatValidationErrors(err.data));
      } else if (err instanceof ApiError) {
        setError(messageForCode(err.code, err.message));
      } else {
        setError('Unable to sign in. Is the server running?');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your LifeNote account"
      footer={
        <p>
          No account yet?{' '}
          <Link to="/register" className="font-medium text-zinc-900 underline underline-offset-2">
            Create one
          </Link>
        </p>
      }
    >
      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <label className="block text-sm font-medium text-zinc-700">
          Email
          <input
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            maxLength={254}
            className="mt-1.5 w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm shadow-sm transition focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
          />
        </label>
        <label className="block text-sm font-medium text-zinc-700">
          Password
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            className="mt-1.5 w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm shadow-sm transition focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-black disabled:opacity-50"
        >
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </AuthShell>
  );
}
