import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useAuth } from '../AuthContext.jsx';
import { Page, Toast } from '../components/ui.jsx';

export default function Auth() {
  const [mode, setMode] = useState('login'), [f, setF] = useState({ name: '', email: '', password: '' }), [err, setErr] = useState('');
  const { save } = useAuth(), nav = useNavigate(), loc = useLocation();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const go = async (e) => {
    e.preventDefault();
    try {
      const r = await api.post('/auth/' + (mode === 'login' ? 'login' : 'register'), f);
      save(r.data);
      nav(loc.state?.from || (r.data.user?.role === 'admin' ? '/admin' : '/'));
    }
    catch (x) { setErr(errMsg(x)); }
  };
  return (
    <Page>
      <form className="authcard" onSubmit={go}>
        <h1 className="title">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        {mode === 'register' && <input className="search" placeholder="Your name" value={f.name} onChange={set('name')} required />}
        <input className="search" type="email" placeholder="Email" value={f.email} onChange={set('email')} required />
        <input className="search" type="password" placeholder="Password (6+ characters)" value={f.password} onChange={set('password')} required minLength={6} />
        <button className="btn">{mode === 'login' ? 'Log in' : 'Sign up'}</button>
        <button type="button" className="ghost" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr(''); }}>
          {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Log in'}
        </button>
        <Toast msg={err} />
      </form>
    </Page>
  );
}
