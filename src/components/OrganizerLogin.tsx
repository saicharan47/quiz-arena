import { useState } from 'react';
import { auth } from '@/lib/firebase';
import { signInWithEmailAndPassword } from 'firebase/auth';

interface OrganizerLoginProps {
  onBack: () => void;
  onLogin: () => void;
}

export default function OrganizerLogin({ onBack, onLogin }: OrganizerLoginProps) {
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  async function login() {
    if (!email || !pass) { setErr('Please enter email and password'); return; }
    setLoading(true);
    setErr('');
    try {
      await signInWithEmailAndPassword(auth, email, pass);
      localStorage.setItem('organizerSession', JSON.stringify({ role: 'organizer', isLoggedIn: true }));
      onLogin();
    } catch (error: any) {
      setErr(error.message);
    }
    setLoading(false);
  }

  return (
    <div className="login-page fade-in">
      <div className="login-left">
        <button className="btn-text" onClick={onBack}>← Back</button>
        <div>
          <div className="login-title">Organizer<br /><em>access.</em></div>
          <div style={{ height: 24 }} />
          <p className="login-subtitle">Restricted to event coordinators only.</p>
        </div>
        <p className="form-hint">Sign in with your organizer credentials.</p>
      </div>
      <div className="login-right">
        <div style={{ maxWidth: 400, width: '100%' }}>
          <p className="t-label" style={{ marginBottom: 40 }}>Organizer access</p>
          <div className="form-field">
            <label className="form-label">Email</label>
            <input className="form-input" type="email" placeholder="Enter email" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && login()} />
          </div>
          <div className="form-field" style={{ marginTop: 16 }}>
            <label className="form-label">Password</label>
            <input className="form-input" type="password" placeholder="Enter password" value={pass} onChange={e => setPass(e.target.value)} onKeyDown={e => e.key === 'Enter' && login()} />
          </div>
          {err && <div className="form-error">{err}</div>}
          <button className="btn-primary" onClick={login} disabled={loading}>
            {loading ? 'Signing in...' : 'Access Dashboard →'}
          </button>
        </div>
      </div>
    </div>
  );
}
