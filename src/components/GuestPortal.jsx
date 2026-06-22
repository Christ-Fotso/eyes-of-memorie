import React, { useState, useEffect, useRef } from 'react';
import { Upload, Image as ImageIcon, Sparkles, Key, CheckCircle, Camera, Edit2, AlertTriangle, Share2 } from 'lucide-react';
import { detectSingleFaceDescriptor, resizeImageToMax } from '../utils/faceApi';
import { useUploadQueue } from '../hooks/useUploadQueue';
import { useDialog } from '../contexts/DialogContext';

function calculateDistance(desc1, desc2) {
  if (!desc1 || !desc2 || desc1.length !== desc2.length) return 999;
  let sum = 0;
  for (let i = 0; i < desc1.length; i++) {
    sum += Math.pow(desc1[i] - desc2[i], 2);
  }
  return Math.sqrt(sum);
}

export default function GuestPortal({ currentUser, event, onLogout }) {
  // Session member states
  const [member, setMember] = useState(null); // { userId, name, role, bio, isContributor, selfiePath }
  const [personalPhotos, setPersonalPhotos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState('filtered'); // 'filtered' | 'all'

  // Configuration / Editing face states
  const [isEditingFace, setIsEditingFace] = useState(false);
  const [authMethod, setAuthMethod] = useState('webcam'); // 'webcam' or 'file'
  const [imageSrc, setImageSrc] = useState(null);
  const [descriptor, setDescriptor] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [configError, setConfigError] = useState('');

  const { showAlert } = useDialog();
  const [webcamStatus, setWebcamStatus] = useState('unknown'); // 'unknown', 'allowed', 'denied', 'unsupported'

  // Form fields
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [bio, setBio] = useState('');
  const [shareCode, setShareCode] = useState('');
  const [isIdentifiable, setIsIdentifiable] = useState(true);

  // Promotion code states
  const [promoCode, setPromoCode] = useState('');
  const [promoError, setPromoError] = useState('');
  const [promoSuccess, setPromoSuccess] = useState(false);

  // Compression & Upload states
  const [showCompressDialog, setShowCompressDialog] = useState(false);
  const [fileErrors, setFileErrors] = useState([]);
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
    uploaderId:   currentUser?.id || 'guest',
    uploaderName: member ? member.name : (currentUser?.username || 'Contributeur'),
    userPlan:     currentUser?.plan || 'free',
    onPhotoUploaded: () => {},
    onAllDone:    () => { fetchPersonalPhotos(); },
  });

  // Lightbox
  const [selectedIndex, setSelectedIndex] = useState(null); // index dans personalPhotos
  const selectedPhoto = selectedIndex !== null ? personalPhotos[selectedIndex] : null;

  // Multi-selection
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [isDownloading, setIsDownloading] = useState(false);

  // Refs
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const fetchMemberStatus = async () => {
    if (currentUser.isAnonymous) {
      const localProfile = localStorage.getItem(`local_profile_${event.id}`);
      if (localProfile) {
        setMember(JSON.parse(localProfile));
      } else {
        setMember({
          userId: currentUser.id,
          name: 'Invité temporaire',
          role: 'Spectateur',
          bio: '',
          isContributor: false,
          selfiePath: null,
          descriptor: null
        });
      }
      return;
    }
    try {
      const res = await fetch(`/api/events/${event.id}/members`);
      const data = await res.json();
      if (data.success) {
        const currentMember = data.members.find(m => m.userId === currentUser.id);
        setMember(currentMember);
      }
    } catch (err) {
      console.error('Error fetching member status:', err);
    }
  };

  const fetchPersonalPhotos = async () => {
    setIsLoading(true);
    try {
      const hasSelfie = member && member.selfiePath && !member.selfiePath.includes('default.jpg');
      const fetchAll = viewMode === 'all' || !hasSelfie;

      const url = fetchAll
        ? `/api/events/${event.id}/public-photos`
        : (currentUser.isAnonymous 
            ? `/api/events/${event.id}/public-photos`
            : `/api/guest-photos/${event.id}/${currentUser.id}`);

      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        let activeMember = member;
        if (currentUser.isAnonymous && !activeMember) {
          const localProfile = localStorage.getItem(`local_profile_${event.id}`);
          if (localProfile) activeMember = JSON.parse(localProfile);
        }

        const isFiltered = viewMode === 'filtered' && hasSelfie;

        if (isFiltered && currentUser.isAnonymous && activeMember && activeMember.descriptor) {
          // Client-side filtering for anonymous guests
          const threshold = 0.45;
          const matchingPhotos = [];
          
          for (const photo of data.photos) {
            let matched = false;
            let matchBox = null;
            const photoFaces = photo.faces || [];
            
            for (const face of photoFaces) {
              const distance = calculateDistance(activeMember.descriptor, face.descriptor);
              if (distance < threshold) {
                matched = true;
                matchBox = face.box;
                break;
              }
            }
            
            if (matched) {
              matchingPhotos.push({
                id: photo.id,
                path: photo.path,
                filename: photo.filename,
                uploadedBy: photo.uploadedBy,
                uploaderName: photo.uploaderName,
                uploadedAt: photo.uploadedAt,
                matchBox
              });
            }
          }
          setPersonalPhotos(matchingPhotos);
        } else {
          setPersonalPhotos(data.photos);
        }
      }
    } catch (err) {
      console.error('Error fetching photos:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMemberStatus();
  }, [event, currentUser]);

  useEffect(() => {
    fetchPersonalPhotos();
  }, [event, currentUser, viewMode, member]);

  useEffect(() => {
    if (member && !isEditingFace) {
      setName(member.name || currentUser.username || '');
      setRole(member.role || '');
      setBio(member.bio || '');
      setIsIdentifiable(member.isIdentifiable !== false);
    }
  }, [member, isEditingFace]);

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKey = (e) => {
      if (e.key === 'ArrowRight') setSelectedIndex(i => Math.min(i + 1, personalPhotos.length - 1));
      if (e.key === 'ArrowLeft')  setSelectedIndex(i => Math.max(i - 1, 0));
      if (e.key === 'Escape')     setSelectedIndex(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedIndex, personalPhotos.length]);

  const toggleSelectPhoto = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const downloadSelected = async () => {
    const toDownload = personalPhotos.filter(p => selectedIds.has(p.id));
    if (!toDownload.length) return;
    setIsDownloading(true);
    for (let i = 0; i < toDownload.length; i++) {
      const photo = toDownload[i];
      const a = document.createElement('a');
      a.href = `/api/download-photo?filePath=${encodeURIComponent(photo.path)}&filename=${encodeURIComponent(photo.filename)}`;
      a.download = photo.filename || `photo-${photo.id}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      // Small delay between downloads to avoid browser blocking
      if (i < toDownload.length - 1) await new Promise(r => setTimeout(r, 600));
    }
    setIsDownloading(false);
    exitSelectionMode();
  };

  const startCamera = async () => {
    try {
      setConfigError('');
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
      console.error('Error starting camera in config:', err);
      setWebcamStatus('denied');
      setConfigError('Accès à la caméra refusé ou indisponible. Veuillez utiliser l\'upload de fichier.');
      setAuthMethod('file');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  // Monitor webcam support and start webcam when editing/configuring face
  useEffect(() => {
    const showConfig = member && (!member.selfiePath || member.selfiePath.includes('default.jpg') || isEditingFace);
    if (!showConfig) {
      stopCamera();
      return;
    }

    const isCameraSupported = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    if (!isCameraSupported) {
      setWebcamStatus('unsupported');
      setAuthMethod('file');
      return;
    }

    if (authMethod === 'webcam' && !imageSrc) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => stopCamera();
  }, [authMethod, imageSrc, member, isEditingFace]);

  const capturePhoto = () => {
    if (!videoRef.current || webcamStatus !== 'allowed') return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth || 640;
      canvas.height = videoRef.current.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      
      // Mirror the draw for user selfie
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
      setConfigError('Erreur lors de la capture de l\'image.');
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
    setConfigError('');
    try {
      const img = new Image();
      img.src = src;
      await new Promise((resolve) => {
        img.onload = resolve;
      });

      const resizedCanvas = resizeImageToMax(img, 800);
      const faceData = await detectSingleFaceDescriptor(resizedCanvas);

      if (!faceData) {
        throw new Error('Aucun visage détecté sur la photo. Prenez une photo claire et bien éclairée de face.');
      }

      setDescriptor(faceData.descriptor);
    } catch (err) {
      console.error(err);
      setConfigError(err.message || 'Erreur d\'analyse faciale.');
      setImageSrc(null);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleResetPhoto = () => {
    setImageSrc(null);
    setDescriptor(null);
    setConfigError('');
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    if (imageSrc && !descriptor) {
      setConfigError('Veuillez patienter pendant l\'analyse de l\'image ou changer de photo.');
      return;
    }

    setIsAnalyzing(true);
    setConfigError('');

    if (currentUser.isAnonymous) {
      // Save profile locally only
      try {
        const localData = {
          userId: currentUser.id,
          name: name || member?.name || 'Invité temporaire',
          role: role || 'Spectateur',
          bio: bio || '',
          selfiePath: imageSrc, // base64
          descriptor: descriptor, // parsed descriptor
          isContributor: false
        };
        localStorage.setItem(`local_profile_${event.id}`, JSON.stringify(localData));
        setMember(localData);
        setIsEditingFace(false);
        handleResetPhoto();
        fetchPersonalPhotos();
      } catch (err) {
        console.error('Local save error:', err);
        setConfigError('Erreur d\'enregistrement local.');
      } finally {
        setIsAnalyzing(false);
      }
      return;
    }

    try {
      const res = await fetch('/api/events/join/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: event.id,
          userId: currentUser.id,
          name: name || member?.name || currentUser.username,
          role,
          bio,
          selfie: imageSrc,
          descriptor,
          code: shareCode,
          isIdentifiable
        })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setIsEditingFace(false);
        handleResetPhoto();
        fetchMemberStatus();
        fetchPersonalPhotos();
      } else {
        setConfigError(data.error || 'Erreur lors de l\'enregistrement.');
      }
    } catch (err) {
      console.error(err);
      setConfigError('Erreur de communication avec le serveur.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const startEditing = () => {
    if (member) {
      setName(member.name || '');
      setRole(member.role || '');
      setBio(member.bio || '');
      setIsIdentifiable(member.isIdentifiable !== false);
      setImageSrc(member.selfiePath);
      // Wait, we keep descriptor null until they take/upload a new photo, forcing them to re-verify or keep it.
      // But actually, it's safer to let them upload a new one.
      setDescriptor(null); 
      setImageSrc(null); // Force upload a new selfie when editing
      setIsEditingFace(true);
    }
  };



  const handlePromote = async (e) => {
    e.preventDefault();
    setPromoError('');
    setPromoSuccess(false);

    try {
      const res = await fetch('/api/events/promote-contributor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: event.id,
          userId: currentUser.id,
          code: promoCode
        })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setPromoSuccess(true);
        setPromoCode('');
        fetchMemberStatus();
      } else {
        setPromoError(data.error || 'Code invalide.');
      }
    } catch (err) {
      console.error(err);
      setPromoError('Erreur lors de la promotion en contributeur.');
    }
  };

  const handleBulkFileSelect = (e) => {
    const files = e.target.files;
    if (!files?.length) return;
    const { errors } = addFiles(files);
    if (errors.length > 0) setFileErrors(errors);
    e.target.value = ''; // reset input
  };

  // Determine if we need to show the configuration screen (member profile is not created yet or is editing)
  const isPendingConfig = member && (!member.name || isEditingFace);

  return (
    <div className="guest-portal-container">
      {isPendingConfig ? (
        /* Render Photo Configuration Card Inline if face not set or editing */
        <div className="glass-card max-w-md mx-auto animate-fade-in" style={{ marginTop: '1rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1.5rem' }}>
              {isEditingFace ? 'Mettre à jour mon profil' : 'Enregistrer votre visage'}
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
              Ajoutez votre photo pour apparaître dans l'album et être reconnu par vos amis.
            </p>
          </div>

          {webcamStatus === 'unsupported' && (
            <div className="ai-status-bar" style={{ background: 'rgba(245, 158, 11, 0.1)', borderColor: 'rgba(245, 158, 11, 0.2)', marginBottom: '1rem' }}>
              <AlertTriangle size={16} className="text-warning" style={{ flexShrink: 0, marginTop: '2px' }} />
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Webcam indisponible (Requiert HTTPS). Utilisez le bouton "Importer".
              </p>
            </div>
          )}

          <form onSubmit={handleSaveConfig}>
            {/* Selfie input */}
            <div style={{ marginBottom: '1.5rem', textAlign: 'center' }}>
              {!imageSrc ? (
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
                      <div className="webcam-container" style={{ maxWidth: '300px' }}>
                        <video ref={videoRef} className="webcam-video" autoPlay playsInline muted></video>
                        <div className="webcam-overlay"><div className="webcam-face-indicator"></div></div>
                      </div>
                      <button type="button" className="btn btn-sm" onClick={capturePhoto} style={{ maxWidth: '300px', margin: '0 auto', display: 'flex' }}>
                        Prendre photo
                      </button>
                    </div>
                  ) : (
                    <div 
                      className="dropzone"
                      onClick={() => fileInputRef.current && fileInputRef.current.click()}
                      style={{ padding: '1.5rem', maxWidth: '300px', margin: '0 auto' }}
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
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Sophie Lambert"
                required
              />
            </div>

            <div className="form-group">
              <label>Lien / Rôle</label>
              <input 
                type="text" 
                className="form-control" 
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Ex: Amie du marié, Cousine"
              />
            </div>

            <div className="form-group">
              <label>Biographie</label>
              <textarea 
                className="form-control" 
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Un mot sympa..."
                rows="2"
              ></textarea>
            </div>

            <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '1.25rem 0' }}>
              <input 
                type="checkbox" 
                id="guest-identifiable" 
                checked={isIdentifiable}
                onChange={(e) => setIsIdentifiable(e.target.checked)}
                style={{ width: 'auto', cursor: 'pointer' }}
              />
              <label htmlFor="guest-identifiable" style={{ marginBottom: 0, cursor: 'pointer', fontSize: '0.85rem' }}>
                Autoriser les autres participants à m'identifier par mon visage
              </label>
            </div>

            {configError && <p style={{ color: 'var(--color-danger)', fontSize: '0.8rem', marginBottom: '1rem', textAlign: 'center' }}>{configError}</p>}

            <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
              {isEditingFace && (
                <button type="button" className="btn btn-secondary flex-1" onClick={() => setIsEditingFace(false)}>
                  Annuler
                </button>
              )}
              <button type="submit" className="btn flex-1" disabled={isAnalyzing || (imageSrc && !descriptor)}>
                {isAnalyzing ? 'Validation IA...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* Regular Dashboard View */
        <div className="layout-grid">
          
          {/* Sidebar */}
          <div className="sidebar-col">
            
            {currentUser.isAnonymous && (
              <div className="glass-card profile-card" style={{ textAlign: 'center', padding: '1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div className="brand-logo" style={{ width: '48px', height: '48px', borderRadius: '12px', margin: '0 auto 1rem auto', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                  <img src="/logo.png" alt="Eyes of Memorie" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
                <h3 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>Reconnaissance Faciale</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem', lineHeight: '1.4' }}>
                  Vous visualisez toutes les photos de l'événement. Pour ne voir que les photos où vous apparaissez, vous pouvez enregistrer votre visage.
                </p>
                <button className="btn w-full" onClick={onLogout} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                  <Camera size={16} /> <span>Configurer mon visage</span>
                </button>
              </div>
            )}
            
            {/* Member Profile card with edit button */}
            {member && (
              <div className="glass-card profile-card" style={{ position: 'relative' }}>
                <button 
                  className="btn btn-secondary"
                  style={{
                    position: 'absolute',
                    top: '10px',
                    right: '10px',
                    padding: '0.35rem',
                    borderRadius: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--glass-border)'
                  }}
                  onClick={startEditing}
                  title="Modifier mon profil et ma photo"
                >
                  <Edit2 size={12} />
                </button>
                {member.selfiePath && !member.selfiePath.includes('default.jpg') ? (
                  <img src={member.selfiePath} alt="Selfie" className="profile-avatar" />
                ) : (
                  <div className="profile-avatar-placeholder" style={{
                    width: '80px',
                    height: '80px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, var(--color-primary-light, #f6e09b), var(--color-primary, #c9a227))',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.8rem',
                    fontWeight: 'bold',
                    boxShadow: '0 4px 12px rgba(201, 162, 39, 0.2)',
                    border: '2px solid rgba(201, 162, 39, 0.4)',
                    margin: '0 auto 1.25rem auto'
                  }}>
                    {member.name ? member.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : '?'}
                  </div>
                )}
                <div>
                  <h2 className="profile-name">{member.name}</h2>
                  <span className="profile-role">{member.role}</span>
                  {member.bio && <p className="profile-bio">{member.bio}</p>}
                </div>
              </div>
            )}

            {/* Invitation Card */}
            {member && (
              <div className="glass-card">
                <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Share2 size={18} className="text-primary" /> Inviter un ami
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                  Partagez cette galerie avec d'autres invités pour qu'ils retrouvent leurs photos.
                </p>
                <button 
                  type="button"
                  onClick={async () => {
                    const inviteUrl = `${window.location.origin}?invite=${event.code}`;
                    if (navigator.share) {
                      try {
                        await navigator.share({
                          title: `Rejoins la galerie : ${event.name}`,
                          text: `Tu es invité(e) à rejoindre la galerie photo "${event.name}" sur Eyes of Memorie !`,
                          url: inviteUrl,
                        });
                      } catch (err) {
                        if (err.name !== 'AbortError') console.error('Share error:', err);
                      }
                    } else {
                      navigator.clipboard.writeText(inviteUrl);
                      await showAlert({
                        title: 'Lien copié',
                        message: "Lien d'invitation copié dans le presse-papiers !",
                        variant: 'success'
                      });
                    }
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
                    fontWeight: 600
                  }}
                >
                  <Share2 size={14} />
                  <span>Partager l'invitation</span>
                </button>
              </div>
            )}

            {/* Contributor Promotion */}
            {member && !member.isContributor && (
              <div className="glass-card">
                <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Key size={18} className="text-secondary" /> Devenir Contributeur
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                  Entrez le code de partage généré par l'organisateur pour pouvoir uploader vos photos dans l'album.
                </p>
                <form onSubmit={handlePromote} style={{ display: 'flex', gap: '0.5rem' }}>
                  <input 
                    type="text" 
                    className="form-control"
                    style={{ flex: 1 }}
                    placeholder="Code de partage" 
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    required
                  />
                  <button type="submit" className="btn btn-cyan">Activer</button>
                </form>
                {promoError && <p style={{ color: 'var(--color-danger)', fontSize: '0.8rem', marginTop: '0.5rem' }}>{promoError}</p>}
                {promoSuccess && <p style={{ color: 'var(--color-success)', fontSize: '0.8rem', marginTop: '0.5rem' }}>Mode contributeur activé !</p>}
              </div>
            )}

            {/* Bulk Uploader */}
            {member && member.isContributor && (
              <div className="glass-card">
                <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Upload size={18} className="text-secondary" /> Espace Téléversement
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                  Vous êtes contributeur de cet événement ! Ajoutez les clichés que vous avez pris.
                </p>

                {/* Copier le lien d'invitation retiré d'ici */}
                <div 
                  className="dropzone" 
                  style={{ padding: '1.5rem 1rem' }}
                  onClick={() => document.getElementById('contributor-bulk-input').click()}
                >
                  <Upload size={24} className="dropzone-icon" />
                  <p style={{ fontSize: '0.85rem' }}>Glisser/sélectionner des photos</p>
                  <input 
                    type="file" 
                    id="contributor-bulk-input"
                    className="file-input" 
                    multiple 
                    accept="image/*,video/*"
                    onChange={handleBulkFileSelect}
                  />
                </div>

                {showCompressDialog && (
                  <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div className="glass-card max-w-sm w-full p-4 mx-4 animate-fade-in" style={{ background: 'var(--bg-main)' }}>
                      <h4 style={{ marginBottom: '1rem', textAlign: 'center' }}>Voulez-vous compresser les images et vidéos ?</h4>
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.5rem', textAlign: 'center' }}>
                        La compression permet un envoi plus rapide et économise votre espace de stockage, sans perte visible de qualité.
                      </p>
                      <div style={{ display: 'flex', gap: '0.75rem' }}>
                        <button 
                          className="btn btn-secondary w-full"
                          onClick={() => {
                            setShowCompressDialog(false);
                            startQueue({ compress: false });
                          }}
                        >
                          Non
                        </button>
                        <button 
                          className="btn btn-cyan w-full"
                          onClick={() => {
                            setShowCompressDialog(false);
                            startQueue({ compress: true });
                          }}
                        >
                          Oui
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* File size errors */}
                {fileErrors.length > 0 && (
                  <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    {fileErrors.map((err, i) => (
                      <div key={i} className="upload-error-banner">
                        <AlertTriangle size={14} />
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
                            <button className="btn btn-secondary btn-sm" onClick={resumeQueue} style={{ padding: '0.25rem 0.5rem', fontSize: '0.7rem' }}>
                              Reprendre
                            </button>
                          ) : (
                            <button className="btn btn-secondary btn-sm" onClick={pauseQueue} style={{ padding: '0.25rem 0.5rem', fontSize: '0.7rem' }}>
                              Pause
                            </button>
                          )
                        )}
                        <button 
                          className="btn btn-secondary btn-sm"
                          onClick={clearQueue}
                          disabled={isUploading && !isPaused}
                          style={{ padding: '0.25rem 0.5rem', fontSize: '0.7rem' }}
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
                    <div style={{ maxHeight: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.5rem' }}>
                      {uploadQueue.map(item => (
                        <div key={item.id} className="queue-item" style={{ padding: '0.4rem 0.5rem' }}>
                          <div className="queue-item-info">
                            <img src={item.thumbnail} alt="thumb" className="queue-thumbnail" style={{ width: '28px', height: '28px' }} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <span className="queue-filename" style={{ fontSize: '0.75rem' }}>{item.filename}</span>
                              {item.error && (
                                <p style={{ fontSize: '0.65rem', color: 'var(--color-danger)', margin: '0.1rem 0 0', lineHeight: 1.2 }}>{item.error}</p>
                              )}
                            </div>
                          </div>
                          <span className={`queue-status ${item.status}`} style={{ fontSize: '0.7rem' }}>
                            {item.status === 'pending'   && 'En attente'}
                            {item.status === 'resizing'  && 'Redim...'}
                            {item.status === 'detecting' && 'Scan IA...'}
                            {item.status === 'uploading' && 'Upload...'}
                            {item.status === 'retrying'  && `Retry ${item.attempts}/3`}
                            {item.status === 'done'      && `✓ ${item.facesFound}`}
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
                          onClick={() => setShowCompressDialog(true)}
                          disabled={!uploadQueue.some(i => i.status === 'pending')}
                        >
                          Téléverser ({queueStats.pending})
                        </button>
                      ) : (
                        <button className="btn btn-secondary w-full" style={{ fontSize: '0.8rem' }} disabled>
                          {isPaused ? 'En pause...' : `Traitement... ${queueStats.done}/${queueStats.total}`}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Main Column: Personalized Gallery */}
          <div className="main-col">
            <div className="glass-card">
              <div className="gallery-header">
                <div>
                  <h2>
                    {(!member?.selfiePath || member.selfiePath.includes('default.jpg'))
                      ? "Photos de l'événement"
                      : (viewMode === 'filtered' ? "Photos de vous" : "Toutes les photos de l'événement")
                    } ({personalPhotos.length})
                  </h2>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                    {(!member?.selfiePath || member.selfiePath.includes('default.jpg'))
                      ? "Galerie globale de l'album"
                      : (viewMode === 'filtered' ? "Reconnaissance faciale instantanée" : "Galerie globale de l'album")
                    }
                  </span>
                </div>
                {personalPhotos.length > 0 && (
                  <button
                    className={`btn-select-toggle ${selectionMode ? 'active' : ''}`}
                    onClick={() => selectionMode ? exitSelectionMode() : setSelectionMode(true)}
                  >
                    {selectionMode ? 'Annuler' : 'Sélectionner'}
                  </button>
                )}
              </div>

              {/* Segmented control toggle for users with selfie */}
              {member && member.selfiePath && !member.selfiePath.includes('default.jpg') && (
                <div style={{ 
                  display: 'inline-flex', 
                  background: 'rgba(255, 255, 255, 0.04)', 
                  border: '1px solid var(--glass-border)',
                  borderRadius: '99px', 
                  padding: '0.2rem', 
                  marginBottom: '1.25rem', 
                  gap: '0.2rem' 
                }}>
                  <button
                    type="button"
                    style={{
                      padding: '0.45rem 1.25rem',
                      borderRadius: '99px',
                      border: 'none',
                      background: viewMode === 'filtered' ? 'var(--color-primary)' : 'transparent',
                      color: viewMode === 'filtered' ? 'white' : 'var(--text-secondary)',
                      fontWeight: 600,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem'
                    }}
                    onClick={() => { setViewMode('filtered'); exitSelectionMode(); }}
                  >
                    <Sparkles size={14} />
                    <span>Mes Photos</span>
                  </button>
                  <button
                    type="button"
                    style={{
                      padding: '0.45rem 1.25rem',
                      borderRadius: '99px',
                      border: 'none',
                      background: viewMode === 'all' ? 'var(--color-primary)' : 'transparent',
                      color: viewMode === 'all' ? 'white' : 'var(--text-secondary)',
                      fontWeight: 600,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem'
                    }}
                    onClick={() => { setViewMode('all'); exitSelectionMode(); }}
                  >
                    <ImageIcon size={14} />
                    <span>Toutes les Photos</span>
                  </button>
                </div>
              )}

              {/* Info Banner suggesting face scan if not set */}
              {(!member?.selfiePath || member.selfiePath.includes('default.jpg')) && !currentUser.isAnonymous && (
                <div 
                  className="ai-status-bar" 
                  onClick={() => {
                    setImageSrc(null);
                    setDescriptor(null);
                    setIsEditingFace(true);
                  }}
                  style={{ 
                    marginTop: '1rem', 
                    marginBottom: '1rem', 
                    cursor: 'pointer', 
                    background: 'rgba(201, 162, 39, 0.08)', 
                    borderColor: 'rgba(201, 162, 39, 0.2)', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'space-between',
                    padding: '0.75rem 1rem',
                    borderRadius: '10px',
                    transition: 'var(--transition-smooth)'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(201, 162, 39, 0.12)'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(201, 162, 39, 0.08)'}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Sparkles size={16} className="text-accent" />
                    <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-main)' }}>
                      Vous visualisez tout l'album. Activer le filtrage par reconnaissance faciale ➔
                    </span>
                  </div>
                </div>
              )}

              {isLoading ? (
                <div className="ai-status-bar">
                  <div className="loader-spinner"></div>
                  <span>{currentUser.isAnonymous ? "Chargement des photos..." : "Calcul des visages correspondants..."}</span>
                </div>
              ) : personalPhotos.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '4rem 2rem', color: 'var(--text-muted)' }}>
                  <ImageIcon size={48} style={{ marginBottom: '1rem', opacity: 0.5 }} />
                  <h3>Aucune photo trouvée</h3>
                  <p style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>
                    {currentUser.isAnonymous 
                      ? "Aucune photo n'a été ajoutée à cet événement pour le moment."
                      : "Vous n'avez pas encore été identifié sur les photos de cet événement. L'organisateur ou les contributeurs n'ont peut-être pas encore importé de clichés."}
                  </p>
                </div>
              ) : (
                <div className="gallery-grid">
                  {personalPhotos.map((photo, idx) => {
                    const isSelected = selectedIds.has(photo.id);
                    return (
                      <div
                        key={photo.id}
                        className={`gallery-item ${isSelected ? 'selected' : ''}`}
                        onClick={() => {
                          if (selectionMode) {
                            toggleSelectPhoto(photo.id);
                          } else {
                            setSelectedIndex(idx);
                          }
                        }}
                      >
                        <img src={photo.path} alt="Événement" className="gallery-img" />
                        {/* Selection checkbox */}
                        {selectionMode && (
                          <div className={`gallery-checkbox ${isSelected ? 'checked' : ''}`}>
                            {isSelected && (
                              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                                <polyline points="2,6 5,9 10,3" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                              </svg>
                            )}
                          </div>
                        )}
                        {!selectionMode && (
                          <div className="gallery-item-overlay">
                            <div className="gallery-item-info">
                              <span className="gallery-item-uploader">Par {photo.uploaderName}</span>
                              <span className="gallery-item-date">{new Date(photo.uploadedAt).toLocaleDateString()}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Selection Bar */}
      {selectionMode && (
        <div className={`selection-bar ${selectedIds.size > 0 ? 'has-selection' : ''}`}>
          <div className="selection-bar-info">
            {selectedIds.size === 0 ? (
              <span>Appuyez sur les photos pour les sélectionner</span>
            ) : (
              <span><strong>{selectedIds.size}</strong> photo{selectedIds.size > 1 ? 's' : ''} sélectionnée{selectedIds.size > 1 ? 's' : ''}</span>
            )}
          </div>
          <div className="selection-bar-actions">
            {selectedIds.size > 0 && (
              <>
                <button
                  className="selection-bar-btn secondary"
                  onClick={() => setSelectedIds(new Set(personalPhotos.map(p => p.id)))}
                >
                  Tout
                </button>
                <button
                  className="selection-bar-btn primary"
                  onClick={downloadSelected}
                  disabled={isDownloading}
                >
                  {isDownloading
                    ? `Téléchargement...`
                    : `↓ Télécharger (${selectedIds.size})`}
                </button>
              </>
            )}
            <button className="selection-bar-btn cancel" onClick={exitSelectionMode}>
              Annuler
            </button>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {selectedPhoto && (
        <div className="lightbox-modal animate-fade-in" onClick={() => setSelectedIndex(null)}>
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <button className="lightbox-close" onClick={() => setSelectedIndex(null)}>✕</button>

            {/* Counter */}
            <div className="lightbox-counter">{selectedIndex + 1} / {personalPhotos.length}</div>

            {/* Prev button */}
            {selectedIndex > 0 && (
              <button className="lightbox-nav lightbox-prev" onClick={() => setSelectedIndex(i => i - 1)}>
                &#8249;
              </button>
            )}

            {/* Next button */}
            {selectedIndex < personalPhotos.length - 1 && (
              <button className="lightbox-nav lightbox-next" onClick={() => setSelectedIndex(i => i + 1)}>
                &#8250;
              </button>
            )}
            
            <div className="lightbox-img-wrapper">
              <img src={selectedPhoto.path} alt="Grand Format" className="lightbox-img" id={`lightbox-image-${selectedPhoto.id}`} />
              

            </div>

            <div className="lightbox-meta">
              <div>
                <p style={{ fontWeight: 600 }}>Prise par {selectedPhoto.uploaderName}</p>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                  Le {new Date(selectedPhoto.uploadedAt).toLocaleDateString()} à {new Date(selectedPhoto.uploadedAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                </p>
              </div>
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
      )}
    </div>
  );
}
