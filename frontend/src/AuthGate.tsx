import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';

export const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const nativeFetch = window.fetch.bind(window);

// The existing components use fetch directly. Intercept only our own API URL.
// This transitional adapter avoids rewriting every component for authenticated requests.
window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (!url.startsWith(`${API}/`) && url !== API) return nativeFetch(input, init);
  const token = sessionStorage.getItem('productivity_access_token');
  const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return nativeFetch(input, { ...init, headers });
};

type Props = { children: ReactNode };
export default function AuthGate({ children }: Props) {
  const [authorized, setAuthorized] = useState(false);
  const [setupMode, setSetupMode] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!sessionStorage.getItem('productivity_access_token')) return;
    void fetch(`${API}/auth/me`).then(r => {
      if (r.ok) setAuthorized(true);
      else sessionStorage.removeItem('productivity_access_token');
    }).catch(() => setError('Cannot connect to the backend.'));
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (setupMode) {
        const setup = await fetch(`${API}/auth/setup`, {
          method:'POST', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({username,password,setup_token:setupToken})
        });
        if (!setup.ok) throw Error((await setup.json()).detail || 'Setup failed');
      }
      const response = await fetch(`${API}/auth/login`, {
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({username,password})
      });
      if (!response.ok) throw Error((await response.json()).detail || 'Login failed');
      const data: {access_token:string} = await response.json();
      sessionStorage.setItem('productivity_access_token',data.access_token);
      setPassword('');setSetupToken('');setAuthorized(true);
    } catch (err) { setError(err instanceof Error ? err.message : 'Login failed'); }
    finally {setBusy(false);}
  }
  if (authorized) return <>
    <button className="auth-signout" onClick={() => { sessionStorage.removeItem('productivity_access_token'); setAuthorized(false); }}>
      ↪ Sign out
    </button>
    {children}
  </>;
  return <main className="auth-shell"><div className="auth-card"><div className="auth-brand"><span className="auth-brand-mark">✳</span>daymark.</div>
    <form className="" onSubmit={submit}>
      <h1 className="">{setupMode ? 'Create owner account' : 'Productivity Dashboard login'}</h1>
      {setupMode && <p className="text-sm text-slate-500">Only one owner account is supported. Copy the setup token from your backend .env file.</p>}
      <label className="block text-sm">Username<input required minLength={3} className="mt-1 w-full rounded border p-3" value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" /></label>
      <label className="block text-sm">Password<input required minLength={setupMode?12:1} type="password" className="mt-1 w-full rounded border p-3" value={password} onChange={e => setPassword(e.target.value)} autoComplete={setupMode?'new-password':'current-password'} /></label>
      {setupMode && <label className="block text-sm">One-time setup token<input required type="password" className="mt-1 w-full rounded border p-3" value={setupToken} onChange={e => setSetupToken(e.target.value)} /></label>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="auth-primary disabled:opacity-50">{busy?'Working…':setupMode?'Create account & sign in':'Sign in'}</button>
      <button type="button" className="auth-secondary" onClick={() => {setError('');setSetupMode(!setupMode);}}>{setupMode?'Already have an account? Sign in':'First time? Create the owner account'}</button>
    </form></div>
  </main>;
}
