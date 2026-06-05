import React from 'react';
import { ArrowLeft, Users, Shield, Sparkles, Heart, Camera, CheckCircle } from 'lucide-react';

export default function AboutUs({ onBack }) {
  return (
    <div style={{ maxWidth: '900px', margin: '2rem auto' }} className="animate-fade-in">
      
      {/* Hero section inside card */}
      <div className="glass-card" style={{ padding: '3rem 2.5rem', marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', marginBottom: '1.5rem' }}>
          <div className="brand-logo" style={{ width: '56px', height: '56px', borderRadius: '16px', overflow: 'hidden' }}>
            <img src="/logo.png" alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
          <div>
            <h1 style={{ fontSize: '2.5rem', margin: 0, color: 'var(--text-main)' }}>À propos de nous</h1>
            <p style={{ color: 'var(--color-primary)', fontWeight: 600, margin: 0 }}>Révolutionner le partage de souvenirs</p>
          </div>
        </div>

        <p style={{ fontSize: '1.2rem', lineHeight: '1.8', color: 'var(--text-main)', marginBottom: '1.5rem' }}>
          <strong>Eyes of Memorie</strong> est né d'un constat simple et universel : lors d'un mariage, d'un anniversaire ou d'une fête d'entreprise, des centaines de photos magiques sont capturées par les invités, mais finissent presque toujours oubliées dans la mémoire de leurs téléphones.
        </p>

        <p style={{ fontSize: '1.05rem', lineHeight: '1.7', color: 'var(--text-secondary)' }}>
          Les solutions traditionnelles exigent d'échanger de volumineuses galeries en vrac où chacun doit scroller pendant des heures pour se trouver. Notre plateforme propose une alternative élégante, rapide et respectueuse : une galerie collaborative intelligente propulsée par de la reconnaissance faciale s'exécutant intégralement dans votre navigateur web.
        </p>
      </div>

      {/* Pillars Section */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        
        <div className="glass-card" style={{ padding: '2rem 1.5rem' }}>
          <div style={{
            width: '48px',
            height: '48px',
            background: 'rgba(201, 162, 39, 0.08)',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-primary)',
            marginBottom: '1.25rem'
          }}>
            <Shield size={24} />
          </div>
          <h3 style={{ fontSize: '1.25rem', marginBottom: '0.75rem', color: 'var(--text-main)' }}>Vie Privée Absolue</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.6', margin: 0 }}>
            Toute la reconnaissance faciale est effectuée en local sur votre appareil. Vos données biométriques et vos selfies ne quittent jamais votre téléphone ni ne sont envoyés sur un serveur.
          </p>
        </div>

        <div className="glass-card" style={{ padding: '2rem 1.5rem' }}>
          <div style={{
            width: '48px',
            height: '48px',
            background: 'rgba(6, 182, 212, 0.07)',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#0891b2',
            marginBottom: '1.25rem'
          }}>
            <Users size={24} />
          </div>
          <h3 style={{ fontSize: '1.25rem', marginBottom: '0.75rem', color: 'var(--text-main)' }}>Collaboration Simple</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.6', margin: 0 }}>
            Tous les participants de l'événement chargent leurs photos dans la même galerie. L'album commun s'enrichit en temps réel grâce aux perspectives de chaque invité.
          </p>
        </div>

        <div className="glass-card" style={{ padding: '2rem 1.5rem' }}>
          <div style={{
            width: '48px',
            height: '48px',
            background: 'rgba(16, 185, 129, 0.07)',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#10b981',
            marginBottom: '1.25rem'
          }}>
            <Sparkles size={24} />
          </div>
          <h3 style={{ fontSize: '1.25rem', marginBottom: '0.75rem', color: 'var(--text-main)' }}>Recherche Instantanée</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.6', margin: 0 }}>
            Il suffit de prendre un selfie de quelques secondes. Notre intelligence artificielle filtre instantanément les photos de l'événement pour n'afficher que les vôtres.
          </p>
        </div>

      </div>

      {/* How it works */}
      <div className="glass-card" style={{ padding: '2.5rem', marginBottom: '2.2rem' }}>
        <h2 style={{ fontSize: '1.75rem', marginBottom: '1.5rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Camera className="text-accent" size={24} /> Comment ça fonctionne ?
        </h2>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
            <div style={{ 
              background: 'var(--color-primary)', 
              color: 'white', 
              borderRadius: '50%', 
              width: '28px', 
              height: '28px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              fontWeight: 700,
              flexShrink: 0 
            }}>1</div>
            <div>
              <h4 style={{ margin: '0 0 0.25rem 0', color: 'var(--text-main)', fontSize: '1.05rem' }}>Création de l'événement</h4>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>L'organisateur configure l'événement (mariage, fête, gala) et distribue un code de ralliement unique ou un QR code aux participants.</p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
            <div style={{ 
              background: 'var(--color-primary)', 
              color: 'white', 
              borderRadius: '50%', 
              width: '28px', 
              height: '28px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              fontWeight: 700,
              flexShrink: 0 
            }}>2</div>
            <div>
              <h4 style={{ margin: '0 0 0.25rem 0', color: 'var(--text-main)', fontSize: '1.05rem' }}>Participation collaborative</h4>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>Les invités se connectent de manière sécurisée et commencent à uploader leurs photos pour alimenter la galerie partagée globale.</p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
            <div style={{ 
              background: 'var(--color-primary)', 
              color: 'white', 
              borderRadius: '50%', 
              width: '28px', 
              height: '28px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              fontWeight: 700,
              flexShrink: 0 
            }}>3</div>
            <div>
              <h4 style={{ margin: '0 0 0.25rem 0', color: 'var(--text-main)', fontSize: '1.05rem' }}>Reconnaissance locale instantanée</h4>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>Chaque invité prend un selfie rapide. Notre algorithme IA scanne localement les visages de la galerie collective pour extraire immédiatement ses photos personnelles.</p>
            </div>
          </div>

        </div>
      </div>

      {/* Call to action or return */}
      <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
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
            transition: 'var(--transition-smooth)'
          }}
          id="about-back-home"
        >
          <ArrowLeft size={16} /> Retourner à l'accueil
        </button>
      </div>

    </div>
  );
}
