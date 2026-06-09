import React, { useState } from 'react';
import { Sparkles, Mail, Lock, User, LogIn, UserPlus, ArrowLeft } from 'lucide-react';
import { useSignIn } from '@clerk/clerk-react';

export default function AuthScreen({ onLoginSuccess, onBack, inviteCode, onCancelInvite }) {
  const { signIn, isLoaded: isSignInLoaded } = useSignIn();
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [guestEventCode, setGuestEventCode] = useState('');
  const [guestError, setGuestError] = useState('');

  // States for invitation flow
  const [invitedEvent, setInvitedEvent] = useState(null);
  const [loadingEvent, setLoadingEvent] = useState(false);
  const [showAuthForms, setShowAuthForms] = useState(!inviteCode);

  React.useEffect(() => {
    if (inviteCode) {
      async function fetchEventDetails() {
        setLoadingEvent(true);
        setErrorMsg('');
        try {
          const res = await fetch(`/api/events/anonymous/${inviteCode}`);
          const data = await res.json();
          if (res.ok && data.success) {
            setInvitedEvent(data.event);
          } else {
            setErrorMsg("Code d'invitation invalide ou événement introuvable.");
          }
        } catch (err) {
          console.error(err);
          setErrorMsg("Erreur lors de la récupération des détails de l'événement.");
        } finally {
          setLoadingEvent(false);
        }
      }
      fetchEventDetails();
    }
  }, [inviteCode]);

  const handleGoogleSignIn = () => {
    if (!isSignInLoaded) {
      console.warn("[OAuth] Clerk signIn is not loaded yet.");
      return;
    }
    console.log("[OAuth] Triggering Google Sign-In redirect via Clerk...");
    try {
      signIn.authenticateWithRedirect({
        strategy: 'oauth_google',
        redirectUrl: window.location.origin + '/sso-callback',
        redirectUrlComplete: window.location.origin
      });
    } catch (err) {
      console.error("[OAuth] Google Sign-In failed to initialize:", err);
    }
  };

  const handleAppleSignIn = () => {
    if (!isSignInLoaded) {
      console.warn("[OAuth] Clerk signIn is not loaded yet.");
      return;
    }
    console.log("[OAuth] Triggering Apple Sign-In redirect via Clerk...");
    try {
      signIn.authenticateWithRedirect({
        strategy: 'oauth_apple',
        redirectUrl: window.location.origin,
        redirectUrlComplete: window.location.origin
      });
    } catch (err) {
      console.error("[OAuth] Apple Sign-In failed to initialize:", err);
    }
  };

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

  const handleJoinAsGuest = async (codeValue) => {
    setErrorMsg('');
    setGuestError('');
    setIsLoading(true);
    const targetCode = codeValue || guestEventCode;

    try {
      const res = await fetch(`/api/events/anonymous/${targetCode.trim().toUpperCase()}`);
      const data = await res.json();

      if (res.ok && data.success) {
        onLoginSuccess({
          id: 'anonymous_' + Date.now(),
          username: 'Invité temporaire',
          isAnonymous: true,
          anonymousEvent: data.event
        });
      } else {
        setErrorMsg(data.error || 'Code invalide.');
        setGuestError(data.error || 'Code invalide.');
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Erreur de communication.');
      setGuestError('Erreur de communication.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuestAccess = (e) => {
    e.preventDefault();
    handleJoinAsGuest(guestEventCode);
  };

  return (
    <div className="auth-container animate-fade-in" style={{ maxWidth: '420px', margin: '4rem auto 0 auto' }}>
      <div className="glass-card">
        
        {/* Invitation welcome screen (two choices: login or stay anonymous guest) */}
        {inviteCode && !showAuthForms ? (
          <div style={{ textAlign: 'center' }}>
            <div className="brand-logo" style={{ width: '60px', height: '60px', borderRadius: '14px', margin: '0 auto 1.5rem auto', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              <img src="/logo.png" alt="Eyes of Memorie" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            
            {loadingEvent ? (
              <div className="ai-status-bar" style={{ justifyContent: 'center', padding: '1rem' }}>
                <div className="loader-spinner"></div>
                <span>Chargement de l'invitation...</span>
              </div>
            ) : invitedEvent ? (
              <div style={{ marginBottom: '2rem' }}>
                <h1 style={{ fontSize: '1.75rem', marginBottom: '0.5rem' }}>Vous êtes invité !</h1>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                  Rejoignez l'événement <strong>{invitedEvent.name}</strong> du {new Date(invitedEvent.date).toLocaleDateString()}.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <button 
                    type="button" 
                    className="btn w-full" 
                    disabled={isLoading}
                    onClick={() => {
                      // Redirect to sign in, preserving the invite code in URL
                      window.location.href = '/sign-in';
                    }}
                    style={{ padding: '0.85rem' }}
                  >
                    Se connecter ou Créer un compte
                  </button>
                  
                  <button 
                    type="button" 
                    className="btn btn-secondary w-full" 
                    disabled={isLoading}
                    onClick={() => handleJoinAsGuest(inviteCode)}
                    style={{ 
                      padding: '0.85rem',
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid var(--glass-border)',
                      color: 'var(--text-main)',
                      fontWeight: '600'
                    }}
                  >
                    Rester en tant qu'invité
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ marginBottom: '2rem' }}>
                <h2 style={{ fontSize: '1.4rem', color: 'var(--color-danger)' }}>Invitation invalide</h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.5rem' }}>
                  {errorMsg || "L'événement lié à ce lien d'invitation n'a pas pu être trouvé."}
                </p>
              </div>
            )}
            
            {onCancelInvite && (
              <button 
                type="button" 
                onClick={onCancelInvite} 
                style={{ 
                  background: 'none', 
                  border: 'none', 
                  color: 'var(--text-muted)', 
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                  fontWeight: 500,
                  textDecoration: 'underline'
                }}
              >
                Retour
              </button>
            )}
          </div>
        ) : (
          /* Classical Auth Forms (Login / Register) */
          <>
            {inviteCode ? (
              <button 
                type="button" 
                onClick={() => setShowAuthForms(false)} 
                style={{ 
                  background: 'none', 
                  border: 'none', 
                  color: 'var(--text-muted)', 
                  cursor: 'pointer', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.4rem',
                  fontSize: '0.85rem',
                  marginBottom: '1.5rem',
                  padding: 0
                }}
              >
                <ArrowLeft size={16} /> Options d'invitation
              </button>
            ) : onBack ? (
              <button 
                type="button" 
                onClick={onBack} 
                style={{ 
                  background: 'none', 
                  border: 'none', 
                  color: 'var(--text-muted)', 
                  cursor: 'pointer', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.4rem',
                  fontSize: '0.85rem',
                  marginBottom: '1.5rem',
                  padding: 0
                }}
              >
                <ArrowLeft size={16} /> Retour à l'accueil
              </button>
            ) : null}

            <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
              <div className="brand-logo" style={{ width: '50px', height: '50px', borderRadius: '14px', margin: '0 auto 1rem auto', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                <img src="/logo.png" alt="Eyes of Memorie" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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

            <div style={{ display: 'flex', alignItems: 'center', margin: '1.5rem 0', gap: '0.75rem' }}>
              <div style={{ flex: 1, height: '1px', background: 'var(--glass-border)' }}></div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ou</span>
              <div style={{ flex: 1, height: '1px', background: 'var(--glass-border)' }}></div>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', width: '100%' }}>
              <button 
                type="button" 
                onClick={handleGoogleSignIn} 
                className="btn btn-secondary google-btn" 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  gap: '0.6rem',
                  background: '#ffffff',
                  border: '1.5px solid #e5e7eb',
                  color: '#374151',
                  fontWeight: '600',
                  cursor: 'pointer',
                  flex: 1,
                  padding: '0.65rem 1rem',
                  borderRadius: '99px',
                  transition: 'all 0.2s ease',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                  width: '100%'
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
                </svg>
                Continuer avec Google
              </button>
            </div>

            <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.35rem', width: '100%', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              {isLogin ? (
                <>
                  <span>Nouveau sur la plateforme ?</span>
                  <button 
                    type="button"
                    className="btn-link" 
                    style={{ background: 'none', border: 'none', color: 'var(--color-primary)', cursor: 'pointer', fontWeight: 600, padding: 0 }}
                    onClick={() => { setIsLogin(false); setErrorMsg(''); }}
                  >
                    Créer un compte
                  </button>
                </>
              ) : (
                <>
                  <span>Vous avez déjà un compte ?</span>
                  <button 
                    type="button"
                    className="btn-link" 
                    style={{ background: 'none', border: 'none', color: 'var(--color-primary)', cursor: 'pointer', fontWeight: 600, padding: 0 }}
                    onClick={() => { setIsLogin(true); setErrorMsg(''); }}
                  >
                    Se connecter
                  </button>
                </>
              )}
            </div>

            {!inviteCode && (
              <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--glass-border)', paddingTop: '1.5rem', textAlign: 'center' }}>
                <span style={{ display: 'block', marginBottom: '0.75rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Ou consultez un événement en tant qu'invité :
                </span>
                <form onSubmit={handleGuestAccess} style={{ display: 'flex', gap: '0.5rem' }}>
                  <input 
                    type="text" 
                    className="form-control"
                    placeholder="Code de l'événement"
                    value={guestEventCode}
                    onChange={(e) => setGuestEventCode(e.target.value)}
                    style={{ textAlign: 'center', textTransform: 'uppercase', flex: 1 }}
                    required
                  />
                  <button type="submit" className="btn btn-secondary" disabled={isLoading}>Accéder</button>
                </form>
                {guestError && <p style={{ color: 'var(--color-danger)', fontSize: '0.8rem', marginTop: '0.5rem' }}>{guestError}</p>}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
