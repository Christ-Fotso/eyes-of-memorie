import React, { useState, useEffect } from 'react';
import { X, Download } from 'lucide-react';

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    // Écoute l'événement d'installation PWA
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      // On affiche le prompt s'il s'agit d'un appareil mobile (largeur max 768px)
      if (window.innerWidth <= 768) {
        setShowPrompt(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handler);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    
    // Cacher notre propre UI
    setShowPrompt(false);
    
    // Afficher le prompt natif d'installation
    deferredPrompt.prompt();
    
    // Attendre que l'utilisateur réponde au prompt
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      console.log('Utilisateur a accepté l\'installation PWA');
    } else {
      console.log('Utilisateur a refusé l\'installation PWA');
    }
    
    setDeferredPrompt(null);
  };

  const handleClose = () => {
    setShowPrompt(false);
  };

  if (!showPrompt) return null;

  return (
    <div style={{
      position: 'fixed',
      bottom: '1rem',
      left: '1rem',
      right: '1rem',
      backgroundColor: 'var(--glass-bg)',
      backdropFilter: 'blur(12px)',
      border: '1px solid var(--glass-border)',
      padding: '1rem',
      borderRadius: '16px',
      zIndex: 9999,
      display: 'flex',
      flexDirection: 'column',
      gap: '0.75rem',
      boxShadow: '0 8px 32px rgba(0,0,0,0.2)'
    }} className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Download size={20} color="white" />
          </div>
          <div>
            <h4 style={{ margin: 0, fontSize: '0.95rem' }}>Installer l'application</h4>
            <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>Rapide, léger, accessible hors ligne</p>
          </div>
        </div>
        <button onClick={handleClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)' }}>
          <X size={18} />
        </button>
      </div>
      
      <button 
        onClick={handleInstallClick}
        className="btn btn-cyan w-full" 
        style={{ marginTop: '0.5rem', fontWeight: 600 }}
      >
        Ajouter à l'écran d'accueil
      </button>
    </div>
  );
}
