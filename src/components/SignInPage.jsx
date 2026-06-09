import React, { useState } from 'react';
import { useSignIn } from '@clerk/clerk-react';
import { ArrowRight, Mail, Lock, ShieldCheck, ArrowLeft, KeyRound } from 'lucide-react';

export default function SignInPage() {
  const { isLoaded, signIn, setActive } = useSignIn();
  
  // States standard
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [pendingVerification, setPendingVerification] = useState(false);
  const [code, setCode] = useState('');
  
  // States pour "Mot de passe oublié"
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [pendingResetVerification, setPendingResetVerification] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // --- FLUX DE CONNEXION STANDARD ---
  const handleSignIn = async (e) => {
    e.preventDefault();
    if (!isLoaded) return;
    setIsLoading(true);
    setError('');

    try {
      const signInAttempt = await signIn.create({
        identifier: emailAddress,
        password,
      });

      if (signInAttempt.status === 'complete') {
        await setActive({ session: signInAttempt.createdSessionId });
        window.location.href = "/";
      } else if (signInAttempt.status === 'needs_first_factor') {
        await signInAttempt.prepareFirstFactor({ strategy: "email_code" });
        setPendingVerification(true);
      } else {
        console.log(signInAttempt);
        setError("Connexion incomplète. Vérifiez vos identifiants.");
      }
    } catch (err) {
      console.error("SignIn Error:", err);
      setError("Email ou mot de passe incorrect.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!isLoaded) return;
    setIsLoading(true);
    setError('');

    try {
      const completeSignIn = await signIn.attemptFirstFactor({
        strategy: "email_code",
        code,
      });

      if (completeSignIn.status !== 'complete') {
        console.log(completeSignIn);
        setError("Vérification incomplète.");
      } else {
        await setActive({ session: completeSignIn.createdSessionId });
        window.location.href = "/";
      }
    } catch (err) {
      console.error("Verify Error:", err);
      setError("Code invalide ou expiré.");
    } finally {
      setIsLoading(false);
    }
  };

  // --- FLUX MOT DE PASSE OUBLIÉ ---
  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (!isLoaded) return;
    setIsLoading(true);
    setError('');

    try {
      await signIn.create({
        strategy: 'reset_password_email_code',
        identifier: emailAddress,
      });
      setPendingResetVerification(true);
    } catch (err) {
      console.error("Forgot Password Error:", err);
      setError(err.errors?.[0]?.message || "Erreur lors de l'envoi du code. L'email est peut-être incorrect.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!isLoaded) return;
    setIsLoading(true);
    setError('');

    try {
      const result = await signIn.attemptFirstFactor({
        strategy: 'reset_password_email_code',
        code,
        password: newPassword,
      });

      if (result.status === 'complete') {
        await setActive({ session: result.createdSessionId });
        window.location.href = "/";
      } else {
        console.log(result);
        setError("La réinitialisation est incomplète.");
      }
    } catch (err) {
      console.error("Reset Password Error:", err);
      setError(err.errors?.[0]?.message || "Code invalide ou mot de passe trop faible.");
    } finally {
      setIsLoading(false);
    }
  };

  // Rendu conditionnel des vues
  const renderForm = () => {
    // 1. Vue : Vérification OTP Standard (Connexion MFA)
    if (pendingVerification) {
      return (
        <>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <div style={{ width: '48px', height: '48px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', color: '#10b981' }}>
              <ShieldCheck size={24} />
            </div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem' }}>Vérification de sécurité</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: 1.5 }}>Un code a été envoyé à<br/><strong style={{ color: 'white' }}>{emailAddress}</strong></p>
          </div>

          {error && (
            <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', color: '#f87171', padding: '0.75rem 1rem', borderRadius: '12px', fontSize: '0.85rem', marginBottom: '1.5rem', textAlign: 'center' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleVerify} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="input-group">
              <input 
                type="text" 
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Entrez le code"
                required
                style={{
                  width: '100%',
                  padding: '1rem',
                  background: 'rgba(0, 0, 0, 0.2)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '12px',
                  color: 'white',
                  fontSize: '1rem',
                  textAlign: 'center',
                  letterSpacing: '0.2em',
                  outline: 'none',
                  transition: 'all 0.2s'
                }}
              />
            </div>

            <button 
              type="submit" 
              disabled={isLoading || code.length < 6}
              className="btn btn-primary"
              style={{ width: '100%' }}
            >
              {isLoading ? 'Vérification...' : 'Continuer'}
            </button>
          </form>
          
          <button 
            onClick={() => setPendingVerification(false)}
            className="btn-text-muted"
          >
            <ArrowLeft size={14} /> Retour
          </button>
        </>
      );
    }

    // 2. Vue : Mot de passe oublié (Demande d'email)
    if (isForgotPassword && !pendingResetVerification) {
      return (
        <>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <div style={{ width: '48px', height: '48px', background: 'rgba(255, 255, 255, 0.1)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', color: 'white' }}>
              <KeyRound size={24} />
            </div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem' }}>Mot de passe oublié ?</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>Entrez votre adresse email pour recevoir un code de réinitialisation.</p>
          </div>

          {error && (
            <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', color: '#f87171', padding: '0.75rem 1rem', borderRadius: '12px', fontSize: '0.85rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleForgotPassword} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="input-group">
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Adresse Email</label>
              <div style={{ position: 'relative' }}>
                <Mail size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input 
                  type="email" 
                  value={emailAddress}
                  onChange={(e) => setEmailAddress(e.target.value)}
                  placeholder="nom@exemple.com"
                  required
                  style={{
                    width: '100%',
                    padding: '0.875rem 1rem 0.875rem 2.75rem',
                    background: 'rgba(0, 0, 0, 0.2)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px',
                    color: 'white',
                    fontSize: '0.95rem',
                    outline: 'none',
                    transition: 'all 0.2s'
                  }}
                />
              </div>
            </div>

            <button 
              type="submit" 
              disabled={isLoading || !emailAddress}
              className="btn btn-primary"
              style={{ width: '100%' }}
            >
              {isLoading ? 'Envoi en cours...' : 'Envoyer le code'} <ArrowRight size={18} />
            </button>
          </form>

          <button 
            onClick={() => setIsForgotPassword(false)}
            className="btn-text-muted"
          >
            <ArrowLeft size={14} /> Revenir à la connexion
          </button>
        </>
      );
    }

    // 3. Vue : Mot de passe oublié (Saisie du code et nouveau mot de passe)
    if (isForgotPassword && pendingResetVerification) {
      return (
        <>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem' }}>Créer un nouveau mot de passe</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: 1.5 }}>Entrez le code envoyé à<br/><strong style={{ color: 'white' }}>{emailAddress}</strong></p>
          </div>

          {error && (
            <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', color: '#f87171', padding: '0.75rem 1rem', borderRadius: '12px', fontSize: '0.85rem', marginBottom: '1.5rem', textAlign: 'center' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="input-group">
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Code de vérification</label>
              <input 
                type="text" 
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Ex: 123456"
                required
                style={{
                  width: '100%',
                  padding: '0.875rem 1rem',
                  background: 'rgba(0, 0, 0, 0.2)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '12px',
                  color: 'white',
                  fontSize: '1rem',
                  letterSpacing: '0.1em',
                  outline: 'none',
                  transition: 'all 0.2s'
                }}
              />
            </div>

            <div className="input-group">
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Nouveau mot de passe</label>
              <div style={{ position: 'relative' }}>
                <Lock size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input 
                  type="password" 
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  style={{
                    width: '100%',
                    padding: '0.875rem 1rem 0.875rem 2.75rem',
                    background: 'rgba(0, 0, 0, 0.2)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px',
                    color: 'white',
                    fontSize: '0.95rem',
                    outline: 'none',
                    transition: 'all 0.2s'
                  }}
                />
              </div>
            </div>

            <button 
              type="submit" 
              disabled={isLoading || !code || !newPassword}
              className="btn btn-primary"
              style={{ width: '100%' }}
            >
              {isLoading ? 'Mise à jour...' : 'Réinitialiser le mot de passe'}
            </button>
          </form>
          
          <button 
            onClick={() => setPendingResetVerification(false)}
            className="btn-text-muted"
          >
            <ArrowLeft size={14} /> Retour
          </button>
        </>
      );
    }

    // 4. Vue : Connexion Standard (par défaut)
    return (
      <>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '0.5rem', background: 'linear-gradient(to right, #fff, #a1a1aa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Bon retour
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>Connectez-vous pour accéder à vos galeries.</p>
        </div>

        {error && (
          <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', color: '#f87171', padding: '0.75rem 1rem', borderRadius: '12px', fontSize: '0.85rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSignIn} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="input-group">
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Adresse Email</label>
            <div style={{ position: 'relative' }}>
              <Mail size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input 
                type="email" 
                value={emailAddress}
                onChange={(e) => setEmailAddress(e.target.value)}
                placeholder="nom@exemple.com"
                required
                style={{
                  width: '100%',
                  padding: '0.875rem 1rem 0.875rem 2.75rem',
                  background: 'rgba(0, 0, 0, 0.2)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '12px',
                  color: 'white',
                  fontSize: '0.95rem',
                  outline: 'none',
                  transition: 'all 0.2s'
                }}
              />
            </div>
          </div>

          <div className="input-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }}>Mot de passe</label>
              <button 
                type="button" 
                onClick={() => setIsForgotPassword(true)}
                style={{ background: 'none', border: 'none', color: 'var(--color-primary)', fontSize: '0.8rem', cursor: 'pointer', padding: 0 }}
              >
                Oublié ?
              </button>
            </div>
            <div style={{ position: 'relative' }}>
              <Lock size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                style={{
                  width: '100%',
                  padding: '0.875rem 1rem 0.875rem 2.75rem',
                  background: 'rgba(0, 0, 0, 0.2)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '12px',
                  color: 'white',
                  fontSize: '0.95rem',
                  outline: 'none',
                  transition: 'all 0.2s'
                }}
              />
            </div>
          </div>

          <button 
            type="submit" 
            disabled={isLoading}
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '0.5rem' }}
          >
            {isLoading ? 'Connexion...' : 'Se connecter'} <ArrowRight size={18} />
          </button>
        </form>

        <div style={{ marginTop: '2rem', textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          Vous n'avez pas de compte ? <a href="/sign-up" style={{ color: 'var(--color-primary)', textDecoration: 'none', fontWeight: 500 }}>Créer un compte</a>
        </div>
      </>
    );
  };

  return (
    <div className="auth-page-container">
      <div className="glowing-bg-orbs">
        <div className="orb orb-1"></div>
        <div className="orb orb-2"></div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', flexDirection: 'column', gap: '2rem', padding: '2rem', zIndex: 10 }}>
        
        <div className="brand" onClick={() => window.location.href = '/'} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div className="brand-logo" style={{ width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            <img src="/logo.png" alt="Eyes of Memorie" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
          <span className="brand-name" style={{ fontSize: '1.5rem', fontWeight: 700 }}>Eyes of Memorie</span>
        </div>

        <div className="custom-auth-card" style={{
          background: 'rgba(255, 255, 255, 0.03)',
          backdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.05)',
          borderRadius: '24px',
          padding: '2.5rem',
          width: '100%',
          maxWidth: '420px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
        }}>
          {renderForm()}
        </div>
      </div>
    </div>
  );
}
