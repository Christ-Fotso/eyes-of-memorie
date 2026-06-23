import React, { useState, useEffect } from 'react';
import { Camera, Search, Settings, Users, User, Sparkles, Home, LogOut, ArrowLeft, Heart, Gift, GlassWater, Landmark, Menu, Info, FileText, Shield, Share2, X, Copy, Check, Link, CreditCard, Diamond, Crown } from 'lucide-react';
import { ClerkProvider, useUser, useAuth, AuthenticateWithRedirectCallback, UserButton } from '@clerk/clerk-react';
import { loadModels } from './utils/faceApi';
import AuthScreen from './components/AuthScreen';
import EventSelector from './components/EventSelector';
import JoinEventConfig from './components/JoinEventConfig';
import GuestPortal from './components/GuestPortal';
import GuestLookup from './components/GuestLookup';
import ContributorsList from './components/ContributorsList';
import OrganizerPortal from './components/OrganizerPortal';
import LandingPage from './components/LandingPage';
import AboutUs from './components/AboutUs';
import PrivacyPolicy from './components/PrivacyPolicy';
import TermsOfService from './components/TermsOfService';
import NotFound from './components/NotFound';
import PremiumPlans from './components/PremiumPlans';
import SubscriptionManager from './components/SubscriptionManager';
import AdminDashboard from './components/AdminDashboard';
import InstallPrompt from './components/InstallPrompt';
import SignInPage from './components/SignInPage';
import SignUpPage from './components/SignUpPage';

const Redirect = ({ to }) => {
  useEffect(() => {
    window.location.replace(to);
  }, [to]);
  return null;
};

// Auto-reload when a new Service Worker takes control (fixes stale cache for all users)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    window.location.reload();
  });
}

