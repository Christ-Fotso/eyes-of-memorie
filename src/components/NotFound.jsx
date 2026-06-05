import React from 'react';
import { ArrowLeft, Compass, CameraOff } from 'lucide-react';

export default function NotFound({ onBack }) {
  return (
    <div style={{ 
      maxWidth: '600px', 
      margin: '4rem auto', 
      textAlign: 'center', 
      padding: '3rem 2rem' 
    }} className="glass-card animate-fade-in">
      <div style={{
        width: '80px',
        height: '80px',
        background: 'rgba(201, 162, 39, 0.08)',
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        margin: '0 auto 2rem auto',
        color: 'var(--color-primary)'
      }}>
        <CameraOff size={40} style={{ animation: 'pulseFrame 2s infinite alternate' }} />
      </div>

      <h1 style={{ 
        fontSize: '2.5rem', 
        marginBottom: '1rem', 
        color: 'var(--text-main)',
        fontFamily: 'var(--font-family-title)'
      }}>
        Page introuvable (404)
      </h1>

      <p style={{ 
        color: 'var(--text-muted)', 
        lineHeight: '1.6', 
        fontSize: '1.05rem',
        marginBottom: '2.5rem' 
      }}>
        Désolé, la page que vous recherchez n'existe pas, a été déplacée ou est temporairement inaccessible. 
        Eyes of Memorie excelle à retrouver vos souvenirs d'événements, mais cette adresse semble s'être égarée !
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', alignItems: 'center' }}>
        <button 
          onClick={onBack} 
          className="btn btn-secondary" 
          style={{ 
            display: 'inline-flex', 
            alignItems: 'center', 
            gap: '0.5rem', 
            background: 'var(--color-primary)', 
            color: 'white',
            border: 'none',
            padding: '0.8rem 1.8rem',
            borderRadius: 'var(--border-radius-md)',
            fontWeight: 600,
            cursor: 'pointer',
            fontSize: '0.95rem',
            transition: 'var(--transition-smooth)'
          }}
          id="not-found-back-home"
        >
          <ArrowLeft size={16} /> Retour à l'accueil
        </button>

        <a 
          href="/about" 
          onClick={(e) => { e.preventDefault(); window.location.href = '/about'; }}
          style={{ 
            color: 'var(--text-muted)', 
            fontSize: '0.9rem', 
            textDecoration: 'underline',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem'
          }}
        >
          <Compass size={14} /> Découvrir notre concept
        </a>
      </div>
    </div>
  );
}
