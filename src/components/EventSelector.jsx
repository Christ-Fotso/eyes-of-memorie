import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, Calendar, Plus, DoorOpen, Image as ImageIcon, Heart, Gift, GlassWater, Landmark, User, Camera, Upload, AlertTriangle, HardDrive, Diamond } from 'lucide-react';
import { detectSingleFaceDescriptor, resizeImageToMax } from '../utils/faceApi';

const isCameraSupported = typeof navigator !== 'undefined' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

export default function EventSelector({ currentUser, onSelectEvent, onJoinConfig, modelsLoaded }) {
  const [createdEvents, setCreatedEvents] = useState([]);
  const [joinedEvents, setJoinedEvents] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [quotaData, setQuotaData] = useState(null); // { plan, storageUsedBytes, storageQuotaBytes, percentUsed }

  // Form States
  const [eventName, setEventName] = useState('');
  const [eventType, setEventType] = useState('Mariage');
  const [eventDate, setEventDate] = useState(new Date().toISOString().split('T')[0]);
  const [eventCodeInput, setEventCodeInput] = useState('');
  const [formError, setFormError] = useState('');
  const [contributorsByDefault, setContributorsByDefault] = useState(false);
  const [addonPlan, setAddonPlan] = useState('');

  // Global Face ID profile states
  const [globalProfile, setGlobalProfile] = useState(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileName, setProfileName] = useState(currentUser.username || '');
  const [profileRole, setProfileRole] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [isIdentifiable, setIsIdentifiable] = useState(true);
  const [authMethod, setAuthMethod] = useState(isCameraSupported ? 'webcam' : 'file');
  const [imageSrc, setImageSrc] = useState(null);
  const [descriptor, setDescriptor] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [webcamStatus, setWebcamStatus] = useState(isCameraSupported ? 'unknown' : 'unsupported');

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const startCamera = async () => {
    try {
      setProfileError('');
      setWebcamStatus('unknown');
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 640 }, 
          height: { ideal: 480 },
          facingMode: 'user' 
        } 
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.playsInline = true;
        videoRef.current.muted = true;
        
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play().catch(e => console.error("Video play failed:", e));
        };
        
        streamRef.current = stream;
        setWebcamStatus('allowed');
      }
    } catch (err) {
      console.error('Error starting camera in global config:', err);
      setWebcamStatus('denied');
      setProfileError('Accès à la caméra refusé ou indisponible. Veuillez importer une photo.');
      setAuthMethod('file');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current || webcamStatus !== 'allowed') return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth || 640;
      canvas.height = videoRef.current.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      ctx.setTransform(1, 0, 0, 1, 0, 0);

      const dataUrl = canvas.toDataURL('image/jpeg');
      setImageSrc(dataUrl);
      stopCamera();
      analyzeFace(dataUrl);
    } catch (err) {
      console.error('Capture error:', err);
      setProfileError('Erreur lors de la capture de l\'image.');
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target.result;
      setImageSrc(dataUrl);
      analyzeFace(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const analyzeFace = async (src) => {
    setIsAnalyzing(true);
    setProfileError('');
    try {
      const img = new Image();
      img.src = src;
      await new Promise((resolve) => {
        img.onload = resolve;
      });

      const resizedCanvas = resizeImageToMax(img, 800);
      const faceData = await detectSingleFaceDescriptor(resizedCanvas);

      if (!faceData) {
        throw new Error('Aucun visage détecté sur la photo. Prenez une photo claire, bien éclairée et de face.');
      }

      setDescriptor(faceData.descriptor);
    } catch (err) {
      console.error(err);
      setProfileError(err.message || 'Erreur d\'analyse faciale.');
      setImageSrc(null);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleResetPhoto = () => {
    setImageSrc(null);
    setDescriptor(null);
    setProfileError('');
  };

  useEffect(() => {
    fetchEvents();
    fetchGlobalProfile();
    if (!currentUser.isAnonymous) fetchQuota();
  }, []);

  const fetchEvents = async () => {
    try {
      const res = await fetch(`/api/events/my-events?userId=${currentUser.id}`);
      const data = await res.json();
      if (data.success) {
        setCreatedEvents(data.created);
        setJoinedEvents(data.joined);
      }
    } catch (err) {
      console.error('Error fetching events:', err);
    }
  };

  const fetchQuota = async () => {
    try {
      const res = await fetch('/api/user/quota', {
        headers: { 'X-User-Id': currentUser.id }
      });
      const data = await res.json();
      if (data.success) setQuotaData(data.quota);
    } catch (err) {
      console.error('Error fetching quota:', err);
    }
  };


  const fetchGlobalProfile = async () => {
    try {
      const res = await fetch(`/api/users/${currentUser.id}/profile`);
      const data = await res.json();
      if (data.success && data.profile) {
        setGlobalProfile(data.profile);
        setProfileName(data.profile.name || currentUser.username);
        setProfileRole(data.profile.role || '');
        setProfileBio(data.profile.bio || '');
        setIsIdentifiable(data.profile.isIdentifiable !== false);
        if (data.profile.selfiePath) {
          setImageSrc(data.profile.selfiePath);
          setDescriptor(data.profile.descriptor);
        }
      }
    } catch (err) {
      console.error('Error fetching global profile:', err);
    }
  };

  useEffect(() => {
    if (!showProfileModal || !isCameraSupported) {
      stopCamera();
      return;
    }

    if (authMethod === 'webcam' && !imageSrc) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => stopCamera();
  }, [authMethod, imageSrc, showProfileModal]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!descriptor || !imageSrc) {
      setProfileError('Veuillez ajouter et analyser votre photo d\'abord.');
      return;
    }

    setIsLoading(true);
    setProfileError('');

    try {
      const res = await fetch(`/api/users/${currentUser.id}/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: profileName || currentUser.username,
          role: profileRole,
          bio: profileBio,
          selfie: imageSrc,
          descriptor,
          isIdentifiable
        })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setGlobalProfile(data.profile);
        setShowProfileModal(false);
      } else {
        setProfileError(data.error || 'Erreur lors de l\'enregistrement.');
      }
    } catch (err) {
      console.error(err);
      setProfileError('Erreur de communication avec le serveur.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    if (!eventName.trim()) return;
    setIsLoading(true);
    setFormError('');

    try {
      const res = await fetch('/api/events/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: eventName,
          type: eventType,
          date: eventDate,
          creatorId: currentUser.id,
          contributorsByDefault: contributorsByDefault
        })
      });
      const data = await res.json();

      if (data.success) {
        if (addonPlan) {
          try {
            const checkoutRes = await fetch('/api/payments/create-checkout-session', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                userId: currentUser.id,
                eventId: data.event.id,
                plan: addonPlan
              })
            });
            const checkoutData = await checkoutRes.json();
            if (checkoutRes.ok && checkoutData.success && checkoutData.url) {
              window.location.href = checkoutData.url;
              return; // Stop execution to allow redirection
            }
          } catch(e) {
            console.error('Error activating addon:', e);
            setFormError('L\'événement a été créé mais le paiement a échoué. Vous pourrez l\'améliorer plus tard.');
            return;
          }
        }
        setShowCreateModal(false);
        setEventName('');
        setAddonPlan('');
        setContributorsByDefault(false);
        fetchEvents();
      } else {
        setFormError(data.error || 'Erreur lors de la création.');
      }
    } catch (err) {
      setFormError('Erreur de communication avec le serveur.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinEvent = async (e) => {
    e.preventDefault();
    if (!eventCodeInput.trim()) return;
    setIsLoading(true);
    setFormError('');

    try {
      const res = await fetch('/api/events/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: eventCodeInput.trim().toUpperCase(),
          userId: currentUser.id
        })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setShowJoinModal(false);
        setEventCodeInput('');
        
        if (!data.configured) {
          // If guest has not configured face yet, redirect to configuration screen
          onJoinConfig(data.event);
        } else {
          // Go straight to event workspace
          onSelectEvent(data.event);
        }
      } else {
        setFormError(data.error || 'Code d\'événement invalide.');
      }
    } catch (err) {
      setFormError('Erreur lors de la connexion à l\'événement.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectEvent = async (event) => {
    if (event.creatorId === currentUser.id) {
      onSelectEvent(event);
      return;
    }

    try {
      setIsLoading(true);
      const res = await fetch(`/api/events/${event.id}/members`);
      const data = await res.json();
      if (data.success) {
        const member = data.members.find(m => m.userId === currentUser.id);
        // If not found in members or selfiePath is not set, force config
        if (!member || !member.selfiePath) {
          onJoinConfig(event);
        } else {
          onSelectEvent(event);
        }
      } else {
        onSelectEvent(event);
      }
    } catch (err) {
      console.error('Error checking membership config:', err);
      onSelectEvent(event);
    } finally {
      setIsLoading(false);
    }
  };

  const getEventIcon = (type) => {
    switch (type) {
      case 'Mariage': return <Heart size={20} className="text-accent" />;
      case 'Anniversaire': return <Gift size={20} className="text-secondary" />;
      case 'Soirée': return <GlassWater size={20} className="text-primary" />;
      default: return <Landmark size={20} className="text-muted" />;
    }
  };

  return (
    <div className="event-selector-container animate-fade-in" style={{ padding: '1rem 0' }}>
      
      {/* Title Area */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2.5rem', background: 'linear-gradient(135deg, var(--text-primary) 30%, #c084fc 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Vos Événements
          </h1>
          <p style={{ color: 'var(--text-muted)' }}>Créez ou rejoignez un événement pour retrouver toutes vos photos.</p>
        </div>
        <div className="dashboard-actions">
          <button className="btn btn-secondary" onClick={() => setShowProfileModal(true)}>
            <User size={16} /> Mon Profil Face ID
          </button>
          <button className="btn btn-secondary" onClick={() => setShowJoinModal(true)}>
            <DoorOpen size={16} /> Rejoindre par Code
          </button>
          <button className="btn" onClick={() => setShowCreateModal(true)}>
            <Plus size={16} /> Créer un Événement
          </button>
        </div>
      </div>

      {/* Plan badge + quota gauge (non-anonymous users) */}
      {quotaData && (
        <div className="quota-dashboard-bar glass-card" style={{ marginBottom: '1.5rem', padding: '0.9rem 1.25rem' }}>
          <div className="quota-bar-left">
            <HardDrive size={16} />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>Stockage</span>
                <span className={`plan-badge plan-badge--${quotaData.plan}`}>
                  {quotaData.plan === 'free'    && 'Gratuit'}
                  {quotaData.plan === 'starter' && 'Starter'}
                  {quotaData.plan === 'pro'     && 'Pro'}
                  {!['free','starter','pro'].includes(quotaData.plan) && quotaData.plan}
                </span>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                {(quotaData.storageUsedBytes / 1e9).toFixed(1)} GB utilisé{' '}
                / {(quotaData.storageQuotaBytes / 1e9).toFixed(0)} GB
                {quotaData.percentUsed >= 90 && (
                  <span style={{ color: '#ef4444', marginLeft: '0.5rem', fontWeight: 700 }}>⚠ Quota presque plein</span>
                )}
              </div>
            </div>
          </div>
          <div className="quota-bar-right">
            <div className="storage-gauge-track" style={{ width: '140px' }}>
              <div
                className={`storage-gauge-fill ${
                  quotaData.percentUsed < 70  ? 'safe'
                  : quotaData.percentUsed < 90 ? 'warning'
                  : 'danger'
                }`}
                style={{ width: `${quotaData.percentUsed}%` }}
              />
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', minWidth: '34px', textAlign: 'right' }}>
              {quotaData.percentUsed}%
            </span>
            {quotaData.plan === 'free' && (
              <button
                className="btn-upgrade"
                onClick={() => window.location.href = '/premium'}
              >
                Passer Premium
              </button>
            )}
          </div>
        </div>
      )}

      {/* Global Face ID Alert Banner */}
      {globalProfile === null || !globalProfile.selfiePath ? (
        <div className="ai-status-bar" style={{ background: 'rgba(192, 132, 252, 0.1)', borderColor: 'rgba(192, 132, 252, 0.25)', marginBottom: '2.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem', borderRadius: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Sparkles className="text-secondary" size={20} />
            <div style={{ textAlign: 'left' }}>
              <strong style={{ color: '#c084fc' }}>Configurez votre Face ID global !</strong>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                Enregistrez votre visage une seule fois pour être automatiquement reconnu et retrouver vos photos dès que vous rejoignez un événement.
              </p>
            </div>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => setShowProfileModal(true)}>
            Enregistrer mon visage
          </button>
        </div>
      ) : null}

      {/* Created Events Section */}
      <h2 style={{ fontSize: '1.5rem', marginBottom: '1.25rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.5rem' }}>
        Événements que vous organisez ({createdEvents.length})
      </h2>
      {createdEvents.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '3rem 2rem', color: 'var(--text-muted)', marginBottom: '2.5rem' }}>
          <Calendar size={36} style={{ marginBottom: '1rem', opacity: 0.4 }} />
          <h3>Aucun événement organisé</h3>
          <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>Cliquez sur "Créer un Événement" pour planifier votre fête ou mariage.</p>
        </div>
      ) : (
        <div className="portals-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', marginBottom: '2.5rem' }}>
          {createdEvents.map(event => (
            <div 
              key={event.id} 
              className="glass-card portal-card" 
              style={{ padding: '1.75rem', cursor: 'pointer', textAlign: 'left', alignItems: 'stretch' }}
              onClick={() => handleSelectEvent(event)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                <div className="brand-logo" style={{ width: '36px', height: '36px', borderRadius: '10px' }}>
                  {getEventIcon(event.type)}
                </div>
                <span 
                  style={{
                    fontSize: '0.75rem',
                    background: 'rgba(139, 92, 246, 0.15)',
                    color: '#c084fc',
                    padding: '0.2rem 0.5rem',
                    borderRadius: '20px',
                    fontWeight: 600
                  }}
                >
                  Code : {event.code}
                </span>
              </div>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>{event.name}</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: 'auto' }}>
                <Calendar size={14} /> Le {new Date(event.date).toLocaleDateString()}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Joined Events Section */}
      <h2 style={{ fontSize: '1.5rem', marginBottom: '1.25rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.5rem' }}>
        Événements rejoints ({joinedEvents.length})
      </h2>
      {joinedEvents.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '3rem 2rem', color: 'var(--text-muted)' }}>
          <DoorOpen size={36} style={{ marginBottom: '1rem', opacity: 0.4 }} />
          <h3>Aucun événement rejoint</h3>
          <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>Entrez un code partagé pour rejoindre l'album d'un ami.</p>
        </div>
      ) : (
        <div className="portals-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
          {joinedEvents.map(event => (
            <div 
              key={event.id} 
              className="glass-card portal-card" 
              style={{ padding: '1.75rem', cursor: 'pointer', textAlign: 'left', alignItems: 'stretch' }}
              onClick={() => handleSelectEvent(event)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                <div className="brand-logo" style={{ width: '36px', height: '36px', borderRadius: '10px' }}>
                  {getEventIcon(event.type)}
                </div>
                <span 
                  style={{
                    fontSize: '0.75rem',
                    background: 'rgba(6, 182, 212, 0.15)',
                    color: '#22d3ee',
                    padding: '0.2rem 0.5rem',
                    borderRadius: '20px',
                    fontWeight: 600
                  }}
                >
                  Invité
                </span>
              </div>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>{event.name}</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: 'auto' }}>
                <Calendar size={14} /> Le {new Date(event.date).toLocaleDateString()}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* CREATE EVENT MODAL */}
      {showCreateModal && (
        <div className="lightbox-modal animate-fade-in" style={{ background: 'rgba(255, 255, 255, 0.6)', backdropFilter: 'blur(8px)' }} onClick={() => setShowCreateModal(false)}>
          <div className="glass-card" style={{ width: '100%', maxWidth: '450px', background: 'var(--glass-bg)', padding: '1.5rem', borderRadius: '16px' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: '1.5rem', fontSize: '1.4rem', textAlign: 'center', color: 'var(--text-main)' }}>Créer un Événement</h2>
            <form onSubmit={handleCreateEvent} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-group">
                <label style={{ fontSize: '0.9rem', marginBottom: '0.5rem', display: 'block', color: 'var(--text-muted)' }}>Nom de l'événement</label>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="Ex: Mariage de Julie & Marc"
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label style={{ fontSize: '0.9rem', marginBottom: '0.5rem', display: 'block', color: 'var(--text-muted)' }}>Type d'événement</label>
                <select 
                  className="form-control"
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                >
                  <option value="Mariage">Mariage</option>
                  <option value="Anniversaire">Anniversaire</option>
                  <option value="Soirée">Soirée / Fête</option>
                  <option value="Autre">Autre</option>
                </select>
              </div>

              <div className="form-group">
                <label style={{ fontSize: '0.9rem', marginBottom: '0.5rem', display: 'block', color: 'var(--text-muted)' }}>Date</label>
                <input 
                  type="date" 
                  className="form-control" 
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label style={{ fontSize: '0.9rem', marginBottom: '0.5rem', display: 'block', color: 'var(--text-muted)' }}>
                  Options de stockage (Coffre-fort additionnel)
                </label>
                <select 
                  className="form-control"
                  value={addonPlan}
                  onChange={(e) => setAddonPlan(e.target.value)}
                >
                  <option value="">Aucun (Utiliser mon quota actuel)</option>
                  <option value="event_s">Coffre-fort Event S (30 GB) - 9.99€</option>
                  <option value="event_m">Coffre-fort Event M (60 GB) - 17.99€</option>
                  <option value="event_l">Coffre-fort Event L (99 GB) - 25.99€</option>
                </select>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.75rem', background: 'rgba(201,162,39,0.05)', border: '1px solid rgba(201,162,39,0.2)', borderRadius: '8px', cursor: 'pointer', color: 'var(--text-main)' }}>
                <input 
                  type="checkbox" 
                  checked={contributorsByDefault}
                  onChange={(e) => setContributorsByDefault(e.target.checked)}
                  style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: 'var(--color-primary)' }}
                />
                <span style={{ fontSize: '0.95rem' }}>Tout le monde est contributeur par défaut</span>
              </label>

              {formError && <p style={{ color: 'var(--color-danger)', fontSize: '0.85rem', marginBottom: '1rem' }}>{formError}</p>}

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary flex-1" onClick={() => setShowCreateModal(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn flex-1" disabled={isLoading}>
                  {isLoading ? 'Création...' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* JOIN EVENT MODAL */}
      {showJoinModal && (
        <div className="lightbox-modal animate-fade-in" style={{ background: 'rgba(255, 255, 255, 0.6)', backdropFilter: 'blur(8px)' }} onClick={() => setShowJoinModal(false)}>
          <div className="glass-card" style={{ maxWidth: '380px', width: '90%', background: 'var(--glass-bg)', padding: '1.5rem', borderRadius: '16px' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: '1rem' }}>Rejoindre un Événement</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
              Saisissez le code d'accès à 6 caractères généré par l'organisateur.
            </p>
            
            <form onSubmit={handleJoinEvent}>
              <div className="form-group">
                <label>Code d'accès</label>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="Ex: WEDD99"
                  value={eventCodeInput}
                  onChange={(e) => setEventCodeInput(e.target.value)}
                  maxLength={6}
                  style={{ textTransform: 'uppercase', textAlign: 'center', fontSize: '1.2rem', letterSpacing: '0.15em', padding: '0.8rem' }}
                  required
                />
              </div>

              {formError && <p style={{ color: 'var(--color-danger)', fontSize: '0.85rem', marginBottom: '1rem' }}>{formError}</p>}

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary flex-1" onClick={() => setShowJoinModal(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn btn-accent flex-1" disabled={isLoading}>
                  {isLoading ? 'Recherche...' : 'Rejoindre'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* GLOBAL PROFILE MODAL */}
      {showProfileModal && (
        <div className="lightbox-modal animate-fade-in" style={{ background: 'rgba(255, 255, 255, 0.6)', backdropFilter: 'blur(8px)' }} onClick={() => setShowProfileModal(false)}>
          <div className="glass-card" style={{ maxWidth: '450px', width: '95%', background: 'var(--glass-bg)', maxHeight: '90vh', overflowY: 'auto', padding: '1.5rem', borderRadius: '16px' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <User className="text-secondary" /> Mon Profil Face ID Global
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
              Configurez votre visage et vos informations globales pour être reconnu automatiquement.
            </p>

            {webcamStatus === 'unsupported' && (
              <div className="ai-status-bar" style={{ background: 'rgba(245, 158, 11, 0.1)', borderColor: 'rgba(245, 158, 11, 0.2)', marginBottom: '1rem' }}>
                <AlertTriangle size={16} className="text-warning" style={{ flexShrink: 0, marginTop: '2px' }} />
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Webcam indisponible (Requiert HTTPS). Utilisez le bouton "Importer".
                </p>
              </div>
            )}

            <form onSubmit={handleSaveProfile}>
              {/* Selfie Input */}
              <div style={{ marginBottom: '1.5rem', textAlign: 'center' }}>
                {!imageSrc ? (
                  !modelsLoaded ? (
                    <div style={{ textAlign: 'center', padding: '1.5rem', background: 'var(--glass-bg)', border: '1px dashed var(--glass-border)', borderRadius: '12px', maxWidth: '280px', margin: '0 auto' }}>
                      <div className="loader-spinner" style={{ margin: '0 auto 0.75rem auto' }}></div>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Initialisation de la détection faciale (IA)...</span>
                    </div>
                  ) : (
                    <div>
                      {webcamStatus !== 'unsupported' && (
                        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', maxWidth: '240px', margin: '0 auto 1rem auto' }}>
                          <button 
                            type="button" 
                            className={`btn btn-secondary flex-1 btn-sm ${authMethod === 'webcam' ? 'active' : ''}`}
                            onClick={() => setAuthMethod('webcam')}
                            style={{ padding: '0.3rem', fontSize: '0.75rem' }}
                          >
                            Camera
                          </button>
                          <button 
                            type="button" 
                            className={`btn btn-secondary flex-1 btn-sm ${authMethod === 'file' ? 'active' : ''}`}
                            onClick={() => setAuthMethod('file')}
                            style={{ padding: '0.3rem', fontSize: '0.75rem' }}
                          >
                            Importer
                          </button>
                        </div>
                      )}

                      {authMethod === 'webcam' && webcamStatus !== 'unsupported' ? (
                        <div>
                          <div className="webcam-container" style={{ maxWidth: '280px', margin: '0 auto 1rem auto' }}>
                            <video ref={videoRef} className="webcam-video" autoPlay playsInline muted></video>
                            <div className="webcam-overlay"><div className="webcam-face-indicator"></div></div>
                          </div>
                          <button type="button" className="btn btn-sm" onClick={capturePhoto} style={{ maxWidth: '280px', margin: '0 auto', display: 'flex' }}>
                            Prendre photo
                          </button>
                        </div>
                      ) : (
                        <div 
                          className="dropzone"
                          onClick={() => fileInputRef.current && fileInputRef.current.click()}
                          style={{ padding: '1.5rem', maxWidth: '280px', margin: '0 auto' }}
                        >
                          <Upload size={24} className="dropzone-icon" />
                          <p style={{ fontSize: '0.75rem' }}>Sélectionner photo</p>
                          <input 
                            type="file" 
                            ref={fileInputRef} 
                            className="file-input" 
                            accept="image/*"
                            onChange={handleFileChange}
                          />
                        </div>
                      )}
                    </div>
                  )
                ) : (
                  <div>
                    <img src={imageSrc} alt="Selfie" className="profile-avatar" style={{ width: '100px', height: '100px' }} />
                    {isAnalyzing ? (
                      <div className="ai-status-bar" style={{ marginTop: '0.5rem', justifyContent: 'center', padding: '0.5rem' }}>
                        <div className="loader-spinner"></div>
                        <span style={{ fontSize: '0.8rem' }}>Analyse IA...</span>
                      </div>
                    ) : (
                      <div style={{ marginTop: '0.5rem' }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetPhoto}>
                          Changer de photo
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="form-group">
                <label>Nom complet</label>
                <input 
                  type="text" 
                  className="form-control" 
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="Ex: Sophie Lambert"
                  required
                />
              </div>

              <div className="form-group">
                <label>Lien / Rôle habituel</label>
                <input 
                  type="text" 
                  className="form-control" 
                  value={profileRole}
                  onChange={(e) => setProfileRole(e.target.value)}
                  placeholder="Ex: Photographe, Ami, Famille"
                />
              </div>

              <div className="form-group">
                <label>Biographie</label>
                <textarea 
                  className="form-control" 
                  value={profileBio}
                  onChange={(e) => setProfileBio(e.target.value)}
                  placeholder="Quelques mots sur vous..."
                  rows="2"
                ></textarea>
              </div>

              <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '1rem 0' }}>
                <input 
                  type="checkbox" 
                  id="profile-identifiable" 
                  checked={isIdentifiable}
                  onChange={(e) => setIsIdentifiable(e.target.checked)}
                  style={{ width: 'auto', cursor: 'pointer' }}
                />
                <label htmlFor="profile-identifiable" style={{ marginBottom: 0, cursor: 'pointer', fontSize: '0.85rem' }}>
                  Autoriser les autres participants à m'identifier par mon visage
                </label>
              </div>

              {profileError && <p style={{ color: 'var(--color-danger)', fontSize: '0.8rem', marginBottom: '1rem', textAlign: 'center' }}>{profileError}</p>}

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-secondary flex-1" onClick={() => setShowProfileModal(false)}>
                  Fermer
                </button>
                <button type="submit" className="btn flex-1" disabled={isAnalyzing || !descriptor || isLoading}>
                  {isLoading ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>

              {!currentUser.isAnonymous && (!currentUser.plan || currentUser.plan === 'free') && (
                <div style={{ borderTop: '1px solid var(--glass-border)', marginTop: '1.5rem', paddingTop: '1.25rem', textAlign: 'center' }}>
                  <button
                    type="button"
                    className="btn-upgrade w-full"
                    onClick={() => {
                      setShowProfileModal(false);
                      window.location.href = '/premium';
                    }}
                  >
                    <Diamond size={16} style={{ marginRight: '8px' }} /> <span>Passer Premium</span>
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
