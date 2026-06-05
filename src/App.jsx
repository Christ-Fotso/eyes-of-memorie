import React, { useState, useEffect } from 'react';
import { Camera, Search, Settings, Users, Sparkles, Home, LogOut, ArrowLeft, Heart, Gift, GlassWater, Landmark, Menu, Info, FileText, Shield } from 'lucide-react';
import { useUser, useAuth, AuthenticateWithRedirectCallback, UserButton } from '@clerk/clerk-react';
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
  const [showAuth, setShowAuth] = useState(false);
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
        if (!currentUser || currentUser.id !== user.id) {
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
    setShowAuth(false);
  };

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

  if (window.location.pathname === '/privacy') {
    return <PrivacyPolicy onBack={() => window.location.href = '/'} />;
  }

  if (window.location.pathname === '/terms') {
    return <TermsOfService onBack={() => window.location.href = '/'} />;
  }


  if (window.location.pathname === '/about') {
    return <AboutUs onBack={() => window.location.href = '/'} />;
  }

  return (
    <div className="app-container">
      {/* Background glowing atmospheres */}
      <div className="glowing-bg-orbs">
        <div className="orb orb-1"></div>
        <div className="orb orb-2"></div>
      </div>

      {/* 1. Navbar: Displayed only when user is logged in */}
      {currentUser && (
        <nav className="navbar">
          <div className="brand" onClick={() => {
            if (currentUser.isAnonymous) {
              handleLogout();
            } else {
              setActiveEvent(null); 
              setConfigEvent(null);
            }
          }}>
            <div className="brand-logo" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              <img src="/logo.png" alt="Eyes of Memorie" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            <span className="brand-name">Eyes of Memorie</span>
          </div>

          {/* If inside an active event, display tabs for that event */}
          {activeEvent ? (
            currentUser.isAnonymous ? (
              <div className="nav-links">
                <button className="nav-btn active">
                  <Camera size={16} /> <span>Galerie globale</span>
                </button>
                <button className="nav-btn" onClick={handleLogout}>
                  <LogOut size={16} /> <span>Se connecter / S'inscrire</span>
                </button>
              </div>
            ) : (
              <div className="nav-links">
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

                {/* Organizer tab: Show only to the event creator */}
                {activeEvent.creatorId === currentUser.id && (
                  <button 
                    className={`nav-btn ${activeTab === 'organizer' ? 'active' : ''}`}
                    onClick={() => setActiveTab('organizer')}
                  >
                    <Settings size={16} /> <span>Organisateur</span>
                  </button>
                )}
              </div>
            )
          ) : (
            // Default global links
            <div className="nav-links" style={{ gap: '1rem' }}>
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
              
              <UserButton 
                appearance={{
                  elements: {
                    userButtonAvatarBox: { width: '36px', height: '36px' },
                    userButtonPopoverCard: { borderRadius: '1rem', border: '1px solid var(--glass-border)' }
                  }
                }}
              />
            </div>
          )}
        </nav>
      )}

      {/* 2. Main Content */}
      <main className="main-content">
        {!currentUser ? (
          /* Landing Page or Auth Screen when not logged in */
          !showAuth ? (
            <LandingPage onStart={() => setShowAuth(true)} onLoginClick={() => setShowAuth(true)} />
          ) : (
            <AuthScreen onLoginSuccess={setCurrentUser} onBack={() => setShowAuth(false)} />
          )
        ) : configEvent ? (
          /* Facial & Profile Configuration for newly joined event */
          <JoinEventConfig 
            currentUser={currentUser}
            event={configEvent}
            modelsLoaded={modelsLoaded}
            onConfigSuccess={() => {
              // Go to event workspace once configured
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
          <div className="animate-fade-in">
            {/* Short Event Header Banner */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '1rem' }}>
              <div className="brand-logo" style={{ width: '36px', height: '36px', borderRadius: '10px', flexShrink: 0 }}>
                {getEventIcon(activeEvent.type)}
              </div>
              <div>
                <h2 style={{ fontSize: '1.35rem', margin: 0 }}>{activeEvent.name}</h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Le {new Date(activeEvent.date).toLocaleDateString()} • Code de ralliement : <strong>{activeEvent.code}</strong>
                </p>
              </div>
            </div>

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
              <OrganizerPortal event={activeEvent} currentUser={currentUser} />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
