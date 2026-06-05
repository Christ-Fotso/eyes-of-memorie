import React from 'react';
import { ArrowLeft, Users, Shield, Sparkles } from 'lucide-react';

export default function AboutUs({ onBack }) {
  return (
    <div className="app-container" style={{ overflowY: 'auto', padding: '2rem 1rem' }}>
      <div className="glowing-bg-orbs">
        <div className="orb orb-1"></div>
        <div className="orb orb-2"></div>
      </div>
      
      <div style={{ maxWidth: '800px', margin: '0 auto', background: 'var(--bg-card)', padding: '2.5rem', borderRadius: '1rem', border: '1px solid var(--glass-border)' }}>
        <button onClick={onBack} className="btn-link" style={{ marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ArrowLeft size={16} /> Retour à l'accueil
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
          <div className="brand-logo" style={{ width: '48px', height: '48px' }}>
            <img src="/logo.png" alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <h1 style={{ fontSize: '2.5rem', margin: 0, color: 'var(--text-main)' }}>À propos de nous</h1>
        </div>

        <div style={{ color: 'var(--text-secondary)', lineHeight: '1.7', fontSize: '1rem' }}>
          <p style={{ fontSize: '1.2rem', marginBottom: '2rem' }}>
            <strong>Eyes of Memorie</strong> est né d'un constat simple : lors d'un grand événement (mariage, anniversaire, soirée), des centaines de photos sont prises par les invités, mais finissent souvent oubliées dans les téléphones ou perdues dans d'immenses galeries non triées.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
            <div style={{ background: 'var(--bg-elevated)', padding: '1.5rem', borderRadius: '0.75rem', border: '1px solid var(--glass-border)' }}>
              <Sparkles className="text-accent" size={24} style={{ marginBottom: '1rem' }} />
              <h3 style={{ margin: '0 0 0.5rem 0', color: 'var(--text-main)' }}>Notre Mission</h3>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>Permettre à chaque participant de retrouver instantanément les photos sur lesquelles il apparaît, sans avoir à chercher manuellement parmi des centaines d'images.</p>
            </div>
            
            <div style={{ background: 'var(--bg-elevated)', padding: '1.5rem', borderRadius: '0.75rem', border: '1px solid var(--glass-border)' }}>
              <Shield className="text-secondary" size={24} style={{ marginBottom: '1rem' }} />
              <h3 style={{ margin: '0 0 0.5rem 0', color: 'var(--text-main)' }}>Vie Privée Garantie</h3>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>Toute la magie de notre IA de reconnaissance faciale s'exécute localement sur votre appareil. Vos données biométriques ne quittent jamais votre téléphone !</p>
            </div>
            
            <div style={{ background: 'var(--bg-elevated)', padding: '1.5rem', borderRadius: '0.75rem', border: '1px solid var(--glass-border)' }}>
              <Users className="text-primary" size={24} style={{ marginBottom: '1rem' }} />
              <h3 style={{ margin: '0 0 0.5rem 0', color: 'var(--text-main)' }}>Collaboratif</h3>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>Tout le monde peut enrichir la galerie de l'événement avec ses propres photos pour créer le plus beau des albums partagés.</p>
            </div>
          </div>

          <h2 style={{ color: 'var(--text-main)', marginTop: '2.5rem', fontSize: '1.5rem' }}>Comment ça marche ?</h2>
          <ol style={{ paddingLeft: '1.2rem', margin: '1rem 0' }}>
            <li style={{ marginBottom: '0.75rem' }}>L'organisateur crée l'événement et génère un code ou un QR code.</li>
            <li style={{ marginBottom: '0.75rem' }}>Les invités se connectent de manière sécurisée et rejoignent l'événement.</li>
            <li style={{ marginBottom: '0.75rem' }}>Chaque invité prend un selfie rapide pour initialiser la reconnaissance.</li>
            <li>L'intelligence artificielle filtre la galerie globale et affiche une galerie personnalisée contenant uniquement les souvenirs où la personne est présente.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