export default function App() {
  const { user, isLoaded: isUserLoaded, isSignedIn } = useUser();
  const { signOut } = useAuth();

  // Global App States
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [loadingError, setLoadingError] = useState(null);
  
  // Authentication
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('currentUser');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });
  const [showMenu, setShowMenu] = useState(false);
  
  // Event Session
  const [activeEvent, setActiveEvent] = useState(() => {
    try {
      const saved = localStorage.getItem('activeEvent');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });
  const [configEvent, setConfigEvent] = useState(null); // event currently being joined/configured
  
  // Event Workspace Tabs
  const [activeTab, setActiveTab] = useState('gallery'); // gallery, lookup, contributors, organizer
  const [eventUserStatus, setEventUserStatus] = useState(null); // member details for active event

  // Invitation Link States & Effects
  const [inviteCode, setInviteCode] = useState(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('invite');
    if (code) {
      const parsedCode = code.trim().toUpperCase();
      setInviteCode(parsedCode);
      localStorage.setItem('pending_event_invite', parsedCode);
    } else {
      const pendingCode = localStorage.getItem('pending_event_invite');
      if (pendingCode) {
        setInviteCode(pendingCode);
      }
    }
  }, []);

  useEffect(() => {
    if (inviteCode && currentUser && !currentUser.isAnonymous) {
      // Auto-join the event if user is logged in
      async function autoJoin() {
        try {
          const res = await fetch('/api/events/join', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              code: inviteCode,
              userId: currentUser.id
            })
          });
          const data = await res.json();
          if (res.ok && data.success) {
            // Clean query param to avoid infinite loops
            const url = new URL(window.location.href);
            url.searchParams.delete('invite');
            window.history.replaceState({}, '', url.pathname + url.search);
            setInviteCode(null);
            localStorage.removeItem('pending_event_invite');

            if (!data.configured) {
              setConfigEvent(data.event);
            } else {
              setActiveEvent(data.event);
            }
          }
        } catch (err) {
          console.error('Error auto-joining event from invite link:', err);
        }
      }
      autoJoin();
    }
  }, [inviteCode, currentUser]);

  const handleCopyInviteLink = () => {
    if (!activeEvent) return;
    const inviteUrl = `${window.location.origin}?invite=${activeEvent.code}`;
    navigator.clipboard.writeText(inviteUrl).then(() => {
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2500);
    });
  };

  const handleNativeShare = async () => {
    if (!activeEvent) return;
    const inviteUrl = `${window.location.origin}?invite=${activeEvent.code}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Rejoins la galerie : ${activeEvent.name}`,
          text: `Tu es invité(e) à rejoindre la galerie photo "${activeEvent.name}" sur Eyes of Memorie !`,
          url: inviteUrl,
        });
      } catch (err) {
        if (err.name !== 'AbortError') console.error('Share error:', err);
      }
    } else {
      handleCopyInviteLink();
    }
  };

  // Dynamic SEO metadata updates (dynamic title & description updates for SPA routing)
  useEffect(() => {
    const path = window.location.pathname;
    let title = "Eyes of Memorie - Galerie Faciale Collaborative";
    let description = "Eyes of Memorie - Partagez et trouvez vos photos d'événements et de mariages grâce à la reconnaissance faciale instantanée 100% locale.";

    if (path === '/about') {
      title = "À propos de nous - Eyes of Memorie";
      description = "Découvrez l'histoire de Eyes of Memorie, notre mission d'IA 100% locale de reconnaissance faciale pour vos événements et mariages.";
    } else if (path === '/privacy') {
      title = "Politique de Confidentialité - Eyes of Memorie";
      description = "Consultez notre politique de confidentialité. Vos données biométriques et photos privées sont protégées localement sur votre appareil.";
    } else if (path === '/terms') {
      title = "Conditions d'Utilisation - Eyes of Memorie";
      description = "Lisez les conditions d'utilisation de notre plateforme de partage de photos par reconnaissance faciale locale.";
    }

    document.title = title;
    
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) descMeta.setAttribute('content', description);
    
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', title);
    
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', description);

    const twitterTitle = document.querySelector('meta[name="twitter:title"]');
    if (twitterTitle) twitterTitle.setAttribute('content', title);

    const twitterDesc = document.querySelector('meta[name="twitter:description"]');
    if (twitterDesc) twitterDesc.setAttribute('content', description);
  }, []);

  // Synchronize authentication and event states with localStorage
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('currentUser', JSON.stringify(currentUser));
      if (currentUser.isAnonymous && currentUser.anonymousEvent && (!activeEvent || activeEvent.id !== currentUser.anonymousEvent.id)) {
        setActiveEvent(currentUser.anonymousEvent);
      }
    } else {
      localStorage.removeItem('currentUser');
    }
  }, [currentUser]);

  useEffect(() => {
    if (activeEvent) {
      localStorage.setItem('activeEvent', JSON.stringify(activeEvent));
    } else {
      localStorage.removeItem('activeEvent');
    }
  }, [activeEvent]);

  // Synchroniser l'utilisateur Clerk avec la base de données locale
  useEffect(() => {
    async function syncClerkUser() {
      if (isSignedIn && user) {
        if (!currentUser || currentUser.id !== user.id || currentUser.plan === undefined) {
          try {
            const email = user.primaryEmailAddress?.emailAddress || '';
            const name = user.fullName || '';
            const username = user.username || email.split('@')[0] || `user_${user.id}`;
            
            const response = await fetch('/api/auth/clerk-sync', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                id: user.id,
                username,
                email,
                name
              })
            });
            const data = await response.json();
            if (data.success) {
              setCurrentUser(data.user);
            }
          } catch (error) {
            console.error('Clerk synchronization failed:', error);
          }
        }
      }
    }
    if (isUserLoaded) {
      syncClerkUser();
    }
  }, [isSignedIn, user, isUserLoaded, currentUser]);

  const fetchEventUserStatus = async () => {
    try {
      const res = await fetch(`/api/events/${activeEvent.id}/members`);
      const data = await res.json();
      if (data.success) {
        // Find if current user is a configured member
        const member = data.members.find(m => m.userId === currentUser.id);
        if (member) {
          setEventUserStatus(member);
        } else if (activeEvent.creatorId === currentUser.id) {
          // If creator but not in list yet (e.g. initial setup)
          setEventUserStatus({
            userId: currentUser.id,
            name: 'Organisateur',
            role: 'Créateur',
            isContributor: true,
            selfiePath: '/uploads/selfies/default.jpg'
          });
        }
      }
    } catch (err) {
      console.error('Error fetching event user status:', err);
    }
  };

  const handleLogout = async () => {
    if (currentUser?.isClerk) {
      try {
        await signOut();
      } catch (err) {
        console.error("Clerk signout error:", err);
      }
    }
    setCurrentUser(null);
    setActiveEvent(null);
    setConfigEvent(null);
    setActiveTab('gallery');
  };

  // Déconnexion locale si l'utilisateur s'est déconnecté de Clerk
  useEffect(() => {
    if (isUserLoaded && !isSignedIn && currentUser?.isClerk) {
      handleLogout();
    }
  }, [isUserLoaded, isSignedIn, currentUser]);

  // Initialize face-api models
  useEffect(() => {
    async function init() {
      try {
        await loadModels();
        setModelsLoaded(true);
      } catch (err) {
        console.error('Failed to load face-api models:', err);
        setLoadingError(`Impossible de charger les modèles IA de reconnaissance faciale. Détail : ${err.message || err}. Veuillez vérifier que les poids sont présents dans /public/models/ et que la console ne contient pas d'erreurs réseau.`);
      }
    }
    init();
  }, []);

  // Fetch user membership status when activeEvent changes
  useEffect(() => {
    if (activeEvent && currentUser && !currentUser.isAnonymous) {
      fetchEventUserStatus();
    } else {
      setEventUserStatus(null);
    }
  }, [activeEvent, currentUser]);



  const getEventIcon = (type) => {
    switch (type) {
      case 'Mariage': return <Heart size={18} className="text-accent" />;
      case 'Anniversaire': return <Gift size={18} className="text-secondary" />;
      case 'Soirée': return <GlassWater size={18} className="text-primary" />;
      default: return <Landmark size={18} className="text-muted" />;
    }
  };

  if (window.location.pathname === '/sso-callback') {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', flexDirection: 'column', gap: '1.5rem', background: 'var(--bg-main)' }}>
        <div className="brand-logo" style={{ width: '80px', height: '80px' }}>
          <img src="/logo.png" alt="Loading" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1.1rem' }}>Connexion sécurisée en cours...</p>
        <AuthenticateWithRedirectCallback signInForceRedirectUrl="/" signUpForceRedirectUrl="/" signInFallbackRedirectUrl="/" signUpFallbackRedirectUrl="/" />
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* Background glowing atmospheres */}
      <div className="glowing-bg-orbs">
        <div className="orb orb-1"></div>
        <div className="orb orb-2"></div>
      </div>

      {/* 1. Global Navbar */}
      <nav className="navbar">
        <div className="brand" onClick={() => {
          if (currentUser) {
            if (currentUser.isAnonymous) {
              handleLogout();
            } else {
              setActiveEvent(null); 
              setConfigEvent(null);
              if (window.location.pathname !== '/') {
                window.location.href = '/';
              }
            }
          } else {
            window.location.href = '/';
          }
        }}>
          <div className="brand-logo" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            <img src="/logo.png" alt="Eyes of Memorie" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
          <span className="brand-name">Eyes of Memorie</span>
        </div>

        <div className="nav-links" style={{ gap: '0.75rem', alignItems: 'center' }}>
          {currentUser ? (
            // Authenticated Navbar Links
            <>
              {(activeEvent && window.location.pathname === '/') ? (
                currentUser.isAnonymous ? (
                  <button className="nav-btn active">
                    <Camera size={16} /> <span>Galerie globale</span>
                  </button>
                ) : (
                  <>
                    <button 
                      className="nav-btn"
                      onClick={() => { setActiveEvent(null); setActiveTab('gallery'); }}
                      title="Retour aux événements"
                    >
                      <ArrowLeft size={16} /> <span>Événements</span>
                    </button>

                    <button 
                      className={`nav-btn ${activeTab === 'gallery' ? 'active' : ''}`}
                      onClick={() => setActiveTab('gallery')}
                    >
                      <Camera size={16} /> <span>Ma Galerie</span>
                    </button>
                    
                    <button 
                      className={`nav-btn ${activeTab === 'lookup' ? 'active' : ''}`}
                      onClick={() => setActiveTab('lookup')}
                    >
                      <Search size={16} /> <span>Qui est-ce ?</span>
                    </button>

                    <button 
                      className={`nav-btn ${activeTab === 'contributors' ? 'active' : ''}`}
                      onClick={() => setActiveTab('contributors')}
                    >
                      <Users size={16} /> <span>Contributeurs</span>
                    </button>

                    {activeEvent.creatorId === currentUser.id && (
                      <button 
                        className={`nav-btn ${activeTab === 'organizer' ? 'active' : ''}`}
                        onClick={() => setActiveTab('organizer')}
                      >
                        <Settings size={16} /> <span>Organisateur</span>
                      </button>
                    )}
                  </>
                )
              ) : (
                // Default global menu for logged in user (outside active event or on subpages)
                <div className="dropdown-container">
                  <button 
                    className="nav-btn" 
                    onClick={() => setShowMenu(!showMenu)}
                    style={{ background: showMenu ? 'var(--bg-elevated)' : 'transparent' }}
                  >
                    <Menu size={20} /> <span>Menu</span>
                  </button>
                  {showMenu && (
                    <div className="dropdown-menu">
                      {currentUser && (currentUser.role === 'admin' || currentUser.email === 'fotsoarole@yahoo.com') && (
                        <button className="dropdown-item" onClick={() => window.location.href = '/admin'}>
                          <Shield size={16} className="text-secondary" /> Administration
                        </button>
                      )}
                      {!currentUser.isAnonymous && (
                        <button className="dropdown-item" onClick={() => window.location.href = '/subscription'}>
                          <CreditCard size={16} /> Gérer mon compte
                        </button>
                      )}
                      <button className="dropdown-item" onClick={() => window.location.href = '/about'}>
                        <Info size={16} /> À propos de nous
                      </button>
                      <button className="dropdown-item" onClick={() => window.location.href = '/privacy'}>
                        <Shield size={16} /> Confidentialité
                      </button>
                      <button className="dropdown-item" onClick={() => window.location.href = '/terms'}>
                        <FileText size={16} /> Conditions
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Profile user button */}
              {currentUser.isAnonymous ? (
                <button className="nav-btn" onClick={handleLogout} style={{ border: '1px solid var(--glass-border)' }}>
                  <LogOut size={16} /> <span>Déconnexion</span>
                </button>
              ) : (
                <>
                  {(!currentUser.plan || currentUser.plan === 'free') && (
                    <button
                      className="btn-upgrade nav-upgrade-btn"
                      onClick={() => window.location.href = '/premium'}
                    >
                      <Crown size={16} style={{ marginRight: '8px' }} /> <span>Passer Premium</span>
                    </button>
                  )}
                  <UserButton 
                    appearance={{
                      elements: {
                        userButtonAvatarBox: { width: '36px', height: '36px' },
                        userButtonPopoverCard: { borderRadius: '1rem', border: '1px solid var(--glass-border)' }
                      }
                    }}
                  />
                </>
              )}
            </>
          ) : (
            // Public / Guest Navbar Links (when user is NOT logged in)
            <>
              <button className={`nav-btn ${window.location.pathname === '/about' ? 'active' : ''}`} onClick={() => window.location.href = '/about'}>
                <Info size={16} /> <span>À propos</span>
              </button>
              <button className={`nav-btn ${window.location.pathname === '/privacy' ? 'active' : ''}`} onClick={() => window.location.href = '/privacy'}>
                <Shield size={16} /> <span>Confidentialité</span>
              </button>
              <button className={`nav-btn ${window.location.pathname === '/terms' ? 'active' : ''}`} onClick={() => window.location.href = '/terms'}>
                <FileText size={16} /> <span>Conditions</span>
              </button>
              <button 
                onClick={() => window.location.href = '/sign-in'} 
                className="profile-login-btn" 
                title="Se connecter"
              >
                <User size={18} />
              </button>
            </>
          )}
        </div>
      </nav>

      {/* 2. Main Content */}
      <main className="main-content">
        {window.location.pathname === '/about' ? (
          <AboutUs onBack={() => window.location.href = '/'} />
        ) : window.location.pathname === '/privacy' ? (
          <PrivacyPolicy onBack={() => window.location.href = '/'} />
        ) : window.location.pathname === '/terms' ? (
          <TermsOfService onBack={() => window.location.href = '/'} />
        ) : window.location.pathname === '/sign-in' ? (
          (currentUser && !currentUser.isAnonymous) ? <Redirect to="/" /> : <SignInPage />
        ) : window.location.pathname === '/sign-up' ? (
          (currentUser && !currentUser.isAnonymous) ? <Redirect to="/" /> : <SignUpPage />
        ) : window.location.pathname === '/sso-callback' ? (
          <AuthenticateWithRedirectCallback signInForceRedirectUrl="/" signUpForceRedirectUrl="/" />
        ) : window.location.pathname === '/subscription' ? (
          (!currentUser || currentUser.isAnonymous) ? (
            <Redirect to="/sign-in" />
          ) : (
            <SubscriptionManager currentUser={currentUser} onBack={() => window.location.href = '/'} onLogout={handleLogout} />
          )
        ) : window.location.pathname === '/admin' ? (
          (!currentUser) ? (
            <Redirect to="/sign-in" />
          ) : (currentUser.role === 'admin' || currentUser.email === 'fotsoarole@yahoo.com' || currentUser.id === 'user_3EsqV4y0XPhXRuCHHIHHQ768trR') ? (
            <AdminDashboard currentUser={currentUser} onBack={() => window.location.href = '/'} />
          ) : (
            <Redirect to="/" />
          )
        ) : window.location.pathname === '/premium' ? (
          (!currentUser || currentUser.isAnonymous) ? (
            <Redirect to="/sign-in" />
          ) : (
            <PremiumPlans 
              currentUser={currentUser} 
              activeEvent={activeEvent} 
              onBack={() => window.history.back()} 
              onUpgradeSuccess={(quotaBytes, newPlan) => {
                if (activeEvent && newPlan.startsWith('event_')) {
                  setActiveEvent(prev => ({
                    ...prev,
                    plan: newPlan,
                    storageQuotaBytes: quotaBytes
                  }));
                } else {
                  setCurrentUser(prev => ({
                    ...prev,
                    plan: newPlan
                  }));
                }
              }}
            />
          )
        ) : window.location.pathname !== '/' ? (
          <NotFound onBack={() => window.location.href = '/'} />
        ) : !currentUser ? (
          /* Landing Page or Auth Screen when not logged in */
          (!inviteCode) ? (
            <LandingPage onStart={() => window.location.href = '/sign-up'} onLoginClick={() => window.location.href = '/sign-in'} />
          ) : (
            <AuthScreen 
              onLoginSuccess={(user) => {
                setCurrentUser(user);
              }} 
              onBack={null} 
              inviteCode={inviteCode}
              onCancelInvite={() => {
                const url = new URL(window.location.href);
                url.searchParams.delete('invite');
                window.history.replaceState({}, '', url.pathname + url.search);
                setInviteCode(null);
              }}
            />
          )
        ) : configEvent ? (
          /* Facial & Profile Configuration for newly joined event */
          <JoinEventConfig 
            currentUser={currentUser}
            event={configEvent}
            modelsLoaded={modelsLoaded}
            onConfigSuccess={() => {
              setActiveEvent(configEvent);
              setConfigEvent(null);
            }}
            onCancel={() => setConfigEvent(null)}
          />
        ) : !activeEvent ? (
          /* Event Selector Dashboard */
          <EventSelector 
            currentUser={currentUser}
            onSelectEvent={setActiveEvent}
            onJoinConfig={setConfigEvent}
            modelsLoaded={modelsLoaded}
          />
        ) : (
          /* Active Event Workspace */
          <div className="animate-fade-in event-workspace">
            {/* Short Event Header Banner */}
            <div className="event-header-banner">
              <div className="event-header-info">
                <div className="event-icon-badge">
                  {getEventIcon(activeEvent.type)}
                </div>
                <div>
                  <h2 className="event-header-title">{activeEvent.name}</h2>
                  <p className="event-header-meta">
                    {new Date(activeEvent.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}
                    <span className="event-code-badge">#{activeEvent.code}</span>
                  </p>
                </div>
              </div>

              {/* Share button - accessible to ALL event members */}
              {activeEvent && currentUser && (
                <button 
                  onClick={() => setShowShareModal(true)}
                  className="btn-share-event"
                  title="Inviter des amis"
                >
                  <Share2 size={15} />
                  <span className="btn-share-text">Inviter</span>
                </button>
              )}
            </div>

            {/* Desktop Tab Navigation (hidden on mobile - uses bottom nav instead) */}
            {!currentUser.isAnonymous && (
              <div className="desktop-tab-nav">
                <button
                  className={`tab-btn ${activeTab === 'gallery' ? 'active' : ''}`}
                  onClick={() => setActiveTab('gallery')}
                >
                  <Camera size={16} /> Ma Galerie
                </button>
                <button
                  className={`tab-btn ${activeTab === 'lookup' ? 'active' : ''}`}
                  onClick={() => setActiveTab('lookup')}
                >
                  <Search size={16} /> Qui est-ce ?
                </button>
                <button
                  className={`tab-btn ${activeTab === 'contributors' ? 'active' : ''}`}
                  onClick={() => setActiveTab('contributors')}
                >
                  <Users size={16} /> Contributeurs
                </button>
                {activeEvent.creatorId === currentUser.id && (
                  <button
                    className={`tab-btn ${activeTab === 'organizer' ? 'active' : ''}`}
                    onClick={() => setActiveTab('organizer')}
                  >
                    <Settings size={16} /> Paramètres
                  </button>
                )}
              </div>
            )}

            {/* Render Workspace Tab */}
            {activeTab === 'gallery' && (
              <GuestPortal 
                currentUser={currentUser}
                event={activeEvent}
                onLogout={handleLogout}
              />
            )}
            {activeTab === 'lookup' && (
              <GuestLookup event={activeEvent} modelsLoaded={modelsLoaded} />
            )}
            {activeTab === 'contributors' && (
              <ContributorsList event={activeEvent} />
            )}
            {activeTab === 'organizer' && activeEvent.creatorId === currentUser.id && (
              <OrganizerPortal event={activeEvent} currentUser={currentUser} onUpdateEvent={setActiveEvent} />
            )}

            {/* Mobile Bottom Navigation Bar */}
            {!currentUser.isAnonymous && (
              <nav className="mobile-bottom-nav">
                <button
                  className={`mobile-nav-item ${activeTab === 'gallery' ? 'active' : ''}`}
                  onClick={() => setActiveTab('gallery')}
                >
                  <Camera size={20} />
                  <span>Galerie</span>
                </button>
                <button
                  className={`mobile-nav-item ${activeTab === 'lookup' ? 'active' : ''}`}
                  onClick={() => setActiveTab('lookup')}
                >
                  <Search size={20} />
                  <span>Recherche</span>
                </button>
                <button
                  className="mobile-nav-item mobile-share-btn"
                  onClick={() => setShowShareModal(true)}
                >
                  <Share2 size={22} />
                  <span>Partager</span>
                </button>
                <button
                  className={`mobile-nav-item ${activeTab === 'contributors' ? 'active' : ''}`}
                  onClick={() => setActiveTab('contributors')}
                >
                  <Users size={20} />
                  <span>Membres</span>
                </button>
                {activeEvent.creatorId === currentUser.id ? (
                  <button
                    className={`mobile-nav-item ${activeTab === 'organizer' ? 'active' : ''}`}
                    onClick={() => setActiveTab('organizer')}
                  >
                    <Settings size={20} />
                    <span>Gérer</span>
                  </button>
                ) : (
                  <button
                    className="mobile-nav-item"
                    onClick={handleLogout}
                  >
                    <LogOut size={20} />
                    <span>Quitter</span>
                  </button>
                )}
              </nav>
            )}
          </div>
        )}

        {/* Share Modal */}
        {showShareModal && activeEvent && (
          <div className="share-modal-overlay" onClick={() => setShowShareModal(false)}>
            <div className="share-modal" onClick={e => e.stopPropagation()}>
              <div className="share-modal-header">
                <div>
                  <h3>Partager l'événement</h3>
                  <p>{activeEvent.name}</p>
                </div>
                <button className="share-modal-close" onClick={() => setShowShareModal(false)}>
                  <X size={20} />
                </button>
              </div>

              <div className="share-modal-body">
                {/* Event Code */}
                <div className="share-info-box">
                  <div className="share-info-label">Code de l'événement</div>
                  <div className="share-code-display">{activeEvent.code}</div>
                  <p className="share-info-hint">Partagez ce code pour que vos amis rejoignent l'événement</p>
                </div>

                {/* Invite Link */}
                <div className="share-link-box">
                  <div className="share-link-url">
                    <Link size={14} />
                    <span>{`${window.location.origin}?invite=${activeEvent.code}`}</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="share-actions">
                  <button
                    className={`share-action-btn ${copiedInvite ? 'copied' : ''}`}
                    onClick={handleCopyInviteLink}
                  >
                    {copiedInvite ? <Check size={18} /> : <Copy size={18} />}
                    <span>{copiedInvite ? 'Copié !' : 'Copier le lien'}</span>
                  </button>

                  {typeof navigator.share === 'function' && (
                    <button
                      className="share-action-btn share-native"
                      onClick={handleNativeShare}
                    >
                      <Share2 size={18} />
                      <span>Partager via...</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
