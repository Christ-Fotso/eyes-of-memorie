import React, { useState, useEffect } from 'react';
import { Upload, Image as ImageIcon, Settings, RefreshCw, Trash2, Pause, Play, AlertCircle, Users, Plus, X } from 'lucide-react';
import { resizeImageToMax } from '../utils/faceApi';
import { useUploadQueue } from '../hooks/useUploadQueue';
import { useDialog } from '../contexts/DialogContext';

export default function OrganizerPortal({ event, currentUser, onUpdateEvent }) {
  const [stats, setStats] = useState({ totalGuests: 0, totalPhotos: 0, totalContributors: 0 });
  const [photos, setPhotos] = useState([]);
  const [guests, setGuests] = useState([]);
  const [fileErrors, setFileErrors] = useState([]);
  const [eventQuota, setEventQuota] = useState(null); // { storageUsedBytes, storageQuotaBytes, percentUsed, plan }

  const [cohosts, setCohosts] = useState([]);
  const [newCohostEmail, setNewCohostEmail] = useState('');
  const [isAddingCohost, setIsAddingCohost] = useState(false);
  const [cohostError, setCohostError] = useState('');
  
  const { showAlert, showConfirm } = useDialog();

  // Upload Queue via hook
  const {
    queue: uploadQueue,
    stats: queueStats,
    isPaused,
    isRunning: isUploading,
    addFiles,
    start: startQueue,
    pause: pauseQueue,
    resume: resumeQueue,
    clear: clearQueue,
  } = useUploadQueue({
    eventId:      event.id,
    uploaderId:   currentUser?.id || 'admin',
    uploaderName: currentUser?.username || 'Organisateur',
    userPlan:     currentUser?.plan || 'free',
    onPhotoUploaded: () => {},
    onAllDone:    () => { fetchStats(); fetchPhotos(); },
  });

  // Lightbox
  const [selectedIndex, setSelectedIndex] = useState(null);
  const selectedPhoto = selectedIndex !== null ? photos[selectedIndex] : null;

  // Settings states
  const [eventName, setEventName] = useState(event.name || '');
  const [eventType, setEventType] = useState(event.type || 'Mariage');
  const [eventDate, setEventDate] = useState(event.date || '');
  const [contributorsByDefault, setContributorsByDefault] = useState(event.contributorsByDefault === 1);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [settingsSuccess, setSettingsSuccess] = useState('');

  useEffect(() => {
    setEventName(event.name || '');
    setEventType(event.type || 'Mariage');
    setEventDate(event.date || '');
    setContributorsByDefault(event.contributorsByDefault === 1);
    setSettingsError('');
    setSettingsSuccess('');
  }, [event]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setIsSavingSettings(true);
    setSettingsError('');
    setSettingsSuccess('');

    try {
      const res = await fetch(`/api/events/${event.id}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: eventName,
          type: eventType,
          date: eventDate,
          creatorId: currentUser.id,
          contributorsByDefault
        })
      });
      const data = await res.json();

      if (data.success) {
        setSettingsSuccess('Paramètres de l\'événement mis à jour avec succès.');
        if (onUpdateEvent) {
          onUpdateEvent(data.event);
        }
        fetchStats(); // Update stats as contributor count might change
      } else {
        setSettingsError(data.error || 'Erreur lors de la mise à jour.');
      }
    } catch (err) {
      console.error(err);
      setSettingsError('Erreur de communication avec le serveur.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await fetch(`/api/admin/stats/${event.id}`, {
        headers: { 'X-User-Id': currentUser?.id }
      });
      const data = await res.json();
      if (data.stats) setStats(data.stats);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchPhotos = async () => {
    try {
      const res = await fetch(`/api/admin/photos/${event.id}`, {
        headers: { 'X-User-Id': currentUser?.id }
      });
      const data = await res.json();
      if (data.success) setPhotos(data.photos.reverse());
    } catch (err) {
      console.error(err);
    }
  };

  const fetchGuests = async () => {
    try {
      const res = await fetch(`/api/admin/guests/${event.id}`, {
        headers: { 'X-User-Id': currentUser?.id }
      });
      const data = await res.json();
      if (data.success) setGuests(data.guests);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchEventQuota = async () => {
    try {
      const res = await fetch('/api/user/quota', {
        headers: { 'X-User-Id': currentUser?.id }
      });
      const data = await res.json();
      if (data.success && data.events) {
        const eq = data.events.find(e => e.id === event.id);
        if (eq) setEventQuota(eq);
      }
    } catch (err) {
      console.error('Error fetching event quota:', err);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchPhotos();
    fetchGuests();
    fetchEventQuota();
    fetchCohosts();
  }, [event]);

  const fetchCohosts = async () => {
    try {
      const res = await fetch(`/api/admin/events/${event.id}/cohosts`, {
        headers: { 'X-User-Id': currentUser?.id }
      });
      const data = await res.json();
      if (data.success) setCohosts(data.cohosts);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddCohost = async (e) => {
    e.preventDefault();
    if (!newCohostEmail.trim()) return;
    setIsAddingCohost(true);
    setCohostError('');
    try {
      const res = await fetch(`/api/admin/events/${event.id}/cohosts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-User-Id': currentUser?.id },
        body: JSON.stringify({ email: newCohostEmail })
      });
      const data = await res.json();
      if (data.success) {
        setNewCohostEmail('');
        fetchCohosts();
        fetchEventQuota(); // refresh quota since adding cohost might stack quota
      } else {
        setCohostError(data.error || "Erreur lors de l'ajout du co-hôte.");
      }
    } catch (err) {
      setCohostError('Erreur de communication avec le serveur.');
    } finally {
      setIsAddingCohost(false);
    }
  };

  const handleDeleteCohost = async (userId) => {
    const confirmed = await showConfirm({
      title: 'Retirer le co-hôte',
      message: 'Voulez-vous vraiment retirer ce co-hôte ? Son stockage ne sera plus mutualisé.',
      confirmText: 'Oui, retirer',
      variant: 'warning'
    });
    if (!confirmed) return;
    try {
      const res = await fetch(`/api/admin/events/${event.id}/cohosts/${userId}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': currentUser?.id }
      });
      if (res.ok) {
        fetchCohosts();
        fetchEventQuota();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKey = (e) => {
      if (e.key === 'ArrowRight') setSelectedIndex(i => Math.min(i + 1, photos.length - 1));
      if (e.key === 'ArrowLeft')  setSelectedIndex(i => Math.max(i - 1, 0));
      if (e.key === 'Escape')     setSelectedIndex(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedIndex, photos.length]);

  const handleBulkFileSelect = (e) => {
    const files = e.target.files;
    if (!files?.length) return;
    const { errors } = addFiles(files);
    if (errors.length > 0) setFileErrors(errors);
    e.target.value = ''; // reset input
  };


  const handleDeletePhoto = async (id, e) => {
    e.stopPropagation();
    const confirmed = await showConfirm({
      title: 'Supprimer la photo',
      message: 'Voulez-vous vraiment supprimer cette photo ? Cette action est irréversible.',
      confirmText: 'Oui, supprimer',
      variant: 'danger'
    });
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/admin/photos/${id}`, { 
        method: 'DELETE',
        headers: { 'X-User-Id': currentUser?.id }
      });
      const data = await res.json();
      if (data.success) {
        setPhotos(prev => prev.filter(p => p.id !== id));
        fetchStats();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteEvent = async () => {
    const confirmed = await showConfirm({
      title: 'Supprimer l\'événement',
      message: `Attention: Cette action supprimera définitivement l'événement "${event.name}" et toutes ses photos. Voulez-vous continuer ?`,
      confirmText: 'Oui, supprimer définitivement',
      variant: 'danger'
    });
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': currentUser?.id }
      });
      const data = await res.json();
      if (data.success) {
        await showAlert({ title: 'Succès', message: "L'événement a été supprimé avec succès.", variant: 'success' });
        window.location.href = '/';
      } else {
        await showAlert({ title: 'Erreur', message: data.error || "Une erreur est survenue lors de la suppression.", variant: 'danger' });
      }
    } catch (err) {
      console.error(err);
      await showAlert({ title: 'Erreur', message: "Erreur de communication avec le serveur.", variant: 'danger' });
    }
  };

  const identifyFaceDescriptor = (descriptor) => {
    let bestMatch = null;
    let minDistance = 0.45;

    for (const g of guests) {
      let sum = 0;
      for (let i = 0; i < descriptor.length; i++) {
        sum += Math.pow(descriptor[i] - g.descriptor[i], 2);
      }
      const distance = Math.sqrt(sum);
      if (distance < minDistance) {
        minDistance = distance;
        bestMatch = g;
      }
    }

    return bestMatch;
  };

  return (
    <div className="organizer-portal-container animate-fade-in" style={{ marginTop: '1rem' }}>
      
      {/* Header and Stats */}
      <div className="organizer-header">
        <div>
          <h2 className="organizer-title">
            <Settings size={20} className="text-cyan" /> Paramètres
          </h2>
          <p className="organizer-subtitle">Photos, membres et configuration</p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={() => { fetchStats(); fetchPhotos(); fetchGuests(); }}>
          <RefreshCw size={14} />
          <span className="refresh-btn-text"> Actualiser</span>
        </button>
      </div>

      {/* Stats Grid */}
      <div className="stats-grid">
        <div className="glass-card stat-card">
          <div className="stat-val">{stats.totalPhotos}</div>
          <div className="stat-lbl">Photos Chargées</div>
        </div>
        <div className="glass-card stat-card">
          <div className="stat-val">{stats.totalGuests}</div>
          <div className="stat-lbl">Invités Identifiés</div>
        </div>
        <div className="glass-card stat-card">
          <div className="stat-val">{stats.totalContributors}</div>
          <div className="stat-lbl">Contributeurs</div>
        </div>
        {eventQuota && (
          <div className="glass-card stat-card event-storage-card">
            <div className="event-storage-container">
              <div className="event-storage-info">
                <div className="event-storage-meta">
                  <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>Stockage événement</span>
                  <span className={`plan-badge plan-badge--${eventQuota.plan || 'free'}`}>
                    {eventQuota.plan === 'free'    && 'Gratuit'}
                    {eventQuota.plan === 'starter' && 'Starter'}
                    {eventQuota.plan === 'pro'     && 'Pro'}
                    {eventQuota.plan === 'event_s' && 'Event S'}
                    {eventQuota.plan === 'event_m' && 'Event M'}
                    {eventQuota.plan === 'event_l' && 'Event L'}
                    {!eventQuota.plan && 'Gratuit'}
                  </span>
                  {eventQuota.percentUsed >= 90 && (
                    <span style={{ color: '#ef4444', fontSize: '0.75rem', fontWeight: 700 }}>⚠ Presque plein</span>
                  )}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {(eventQuota.storageUsedBytes / 1e9).toFixed(2)} GB / {(eventQuota.storageQuotaBytes / 1e9).toFixed(0)} GB utilisés
                </div>
              </div>
              <div className="event-storage-gauge-area">
                <div className="storage-gauge-track event-storage-bar-wrapper">
                  <div
                    className={`storage-gauge-fill ${
                      eventQuota.percentUsed < 70  ? 'safe'
                      : eventQuota.percentUsed < 90 ? 'warning'
                      : 'danger'
                    }`}
                    style={{ width: `${eventQuota.percentUsed}%` }}
                  />
                </div>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, minWidth: '40px', textAlign: 'right' }}>
                  {eventQuota.percentUsed}%
                </span>
                <button
                  className="btn-upgrade"
                  onClick={() => window.location.href = '/premium'}
                  style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
                >
                  Passer Premium
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Grid */}
      <div className="layout-grid">
        
        {/* Left Side: Upload & Code */}
        <div className="sidebar-col">
          
          {/* Upload Zone */}
          <div className="glass-card">
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Upload size={18} className="text-cyan" /> Téléchargement en masse
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
              Glissez des photos de l'événement ici. L'intelligence artificielle s'occupe de scanner et regrouper les visages.
            </p>

            <div 
              className="dropzone"
              onClick={() => document.getElementById('organizer-bulk-input').click()}
            >
              <Upload size={32} className="dropzone-icon" style={{ color: 'var(--color-secondary)' }} />
              <p style={{ fontSize: '0.85rem', fontWeight: 600 }}>Sélectionner les fichiers</p>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                {currentUser?.plan === 'free' ? 'Max 15 MB par photo (compte gratuit)' : 'Qualité originale — aucune limite'}
              </p>
              <input 
                type="file" 
                id="organizer-bulk-input"
                className="file-input" 
                multiple 
                accept="image/*"
                onChange={handleBulkFileSelect}
              />
            </div>

            {/* File size errors */}
            {fileErrors.length > 0 && (
              <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {fileErrors.map((err, i) => (
                  <div key={i} className="upload-error-banner">
                    <AlertCircle size={14} />
                    <span>{err}</span>
                  </div>
                ))}
                <button className="btn btn-secondary btn-sm" onClick={() => setFileErrors([])} style={{ alignSelf: 'flex-end', fontSize: '0.72rem' }}>Fermer</button>
              </div>
            )}

            {uploadQueue.length > 0 && (
              <div className="upload-queue">
                {/* Header with controls */}
                <div className="queue-header">
                  <div className="queue-progress-info">
                    <span className="queue-title">
                      {queueStats.done} / {queueStats.total} photos
                    </span>
                    {queueStats.failed > 0 && (
                      <span className="queue-failed-badge">{queueStats.failed} échec(s)</span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    {isUploading && (
                      isPaused ? (
                        <button className="btn btn-secondary btn-sm" onClick={resumeQueue}>
                          <Play size={12} /> Reprendre
                        </button>
                      ) : (
                        <button className="btn btn-secondary btn-sm" onClick={pauseQueue}>
                          <Pause size={12} /> Pause
                        </button>
                      )
                    )}
                    <button 
                      className="btn btn-secondary btn-sm"
                      onClick={clearQueue}
                      disabled={isUploading && !isPaused}
                      style={{ fontSize: '0.72rem' }}
                    >
                      Vider
                    </button>
                  </div>
                </div>

                {/* Global progress bar */}
                <div className="queue-progress-bar-track">
                  <div 
                    className="queue-progress-bar-fill"
                    style={{ width: `${queueStats.progress}%` }}
                  />
                </div>

                {/* Per-photo list */}
                <div style={{ maxHeight: '220px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.5rem' }}>
                  {uploadQueue.map(item => (
                    <div key={item.id} className="queue-item">
                      <div className="queue-item-info">
                        <img src={item.thumbnail} alt="thumb" className="queue-thumbnail" />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <span className="queue-filename">{item.filename}</span>
                          {item.error && (
                            <p style={{ fontSize: '0.7rem', color: 'var(--color-danger)', margin: '0.2rem 0 0', lineHeight: 1.3 }}>{item.error}</p>
                          )}
                        </div>
                      </div>
                      <span className={`queue-status ${item.status}`}>
                        {item.status === 'pending'   && 'En attente'}
                        {item.status === 'resizing'  && 'Redim...'}
                        {item.status === 'detecting' && 'Scan IA...'}
                        {item.status === 'uploading' && 'Upload...'}
                        {item.status === 'retrying'  && `Retry ${item.attempts}/3`}
                        {item.status === 'done'      && `✓ ${item.facesFound} visage(s)`}
                        {item.status === 'failed'    && '✕ Échec'}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Action buttons */}
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
                  {!isUploading ? (
                    <button 
                      className="btn btn-cyan w-full"
                      onClick={startQueue}
                      disabled={!uploadQueue.some(i => i.status === 'pending')}
                    >
                      Lancer le traitement ({queueStats.pending} photo{queueStats.pending > 1 ? 's' : ''})
                    </button>
                  ) : (
                    <button className="btn btn-secondary w-full" disabled>
                      {isPaused ? '⏸ En pause...' : `Traitement en cours — ${queueStats.done}/${queueStats.total}`}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Paramètres de l'événement Form */}
          <div className="glass-card">
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Settings size={18} className="text-cyan" /> Configuration de l'événement
            </h3>
            
            <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '1.0rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Nom de l'événement</label>
                <input 
                  type="text" 
                  className="form-control"
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Type d'événement</label>
                <select 
                  className="form-control"
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                  style={{ width: '100%', background: 'transparent', color: 'var(--text-main)', border: '1px solid var(--glass-border)', padding: '0.6rem', borderRadius: '10px' }}
                >
                  <option value="Mariage" style={{ background: 'var(--bg-color)', color: 'var(--text-main)' }}>Mariage</option>
                  <option value="Anniversaire" style={{ background: 'var(--bg-color)', color: 'var(--text-main)' }}>Anniversaire</option>
                  <option value="Soirée" style={{ background: 'var(--bg-color)', color: 'var(--text-main)' }}>Soirée</option>
                  <option value="Autre" style={{ background: 'var(--bg-color)', color: 'var(--text-main)' }}>Autre</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Date</label>
                <input 
                  type="date" 
                  className="form-control"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0.5rem 0' }}>
                <input 
                  type="checkbox" 
                  id="contributors-default" 
                  checked={contributorsByDefault}
                  onChange={(e) => setContributorsByDefault(e.target.checked)}
                  style={{ width: 'auto', cursor: 'pointer' }}
                />
                <label htmlFor="contributors-default" style={{ marginBottom: 0, cursor: 'pointer', fontSize: '0.85rem' }}>
                  Tout le monde est contributeur par défaut
                </label>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Code de partage Contributeur</label>
                <input 
                  type="text" 
                  className="form-control" 
                  value={event.contributorCode}
                  style={{ textAlign: 'center', fontSize: '1rem', fontWeight: 600, letterSpacing: '0.05em', background: 'rgba(0,0,0,0.02)', marginBottom: '0.5rem' }}
                  readOnly
                />
                
                {/* Copier le lien d'invitation */}
                <button 
                  type="button"
                  onClick={async () => {
                    const inviteUrl = `${window.location.origin}?invite=${event.code}`;
                    navigator.clipboard.writeText(inviteUrl);
                    await showAlert({
                      title: 'Lien copié',
                      message: "Lien d'invitation copié dans le presse-papiers !",
                      variant: 'success'
                    });
                  }}
                  className="btn btn-secondary w-full animate-fade-in"
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    gap: '0.5rem', 
                    padding: '0.55rem', 
                    fontSize: '0.8rem',
                    background: 'linear-gradient(135deg, var(--color-accent) 0%, var(--color-primary) 100%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: 600,
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                  </svg>
                  <span>Copier le lien d'invitation</span>
                </button>

                <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '0.5rem' }}>
                  Partagez ce code ou copiez le lien d'invitation direct de l'événement.
                </p>
              </div>

              {settingsError && <p style={{ color: 'var(--color-danger)', fontSize: '0.8rem', margin: 0 }}>{settingsError}</p>}
              {settingsSuccess && <p style={{ color: 'var(--color-success)', fontSize: '0.8rem', margin: 0 }}>{settingsSuccess}</p>}

              <button type="submit" className="btn btn-cyan w-full" disabled={isSavingSettings} style={{ marginTop: '0.5rem' }}>
                {isSavingSettings ? 'Enregistrement...' : 'Sauvegarder les paramètres'}
              </button>
            </form>
          </div>

          {/* Co-Hôtes */}
          <div className="glass-card animate-fade-in" style={{ marginTop: '1rem', position: 'relative' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Users size={18} className="text-primary" /> Co-hôtes (Mutualisation)
              {currentUser?.plan === 'free' && (
                <span style={{ 
                  background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', 
                  color: 'white', 
                  fontSize: '0.65rem', 
                  padding: '0.15rem 0.4rem', 
                  borderRadius: '12px', 
                  fontWeight: 700,
                  marginLeft: 'auto',
                  letterSpacing: '0.05em'
                }}>PREMIUM</span>
              )}
            </h3>
            
            {currentUser?.plan === 'free' && (
              <div 
                style={{
                  position: 'absolute',
                  top: '3rem',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  zIndex: 10,
                  cursor: 'pointer',
                  background: 'transparent'
                }}
                onClick={async () => {
                  await showAlert({
                    title: 'Fonctionnalité Premium',
                    message: "La mutualisation de stockage avec des co-hôtes est réservée aux comptes Premium. Mettez à niveau votre compte pour ajouter des co-hôtes et combiner vos espaces de stockage.",
                    variant: 'warning',
                    confirmText: 'Compris'
                  });
                }}
              />
            )}

            <form onSubmit={handleAddCohost} style={{ 
              display: 'flex', 
              gap: '0.5rem', 
              marginBottom: '1rem',
              opacity: currentUser?.plan === 'free' ? 0.5 : 1, 
              pointerEvents: currentUser?.plan === 'free' ? 'none' : 'auto',
              filter: currentUser?.plan === 'free' ? 'grayscale(0.5)' : 'none'
            }}>
              <input 
                type="email" 
                className="form-control" 
                placeholder="Email de l'utilisateur"
                value={newCohostEmail}
                onChange={(e) => setNewCohostEmail(e.target.value)}
                required
                style={{ flex: 1 }}
              />
              <button type="submit" className="btn btn-primary" disabled={isAddingCohost}>
                <Plus size={16} /> Ajouter
              </button>
            </form>
            {cohostError && <p style={{ color: 'var(--color-danger)', fontSize: '0.8rem', marginTop: '-0.5rem', marginBottom: '1rem' }}>{cohostError}</p>}
            
            {cohosts.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Aucun co-hôte pour cet événement. Ajoutez un co-hôte ayant un plan Premium pour augmenter l'espace de stockage.</p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {cohosts.map(c => (
                  <li key={c.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(255,255,255,0.05)', padding: '0.5rem 0.75rem', borderRadius: '8px' }}>
                    <div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 600 }}>{c.name || c.email}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Plan : <span style={{ color: 'var(--color-accent)' }}>{c.plan || 'Free'}</span></div>
                    </div>
                    <button onClick={() => handleDeleteCohost(c.id)} style={{ background: 'transparent', border: 'none', color: 'var(--color-danger)', cursor: 'pointer', padding: '0.25rem' }}>
                      <X size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Zone de Danger */}
          <div className="glass-card animate-fade-in" style={{ border: '1px solid rgba(220, 38, 38, 0.25)', background: 'rgba(220, 38, 38, 0.02)', marginTop: '1rem' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--color-danger)' }}>
              <Trash2 size={18} /> Zone de Danger
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: '1rem' }}>
              La suppression de l'événement est irréversible. Toutes les photos et données associées seront définitivement effacées.
            </p>
            <button 
              type="button" 
              className="btn w-full" 
              style={{ background: 'var(--color-danger)', boxShadow: '0 4px 14px rgba(220, 38, 38, 0.25)' }}
              onClick={handleDeleteEvent}
            >
              Supprimer l'événement
            </button>
          </div>

        </div>

        {/* Right Side: Event Library */}
        <div className="main-col">
          <div className="glass-card">
            <div className="gallery-header">
              <h2>Bibliothèque Générale ({photos.length} photos)</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Cliquez pour afficher les correspondances d'identités</p>
            </div>

            {photos.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '5rem 2rem', color: 'var(--text-muted)' }}>
                <ImageIcon size={48} style={{ marginBottom: '1rem', opacity: 0.5 }} />
                <h3>Aucune photo dans la galerie</h3>
                <p style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>
                  Glissez des clichés dans la zone de téléchargement pour lancer l'album collaboratif.
                </p>
              </div>
            ) : (
              <div className="gallery-grid">
                {photos.map((photo, idx) => (
                  <div 
                    key={photo.id} 
                    className="gallery-item"
                    onClick={() => setSelectedIndex(idx)}
                  >
                    <img src={photo.path} alt="Événement" className="gallery-img" />
                    <button 
                      className="btn btn-secondary" 
                      style={{
                        position: 'absolute',
                        top: '10px',
                        right: '10px',
                        background: 'rgba(239, 68, 68, 0.2)',
                        border: '1px solid rgba(239, 68, 68, 0.4)',
                        padding: '0.35rem',
                        borderRadius: '6px',
                        color: '#f87171',
                        opacity: 0,
                        transition: 'var(--transition-smooth)'
                      }}
                      onClick={(e) => handleDeletePhoto(photo.id, e)}
                      title="Supprimer la photo"
                      id={`delete-photo-btn-${photo.id}`}
                      onMouseEnter={() => {
                        const el = document.getElementById(`delete-photo-btn-${photo.id}`);
                        if (el) el.style.background = 'rgba(239, 68, 68, 0.8)';
                      }}
                      onMouseLeave={() => {
                        const el = document.getElementById(`delete-photo-btn-${photo.id}`);
                        if (el) el.style.background = 'rgba(239, 68, 68, 0.2)';
                      }}
                      ref={(el) => {
                        if (el && el.parentElement) {
                          el.parentElement.addEventListener('mouseenter', () => el.style.opacity = '1');
                          el.parentElement.addEventListener('mouseleave', () => el.style.opacity = '0');
                        }
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                    <div className="gallery-item-overlay">
                      <div className="gallery-item-info">
                        <span className="gallery-item-uploader">Par {photo.uploaderName}</span>
                        <span className="gallery-item-date">{new Date(photo.uploadedAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                      </div>
                      <span 
                        style={{
                          fontSize: '0.75rem',
                          background: 'rgba(6, 182, 212, 0.15)',
                          color: '#22d3ee',
                          padding: '0.2rem 0.5rem',
                          borderRadius: '10px',
                          fontWeight: 600
                        }}
                      >
                        {photo.faces ? photo.faces.length : 0} face(s)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Lightbox with Interactive Face Tags */}
      {selectedPhoto && (
        <div className="lightbox-modal animate-fade-in" onClick={() => setSelectedIndex(null)}>
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <button className="lightbox-close" onClick={() => setSelectedIndex(null)}>✕</button>

            {/* Counter */}
            <div className="lightbox-counter">{selectedIndex + 1} / {photos.length}</div>

            {/* Prev button */}
            {selectedIndex > 0 && (
              <button className="lightbox-nav lightbox-prev" onClick={() => setSelectedIndex(i => i - 1)}>
                &#8249;
              </button>
            )}

            {/* Next button */}
            {selectedIndex < photos.length - 1 && (
              <button className="lightbox-nav lightbox-next" onClick={() => setSelectedIndex(i => i + 1)}>
                &#8250;
              </button>
            )}
            
            <div className="lightbox-img-wrapper">
              <img src={selectedPhoto.path} alt="Grand format" className="lightbox-img" id={`admin-lightbox-image-${selectedPhoto.id}`} />
              
              {/* Highlight squares for ALL faces in the photo */}
              {selectedPhoto.faces && selectedPhoto.faces.map((face, index) => {
                const matchedGuest = identifyFaceDescriptor(face.descriptor);
                
                return (
                  <div 
                    key={index}
                    style={{
                      position: 'absolute',
                      border: matchedGuest ? '2px solid #10b981' : '2px dashed #f59e0b',
                      borderRadius: '4px',
                      cursor: 'help',
                      pointerEvents: 'auto'
                    }}
                    ref={(el) => {
                      if (!el) return;
                      const img = document.getElementById(`admin-lightbox-image-${selectedPhoto.id}`);
                      if (img) {
                        const updatePosition = () => {
                          const naturalW = img.naturalWidth;
                          const naturalH = img.naturalHeight;
                          if (naturalW && naturalH) {
                            el.style.left = `${(face.box.x / naturalW) * 100}%`;
                            el.style.top = `${(face.box.y / naturalH) * 100}%`;
                            el.style.width = `${(face.box.width / naturalW) * 100}%`;
                            el.style.height = `${(face.box.height / naturalH) * 100}%`;
                          }
                        };
                        if (img.complete) {
                          updatePosition();
                        } else {
                          img.onload = updatePosition;
                        }
                      }
                    }}
                  >
                    {/* Floating Tooltip displaying identity */}
                    <div 
                      style={{
                        position: 'absolute',
                        bottom: '105%',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        background: 'rgba(5, 3, 12, 0.95)',
                        color: '#fff',
                        padding: '0.35rem 0.75rem',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        border: matchedGuest ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(245, 158, 11, 0.3)',
                        opacity: 0,
                        transition: 'var(--transition-smooth)',
                        pointerEvents: 'none',
                        boxShadow: '0 4px 10px rgba(0,0,0,0.5)'
                      }}
                      ref={(el) => {
                        if (!el) return;
                        el.parentElement.addEventListener('mouseenter', () => {
                          el.style.opacity = '1';
                          el.style.transform = 'translateX(-50%) translateY(-4px)';
                        });
                        el.parentElement.addEventListener('mouseleave', () => {
                          el.style.opacity = '0';
                          el.style.transform = 'translateX(-50%)';
                        });
                      }}
                    >
                      {matchedGuest ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }}></span>
                          {matchedGuest.name} ({matchedGuest.role})
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#f59e0b' }}>
                          <span>Visage inconnu</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="lightbox-meta">
              <div>
                <p style={{ fontWeight: 600 }}>Cliqué par l'organisateur</p>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                  Prise par {selectedPhoto.uploaderName} • {new Date(selectedPhoto.uploadedAt).toLocaleDateString()}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button 
                  className="btn btn-secondary" 
                  style={{ padding: '0.5rem 1rem', background: 'rgba(239, 68, 68, 0.1)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.2)' }}
                  onClick={() => {
                    handleDeletePhoto(selectedPhoto.id, { stopPropagation: () => {} });
                    setSelectedIndex(null);
                  }}
                >
                  Supprimer
                </button>
                <a 
                  href={`/api/download-photo?filePath=${encodeURIComponent(selectedPhoto.path)}&filename=${encodeURIComponent(selectedPhoto.filename)}`}
                  className="btn btn-cyan"
                  style={{ padding: '0.5rem 1rem' }}
                >
                  Télécharger
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
