import React from 'react';
import { Sparkles, Camera, Users, Shield, ArrowRight, Heart, Gift, GlassWater, User } from 'lucide-react';

export default function LandingPage({ onStart, onLoginClick }) {
  return (
    <div className="landing-container">

      {/* ── Animated background blobs (subtle, CSS-only) ── */}
      <div className="landing-blobs" aria-hidden="true">
        <div className="blob blob-1" />
        <div className="blob blob-2" />
        <div className="blob blob-3" />
      </div>

      {/* ── Sticky Navbar ── */}
      <header className="landing-header">
        <div className="brand" onClick={onStart} role="button" tabIndex={0}>
          <div className="brand-logo" style={{ overflow: 'hidden' }}>
            <img src="/logo.png" alt="Eyes of Memorie" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
          <span className="brand-name">Eyes of Memorie</span>
        </div>

        <nav className="landing-nav">
          <a href="#about" className="landing-nav-link">À propos</a>
          <button onClick={onLoginClick} className="btn btn-secondary landing-login-btn" id="landing-login-btn">
            <User size={15} />
            <span className="login-btn-text">Se connecter</span>
          </button>
        </nav>
      </header>

      {/* ── Hero Section ── */}
      <section className="hero-wrapper">
        {/* Left: Text */}
        <div className="hero-text-content">
          <div className="hero-badge">
            <Sparkles size={12} />
            Reconnaissance IA 100&nbsp;% locale
          </div>

          <h1 className="hero-title">
            Retrouvez vos photos en un seul regard.
          </h1>

          <p className="hero-description">
            Galerie photo collaborative intelligente pour vos événements.
            Partagez, contribuez, et retrouvez instantanément chaque cliché où vous apparaissez.
          </p>

          <div className="hero-actions">
            <button onClick={onStart} className="hero-btn-primary" id="hero-cta-primary">
              Commencer <ArrowRight size={15} />
            </button>
            <a href="#about" className="hero-btn-outline" id="hero-cta-discover">
              Découvrir
            </a>
          </div>
        </div>

        {/* Right: Phone mockup */}
        <div className="hero-mockup-content">
          <div className="mockup-container">
            <div className="mockup-screen">
              {/* Camera / scan zone */}
              <div className="mockup-camera-view">
                <div className="mockup-scan-line" />
                <div className="mockup-face-frame">
                  <div className="mockup-scan-target">👤</div>
                </div>
                <div className="mockup-detected-badge">
                  <span>✨ Reconnaissance en cours…</span>
                </div>
              </div>
              {/* Gallery mini */}
              <div className="mockup-gallery-view">
                <div className="mockup-gallery-title">Photos identifiées</div>
                <div className="mockup-gallery-grid">
                  <div className="mockup-gallery-item matched" />
                  <div className="mockup-gallery-item matched" />
                  <div className="mockup-gallery-item" />
                  <div className="mockup-gallery-item matched" />
                  <div className="mockup-gallery-item" />
                  <div className="mockup-gallery-item matched" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Use cases pills ── */}
      <div className="use-cases-row">
        <div className="use-case-pill">
          <Heart size={14} /> Mariages
        </div>
        <div className="use-case-pill">
          <Gift size={14} /> Anniversaires
        </div>
        <div className="use-case-pill">
          <GlassWater size={14} /> Soirées d'entreprise
        </div>
        <div className="use-case-pill">
          <Camera size={14} /> Baptêmes & galas
        </div>
      </div>

      {/* ── Features Section — horizontal scroll on mobile ── */}
      <section className="features-section" id="features">
        <div className="features-section-header">
          <h2>Pourquoi Eyes of Memorie&nbsp;?</h2>
          <p>Tout ce dont vous avez besoin pour ne rater aucun souvenir.</p>
        </div>

        <div className="features-track">
          {/* Card 1 */}
          <div className="feature-card">
            <div className="feature-icon-wrap" style={{ background: 'rgba(124, 58, 237, 0.08)', color: '#7c3aed' }}>
              <Camera size={20} />
            </div>
            <h3>IA 100 % Locale</h3>
            <p>
              La reconnaissance faciale s'exécute dans votre navigateur.
              Aucun visage n'est envoyé vers un serveur externe.
            </p>
          </div>

          {/* Card 2 */}
          <div className="feature-card">
            <div className="feature-icon-wrap" style={{ background: 'rgba(8, 145, 178, 0.08)', color: '#0891b2' }}>
              <Users size={20} />
            </div>
            <h3>Partage Collaboratif</h3>
            <p>
              Chaque invité peut uploader ses photos. Tout le monde profite
              du contenu sans partage fastidieux par messagerie.
            </p>
          </div>

          {/* Card 3 */}
          <div className="feature-card">
            <div className="feature-icon-wrap" style={{ background: 'rgba(219, 39, 119, 0.08)', color: '#db2777' }}>
              <Shield size={20} />
            </div>
            <h3>Vie Privée Respectée</h3>
            <p>
              Activez ou désactivez « identifiable par autrui ». Restez
              discret si vous le souhaitez — aucun profil ne sera retrouvé.
            </p>
          </div>

          {/* Card 4 */}
          <div className="feature-card">
            <div className="feature-icon-wrap" style={{ background: 'rgba(5, 150, 105, 0.08)', color: '#059669' }}>
              <Sparkles size={20} />
            </div>
            <h3>Retrouvez-vous Instantanément</h3>
            <p>
              Prenez un selfie ou importez une photo de vous. Notre IA
              retrouve toutes vos photos en quelques secondes.
            </p>
          </div>
        </div>

        {/* Scroll hint dots (visible on mobile) */}
        <div className="features-dots" aria-hidden="true">
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#7c3aed', display: 'inline-block' }} />
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#e5e7eb', display: 'inline-block' }} />
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#e5e7eb', display: 'inline-block' }} />
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#e5e7eb', display: 'inline-block' }} />
        </div>
      </section>

      {/* ── About Section ── */}
      <section id="about" className="about-section">
        <h2>À propos d'Eyes of Memorie</h2>
        <div className="about-card">
          <p>
            <strong>Eyes of Memorie</strong> est né d'un constat simple : lors d'un grand événement,
            des centaines de superbes photos sont prises par les invités, mais finissent oubliées
            dans les téléphones sans jamais être partagées avec les personnes qui y figurent.
          </p>
          <p>
            Notre solution permet à l'organisateur de créer un album partagé en ligne en quelques
            clics. Grâce aux modèles de réseaux neuronaux qui s'exécutent directement dans le
            navigateur, chaque participant peut retrouver instantanément toutes ses photos sans
            qu'aucune donnée biométrique ne quitte son appareil.
          </p>
          <p style={{ color: '#6b7280' }}>
            Le projet allie la puissance de la détection faciale moderne à une politique stricte
            de confidentialité des données personnelles.
          </p>
        </div>
      </section>

      {/* ── AI badge ── */}
      <div style={{ textAlign: 'center', padding: '1rem 1.5rem 2rem' }}>
        <span className="ai-badge">
          <Sparkles size={13} /> Reconnaissance Faciale IA — données restent sur votre appareil
        </span>
      </div>

      {/* ── CTA Section ── */}
      <section className="cta-section">
        <h2>Prêt à ne plus rater aucun souvenir&nbsp;?</h2>
        <p>Rejoignez un événement ou créez votre galerie intelligente dès aujourd'hui.</p>
        <button
          onClick={onStart}
          className="hero-btn-primary"
          style={{ margin: '0 auto', display: 'inline-flex' }}
          id="cta-bottom-btn"
        >
          Commencer gratuitement <ArrowRight size={15} />
        </button>
      </section>

      {/* ── Footer ── */}
      <footer className="landing-footer">
        <p>© 2026 Eyes of Memorie — Tous droits réservés.</p>
        <p>Reconnaissance faciale sécurisée propulsée par IA locale.</p>
      </footer>

    </div>
  );
}
