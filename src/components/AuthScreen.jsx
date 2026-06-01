import React, { useState } from 'react';
import { Sparkles, Mail, Lock, User, LogIn, UserPlus } from 'lucide-react';

export default function AuthScreen({ onLoginSuccess }) {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);

    const url = isLogin ? '/api/auth/login' : '/api/auth/register';
    const payload = isLogin 
      ? { username, password }
      : { username, email, password };

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.ok && data.success) {
        onLoginSuccess(data.user);
      } else {
        setErrorMsg(data.error || 'Une erreur est survenue.');
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Erreur de connexion avec le serveur.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-container animate-fade-in" style={{ maxWidth: '420px', margin: '4rem auto 0 auto' }}>
      <div className="glass-card">
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div className="brand-logo" style={{ width: '50px', height: '50px', borderRadius: '14px', margin: '0 auto 1rem auto' }}>
            <Sparkles size={26} color="#fff" />
          </div>
          <h1 style={{ fontSize: '2rem', marginBottom: '0.25rem' }}>Eyes of Memorie</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            {isLogin ? 'Connectez-vous pour accéder à vos événements' : 'Créez un compte pour partager vos souvenirs'}
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="auth-username" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <User size={14} /> Nom d'utilisateur
            </label>
            <input 
              type="text" 
              id="auth-username"
              className="form-control"
              placeholder="Ex: thomas99"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required 
            />
          </div>

          {!isLogin && (
            <div className="form-group">
              <label htmlFor="auth-email" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Mail size={14} /> Adresse Email (optionnel)
              </label>
              <input 
                type="email" 
                id="auth-email"
                className="form-control"
                placeholder="Ex: thomas@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="auth-password" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Lock size={14} /> Mot de passe
            </label>
            <input 
              type="password" 
              id="auth-password"
              className="form-control"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required 
            />
          </div>

          {errorMsg && (
            <div style={{ color: 'var(--color-danger)', fontSize: '0.85rem', margin: '1rem 0', textAlign: 'center' }}>
              {errorMsg}
            </div>
          )}

          <button type="submit" className="btn w-full" disabled={isLoading} style={{ marginTop: '1rem' }}>
            {isLoading ? (
              <div className="loader-spinner"></div>
            ) : isLogin ? (
              <>
                <LogIn size={18} /> Se connecter
              </>
            ) : (
              <>
                <UserPlus size={18} /> Créer mon compte
              </>
            )}
          </button>
        </form>

        <div style={{ marginTop: '1.5rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          {isLogin ? (
            <span>
              Nouveau sur la plateforme ?{' '}
              <button 
                className="btn-link" 
                style={{ background: 'none', border: 'none', color: 'var(--color-primary)', cursor: 'pointer', fontWeight: 600, padding: 0 }}
                onClick={() => { setIsLogin(false); setErrorMsg(''); }}
              >
                Créer un compte
              </button>
            </span>
          ) : (
            <span>
              Vous avez déjà un compte ?{' '}
              <button 
                className="btn-link" 
                style={{ background: 'none', border: 'none', color: 'var(--color-primary)', cursor: 'pointer', fontWeight: 600, padding: 0 }}
                onClick={() => { setIsLogin(true); setErrorMsg(''); }}
              >
                Se connecter
              </button>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
