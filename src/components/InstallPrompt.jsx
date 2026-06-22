import React, { useState, useEffect } from 'react';
import { X, Download, Share, MoreVertical } from 'lucide-react';

// Detect iOS
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
// Detect Android
const isAndroid = () => /android/i.test(navigator.userAgent);
// Detect if already installed as PWA
const isInStandaloneMode = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  window.navigator.standalone === true;

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showAndroidPrompt, setShowAndroidPrompt] = useState(false);
  const [showIOSPrompt, setShowIOSPrompt] = useState(false);

  useEffect(() => {
    // Ne pas afficher si déjà installé en PWA
    if (isInStandaloneMode()) return;
    // Ne pas afficher sur desktop
    if (!isIOS() && !isAndroid()) return;
    // Ne pas afficher si déjà fermé dans cette session
    if (sessionStorage.getItem('pwa-prompt-dismissed')) return;

    // Android / Chrome : écoute l'événement natif
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowAndroidPrompt(true);
    };
    window.addEventListener('beforeinstallprompt', handler);

    // iOS : afficher les instructions manuelles après 3 secondes
    if (isIOS()) {
      const timer = setTimeout(() => {
        setShowIOSPrompt(true);
      }, 3000);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('beforeinstallprompt', handler);
      };
    }

    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleAndroidInstall = async () => {
    if (!deferredPrompt) return;
    setShowAndroidPrompt(false);
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  const handleClose = () => {
    setShowAndroidPrompt(false);
    setShowIOSPrompt(false);
    sessionStorage.setItem('pwa-prompt-dismissed', '1');
  };

  const cardStyle = {
    position: 'fixed',
    bottom: '1rem',
    left: '1rem',
    right: '1rem',
    backgroundColor: 'var(--glass-bg, rgba(20,20,30,0.95))',
    backdropFilter: 'blur(16px)',
    border: '1px solid var(--glass-border, rgba(255,255,255,0.1))',
    padding: '1.1rem',
    borderRadius: '18px',
    zIndex: 9999,
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    boxShadow: '0 8px 40px rgba(0,0,0,0.35)',
  };

  // Prompt Android
  if (showAndroidPrompt) {
    return (
      <div style={cardStyle} className="animate-fade-in">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--color-primary, #6c63ff)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Download size={20} color="white" />
            </div>
            <div>
              <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-primary, white)' }}>Installer l'application</h4>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted, #aaa)' }}>Rapide, léger, accessible hors ligne</p>
            </div>
          </div>
          <button onClick={handleClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted, #aaa)', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>
        <button onClick={handleAndroidInstall} className="btn btn-cyan w-full" style={{ fontWeight: 600 }}>
          Ajouter à l'écran d'accueil
        </button>
      </div>
    );
  }

  // Prompt iOS (instructions manuelles)
  if (showIOSPrompt) {
    return (
      <div style={cardStyle} className="animate-fade-in">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--color-primary, #6c63ff)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Download size={20} color="white" />
            </div>
            <div>
              <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-primary, white)' }}>Installer l'application</h4>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted, #aaa)' }}>Ajoutez-la à votre écran d'accueil</p>
            </div>
          </div>
          <button onClick={handleClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted, #aaa)', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-primary, white)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ background: 'rgba(255,255,255,0.1)', borderRadius: '8px', padding: '4px 8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Share size={14} /> Partager
            </span>
            <span style={{ color: 'var(--text-muted, #aaa)' }}>→ Appuyez sur le bouton Partager</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ background: 'rgba(255,255,255,0.1)', borderRadius: '8px', padding: '4px 8px' }}>＋</span>
            <span style={{ color: 'var(--text-muted, #aaa)' }}>→ "Sur l'écran d'accueil"</span>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
