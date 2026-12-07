import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';

export default function Login() {
  const { token, login, register, message } = useAuth();
  const location = useLocation();
  const [registering, setRegistering] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (token) return <Navigate to={location.state?.from ?? '/'} replace />;

  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      if (registering) await register(fields);
      await login(fields);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>{registering ? 'Create an account' : 'Log in'}</h1>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} required /></label>
          <button type="submit">{registering ? 'Register' : 'Log in'}</button>
        </fieldset>
      </form>
      <button type="button" disabled={busy} onClick={() => {
        setRegistering((previous) => !previous);
        setError('');
      }}>{registering ? 'Back to log in' : 'Create an account'}</button>
    </main>
  );
}
