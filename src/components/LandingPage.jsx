import React from 'react';
import { Sparkles, Camera, Users, Shield, ArrowRight, Heart, Gift, GlassWater, User } from 'lucide-react';

/* ─────────────────────────────────────────────
   Mockup compact — fond brun-charbon chaud,
   zéro violet, hauteur et largeur divisées par 2
   ───────────────────────────────────────────── */
function CompactMockup() {
  return (
    <div style={{
      width: 110,
      minWidth: 110,
      aspectRatio: '9/18',
      background: '#fcfaf6',
      borderRadius: 24,
      padding: 5,
      boxShadow: '0 12px 32px rgba(0,0,0,0.08), 0 0 0 1px rgba(201,162,39,0.1)',
      border: '1px solid rgba(201,162,39,0.15)',
      flexShrink: 0,
      overflow: 'hidden',
    }}>
      {/* Inner screen */}
      <div style={{
        background: '#ffffff',
        borderRadius: 20,
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}>

        {/* Camera / scan zone — 55% height */}
        <div style={{
          flex: '0 0 55%',
          background: 'linear-gradient(to bottom, #fdf8ea, #f5ecd3)',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}>
          {/* Scan line */}
          <div style={{
            position: 'absolute',
            left: 0,
            width: '100%',
            height: 2,
            background: 'linear-gradient(to right, transparent, #c9a227, transparent)',
            boxShadow: '0 0 8px rgba(201,162,39,0.8)',
            animation: 'scanDown 3s infinite linear',
          }} />

          {/* Face oval */}
          <div style={{
            width: 44,
            height: 54,
            border: '1.5px dashed rgba(201,162,39,0.4)',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
          }}>
            <div style={{
              position: 'absolute',
              inset: -6,
              border: '1px solid rgba(201,162,39,0.3)',
              borderRadius: '50%',
              animation: 'pulseFrame 2s infinite alternate',
            }} />
            <span style={{ fontSize: 20, filter: 'drop-shadow(0 0 4px rgba(201,162,39,0.2))' }}>👤</span>
          </div>

          {/* Detected badge */}
          <div style={{
            position: 'absolute',
            bottom: 6,
            background: 'rgba(5,150,105,0.9)',
            color: '#fff',
            fontSize: 8,
            fontWeight: 700,
            padding: '2px 8px',
            borderRadius: 8,
            letterSpacing: '0.02em',
          }}>
            ✨ Scan…
          </div>
        </div>

        {/* Gallery zone */}
        <div style={{
          flex: 1,
          padding: '6px 5px',
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          background: '#ffffff'
        }}>
          <div style={{
            fontSize: 6,
            fontWeight: 700,
            color: 'rgba(139,105,20,0.8)',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
          }}>
            Photos identifiées
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3,1fr)',
            gap: 3,
          }}>
            {[true, true, false, true, false, true].map((matched, i) => (
              <div key={i} style={{
                aspectRatio: '1',
                borderRadius: 4,
                background: matched
                  ? 'linear-gradient(135deg, rgba(201,162,39,0.15), rgba(180,140,30,0.08))'
                  : 'rgba(201,162,39,0.04)',
                border: matched
                  ? '1px solid rgba(201,162,39,0.35)'
                  : '1px solid rgba(201,162,39,0.1)',
                position: 'relative',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                <span style={{ fontSize: 8, opacity: 0.4 }}>👤</span>
                {matched && (
                  <div style={{
                    position: 'absolute',
                    top: 1,
                    right: 1,
                    width: 8,
                    height: 8,
                    background: '#059669',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 5,
                    color: '#fff',
                    fontWeight: 'bold',
                  }}>✓</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage({ onStart, onLoginClick }) {
  return (
    <div className="landing-container">

      {/* Blobs subtils */}
      <div className="landing-blobs" aria-hidden="true">
        <div className="blob blob-1" />
        <div className="blob blob-2" />
        <div className="blob blob-3" />
      </div>

      {/* ── Navbar ── */}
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
            <User size={14} />
            <span className="login-btn-text">Se connecter</span>
          </button>
        </nav>
      </header>

      {/* ── Hero : texte à gauche, mockup compact à droite ── */}
      <section className="hero-wrapper">

        <div className="hero-text-content">
          <div className="hero-badge">
            <Sparkles size={11} />
            Reconnaissance IA 100&nbsp;% locale
          </div>

          <h1 className="hero-title">
            Retrouvez vos photos<br />
            en un seul regard.
          </h1>

          <p className="hero-description">
            Plus besoin de s'échanger des photos.<br />
            Notre IA retrouve <strong>uniquement les clichés où vous apparaissez</strong> — en quelques secondes, directement dans votre navigateur.
          </p>

          <div className="hero-actions">
            <button onClick={onStart} className="hero-btn-primary" id="hero-cta-primary">
              Commencer <ArrowRight size={14} />
            </button>
            <a href="#about" className="hero-btn-outline" id="hero-cta-discover">
              Découvrir
            </a>
          </div>
        </div>

        {/* Mockup compact — moitié de taille */}
        <div className="hero-mockup-content">
          <CompactMockup />
        </div>

      </section>

      {/* ── Pills cas d'usage ── */}
      <div className="use-cases-row">
        <div className="use-case-pill"><Heart size={12} /> Mariages</div>
        <div className="use-case-pill"><Gift size={12} /> Anniversaires</div>
        <div className="use-case-pill"><GlassWater size={12} /> Soirées d'entreprise</div>
        <div className="use-case-pill"><Camera size={12} /> Baptêmes & galas</div>
      </div>

      {/* ── Features ── */}
      <section className="features-section" id="features">
        <div className="features-section-header">
          <h2>Pourquoi Eyes of Memorie&nbsp;?</h2>
          <p>Tout ce dont vous avez besoin pour ne rater aucun souvenir.</p>
        </div>

        <div className="features-track">
          <div className="feature-card">
            <div className="feature-icon-wrap" style={{ background: 'rgba(201,162,39,0.08)', color: '#8b6914' }}>
              <Camera size={20} />
            </div>
            <h3>IA 100 % Locale</h3>
            <p>La reconnaissance faciale s'exécute dans votre navigateur. Aucun visage n'est envoyé vers un serveur externe.</p>
          </div>

          <div className="feature-card">
            <div className="feature-icon-wrap" style={{ background: 'rgba(6,182,212,0.07)', color: '#0891b2' }}>
              <Users size={20} />
            </div>
            <h3>Partage Collaboratif</h3>
            <p>Chaque invité uploader ses photos. Tout le monde profite du contenu sans échange fastidieux par messagerie.</p>
          </div>

          <div className="feature-card">
            <div className="feature-icon-wrap" style={{ background: 'rgba(5,150,105,0.07)', color: '#059669' }}>
              <Shield size={20} />
            </div>
            <h3>Vie Privée Respectée</h3>
            <p>Activez ou désactivez « identifiable par autrui ». Restez discret si vous le souhaitez.</p>
          </div>

          <div className="feature-card">
            <div className="feature-icon-wrap" style={{ background: 'rgba(201,162,39,0.08)', color: '#8b6914' }}>
              <Sparkles size={20} />
            </div>
            <h3>Retrouvez-vous Instantanément</h3>
            <p>Prenez un selfie. Notre IA retrouve toutes vos photos en quelques secondes.</p>
          </div>
        </div>
      </section>

      {/* ── About ── */}
      <section id="about" className="about-section">
        <h2>À propos d'Eyes of Memorie</h2>
        <div className="about-card">
          <p>
            <strong>Eyes of Memorie</strong> est né d'un constat simple : lors d'un grand événement, des centaines de photos sont prises par les invités, mais finissent oubliées dans les téléphones.
          </p>
          <p>
            Notre solution permet à l'organisateur de créer un album partagé en ligne. Chaque participant peut explorer <strong>toutes les photos de l'événement</strong> ou retrouver <strong>uniquement les photos sur lesquelles il apparaît</strong> grâce à notre IA, sans qu'aucune donnée biométrique ne quitte son appareil.
          </p>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="cta-section">
        <h2>Prêt à ne plus rater aucun souvenir&nbsp;?</h2>
        <p>Rejoignez un événement ou créez votre galerie dès aujourd'hui.</p>
        <button onClick={onStart} className="hero-btn-primary" id="cta-bottom-btn" style={{ margin: '0 auto' }}>
          Commencer gratuitement <ArrowRight size={14} />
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
