import React from 'react';
import { Sparkles, Camera, Users, Shield, ArrowRight, Heart, Gift, GlassWater, ChevronRight } from 'lucide-react';

export default function LandingPage({ onStart, onLoginClick }) {
  return (
    <div className="landing-container animate-fade-in" style={{ color: 'var(--text-main)', paddingBottom: '4rem' }}>
      
      {/* Header / Top Navigation */}
      <header style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '1.5rem 2rem',
        borderBottom: '1px solid var(--glass-border)',
        backdropFilter: 'blur(10px)',
        position: 'sticky',
        top: 0,
        zIndex: 100,
        background: 'rgba(7, 5, 15, 0.7)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
          <div className="brand-logo" style={{ width: '36px', height: '36px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            <img src="/logo.png" alt="Eyes of Memorie" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
          <span className="brand-name" style={{ fontSize: '1.25rem', fontWeight: 700, letterSpacing: '0.5px' }}>Eyes of Memorie</span>
        </div>
        
        <nav style={{ display: 'flex', gap: '2rem', alignItems: 'center' }} className="landing-nav">
          <a href="#features" style={{ color: 'var(--text-muted)', textDecoration: 'none', fontSize: '0.9rem', fontWeight: 500 }} className="hover-text-white">Fonctionnalités</a>
          <a href="#about" style={{ color: 'var(--text-muted)', textDecoration: 'none', fontSize: '0.9rem', fontWeight: 500 }} className="hover-text-white">À propos</a>
          <button 
            onClick={onLoginClick} 
            className="btn btn-secondary" 
            style={{ padding: '0.5rem 1.25rem', fontSize: '0.85rem' }}
          >
            Se connecter
          </button>
        </nav>
      </header>

      {/* Hero Section */}
      <section style={{
        textAlign: 'center',
        padding: '5rem 1.5rem 4rem 1.5rem',
        position: 'relative',
        overflow: 'hidden',
        maxWidth: '800px',
        margin: '0 auto'
      }}>
        <div style={{
          position: 'absolute',
          top: '20%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '300px',
          height: '300px',
          background: 'radial-gradient(circle, rgba(139, 92, 246, 0.15) 0%, transparent 70%)',
          filter: 'blur(40px)',
          zIndex: -1
        }}></div>

        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          background: 'rgba(139, 92, 246, 0.1)',
          border: '1px solid rgba(139, 92, 246, 0.2)',
          borderRadius: '30px',
          padding: '0.4rem 1rem',
          fontSize: '0.8rem',
          fontWeight: 600,
          color: '#c084fc',
          marginBottom: '2rem'
        }}>
          <Sparkles size={14} /> Reconnaissance Faciale IA Locale
        </div>

        <h1 style={{
          fontSize: 'clamp(2.25rem, 6vw, 3.5rem)',
          fontWeight: 800,
          lineHeight: 1.15,
          letterSpacing: '-1px',
          marginBottom: '1.5rem',
          background: 'linear-gradient(135deg, #fff 30%, var(--text-muted) 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          Chaque visage raconte une histoire.<br />
          Retrouvez vos souvenirs en un regard.
        </h1>

        <p style={{
          color: 'var(--text-muted)',
          fontSize: 'clamp(1rem, 2.5vw, 1.2rem)',
          lineHeight: 1.6,
          maxWidth: '600px',
          margin: '0 auto 2.5rem auto'
        }}>
          Eyes of Memorie est une galerie photo collaborative intelligente. Rejoignez un événement, partagez vos clichés et laissez notre IA locale retrouver instantanément toutes les photos où vous apparaissez.
        </p>

        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button onClick={onStart} className="btn" style={{ padding: '0.9rem 2rem', fontSize: '1rem', boxShadow: '0 4px 20px rgba(139, 92, 246, 0.4)' }}>
            Commencer maintenant <ArrowRight size={18} />
          </button>
          <a href="#features" className="btn btn-secondary" style={{ padding: '0.9rem 2rem', fontSize: '1rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>
            Découvrir
          </a>
        </div>
      </section>

      {/* Decorative Mockup Section */}
      <section style={{ padding: '0 1.5rem 4rem 1.5rem', maxWidth: '1000px', margin: '0 auto' }}>
        <div className="glass-card" style={{
          borderRadius: '20px',
          padding: '1.5rem',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.5)',
          overflow: 'hidden',
          background: 'rgba(15, 10, 30, 0.4)'
        }}>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#ef4444' }}></span>
            <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#f59e0b' }}></span>
            <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#10b981' }}></span>
          </div>
          
          <div style={{
            background: 'rgba(7, 5, 15, 0.8)',
            borderRadius: '12px',
            padding: '2rem',
            textAlign: 'center',
            minHeight: '260px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            border: '1px solid rgba(255, 255, 255, 0.03)'
          }}>
            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(236, 72, 153, 0.1)', padding: '0.6rem 1.2rem', borderRadius: '10px', border: '1px solid rgba(236, 72, 153, 0.2)' }}>
                <Heart size={18} className="text-accent" /> <span>Mariage de Sophie & Pierre</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(6, 182, 212, 0.1)', padding: '0.6rem 1.2rem', borderRadius: '10px', border: '1px solid rgba(6, 182, 212, 0.2)' }}>
                <Gift size={18} className="text-secondary" /> <span>30 ans de Thomas</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(139, 92, 246, 0.1)', padding: '0.6rem 1.2rem', borderRadius: '10px', border: '1px solid rgba(139, 92, 246, 0.2)' }}>
                <GlassWater size={18} className="text-primary" /> <span>Soirée d'entreprise</span>
              </div>
            </div>
            
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', maxWidth: '500px', margin: '0 auto' }}>
              L'organisateur génère un code unique. Les participants scannent ou rejoignent l'album, et toutes les photos prises lors de la soirée sont automatiquement triées pour chaque invité.
            </p>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" style={{
        padding: '5rem 1.5rem',
        maxWidth: '1000px',
        margin: '0 auto',
        borderTop: '1px solid var(--glass-border)'
      }}>
        <div style={{ textAlign: 'center', marginBottom: '4rem' }}>
          <h2 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '0.75rem' }}>Fonctionnalités Clés</h2>
          <p style={{ color: 'var(--text-muted)', maxWidth: '500px', margin: '0 auto' }}>Découvrez comment notre technologie simplifie le partage et la récupération de vos photos.</p>
        </div>

        <div className="portals-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem' }}>
          {/* Feature 1 */}
          <div className="glass-card portal-card" style={{ padding: '2rem', textAlign: 'left' }}>
            <div className="brand-logo" style={{ width: '48px', height: '48px', borderRadius: '12px', marginBottom: '1.5rem', background: 'rgba(139, 92, 246, 0.15)', color: 'var(--color-primary)' }}>
              <Camera size={22} />
            </div>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>Reconnaissance IA Locale</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: '1.5' }}>
              Notre intelligence artificielle s'exécute directement dans votre navigateur. Vos visages ne sont jamais envoyés à des serveurs tiers ou des géants du cloud.
            </p>
          </div>

          {/* Feature 2 */}
          <div className="glass-card portal-card" style={{ padding: '2rem', textAlign: 'left' }}>
            <div className="brand-logo" style={{ width: '48px', height: '48px', borderRadius: '12px', marginBottom: '1.5rem', background: 'rgba(6, 182, 212, 0.15)', color: 'var(--color-secondary)' }}>
              <Users size={22} />
            </div>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>Partage Collaboratif</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: '1.5' }}>
              Chaque invité peut devenir contributeur et téléverser ses propres clichés. Fini le partage fastidieux des photos sur plusieurs groupes de messagerie.
            </p>
          </div>

          {/* Feature 3 */}
          <div className="glass-card portal-card" style={{ padding: '2rem', textAlign: 'left' }}>
            <div className="brand-logo" style={{ width: '48px', height: '48px', borderRadius: '12px', marginBottom: '1.5rem', background: 'rgba(236, 72, 153, 0.15)', color: 'var(--color-accent)' }}>
              <Shield size={22} />
            </div>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>Respect de la Vie Privée</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: '1.5' }}>
              Activez ou désactivez l'option "Identifiable par autrui". Si vous choisissez de rester discret, les autres invités ne pourront pas rechercher votre profil.
            </p>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" style={{
        padding: '5rem 1.5rem',
        maxWidth: '800px',
        margin: '0 auto',
        borderTop: '1px solid var(--glass-border)',
        textAlign: 'center'
      }}>
        <h2 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '1.5rem' }}>À propos de Eyes of Memorie</h2>
        <div className="glass-card" style={{ padding: '2.5rem', textAlign: 'left', lineHeight: '1.7' }}>
          <p style={{ marginBottom: '1.25rem' }}>
            <strong>Eyes of Memorie</strong> est né d'un constat simple : lors d'un grand événement (mariage, fête de famille, anniversaire), des centaines de superbes photos sont prises par les invités, mais finissent souvent oubliées dans les téléphones sans jamais être partagées avec les personnes concernées.
          </p>
          <p style={{ marginBottom: '1.25rem' }}>
            Notre solution permet à l'organisateur de créer un album photo partagé en ligne en quelques clics. Grâce à l'intégration des modèles de réseaux neuronaux locaux dans le navigateur, chaque participant peut simplement uploader une photo de son visage (ou selfie) pour retrouver instantanément tous les clichés de l'événement où il figure.
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
            Le projet est pensé pour allier la puissance de la détection faciale moderne à une politique stricte de confidentialité des données personnelles.
          </p>
        </div>
      </section>

      {/* CTA Section */}
      <section style={{
        textAlign: 'center',
        padding: '4rem 1.5rem',
        maxWidth: '600px',
        margin: '0 auto'
      }}>
        <h2 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '1rem' }}>Prêt à capturer vos souvenirs ?</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>Rejoignez un événement ou commencez à créer vos propres galeries intelligentes dès aujourd'hui.</p>
        <button onClick={onStart} className="btn" style={{ padding: '1rem 2.5rem', fontSize: '1.05rem', margin: '0 auto', display: 'inline-flex', alignItems: 'center', gap: '0.6rem' }}>
          Créer un compte ou Se connecter <ChevronRight size={18} />
        </button>
      </section>

      {/* Footer */}
      <footer style={{
        textAlign: 'center',
        marginTop: '4rem',
        paddingTop: '2rem',
        borderTop: '1px solid var(--glass-border)',
        color: 'var(--text-muted)',
        fontSize: '0.85rem'
      }}>
        <p>&copy; 2026 Eyes of Memorie. Tous droits réservés.</p>
        <p style={{ marginTop: '0.5rem', opacity: 0.7 }}>Reconnaissance faciale sécurisée propulsée par IA locale.</p>
      </footer>

    </div>
  );
}
