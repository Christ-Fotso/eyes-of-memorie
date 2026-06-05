import React, { useState, useRef, useEffect } from 'react';
import { Camera, Upload, Sparkles, AlertTriangle } from 'lucide-react';
import { detectSingleFaceDescriptor, resizeImageToMax } from '../utils/faceApi';

const isCameraSupported = typeof navigator !== 'undefined' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

export default function JoinEventConfig({ currentUser, event, onConfigSuccess, onCancel, modelsLoaded }) {
  const [authMethod, setAuthMethod] = useState(isCameraSupported ? 'webcam' : 'file'); // 'webcam' or 'file'
  const [imageSrc, setImageSrc] = useState(null);
  const [descriptor, setDescriptor] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [webcamStatus, setWebcamStatus] = useState(isCameraSupported ? 'unknown' : 'unsupported'); // 'unknown', 'allowed', 'denied', 'unsupported'
  const [isIdentifiable, setIsIdentifiable] = useState(true);

  // Form fields
  const [name, setName] = useState(currentUser.username || '');
  const [role, setRole] = useState('');
  const [bio, setBio] = useState('');
  const [shareCode, setShareCode] = useState('');

  // Refs
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    async function loadGlobal() {
      try {
        const res = await fetch(`/api/users/${currentUser.id}/profile`);
        const data = await res.json();
        if (data.success && data.profile) {
          if (data.profile.name) setName(data.profile.name);
          if (data.profile.role) setRole(data.profile.role);
          if (data.profile.bio) setBio(data.profile.bio);
          setIsIdentifiable(data.profile.isIdentifiable !== false);
        }
      } catch (err) {
        console.error(err);
      }
    }
    loadGlobal();
  }, [currentUser]);

  const startCamera = async () => {
    try {
      setErrorMsg('');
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
        // Important: playsInline and muted must be true for iOS Safari to play inline
        videoRef.current.playsInline = true;
        videoRef.current.muted = true;
        
        // Wait for metadata to load to play
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play().catch(e => console.error("Video play failed:", e));
        };
        
        streamRef.current = stream;
        setWebcamStatus('allowed');
      }
    } catch (err) {
      console.error('Error starting camera in config:', err);
      setWebcamStatus('denied');
      setErrorMsg('Accès à la caméra refusé ou indisponible. Veuillez utiliser le mode Importation de Fichier.');
      setAuthMethod('file');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  // Monitor webcam support and start webcam if selected
  useEffect(() => {
    if (!isCameraSupported) {
      return;
    }

    if (authMethod === 'webcam' && !imageSrc) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => stopCamera();
  }, [authMethod, imageSrc]);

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
      setErrorMsg('Erreur lors de la capture de l\'image.');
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
    setErrorMsg('');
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
      setErrorMsg(err.message || 'Erreur d\'analyse faciale.');
      setImageSrc(null);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleResetPhoto = () => {
    setImageSrc(null);
    setDescriptor(null);
    setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (imageSrc && !descriptor) {
      setErrorMsg('Veuillez patienter pendant l\'analyse de l\'image ou changer de photo.');
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/events/join/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: event.id,
          userId: currentUser.id,
          name,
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
        onConfigSuccess();
      } else {
        setErrorMsg(data.error || 'Erreur lors de la configuration.');
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Erreur lors de l\'enregistrement de votre profil.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="join-event-config animate-fade-in" style={{ maxWidth: '600px', margin: '2rem auto 0 auto' }}>
      <div className="glass-card">
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <span className="profile-role" style={{ marginBottom: '0.5rem' }}>
            Ralliement d'événement
          </span>
          <h1 style={{ fontSize: '1.8rem', marginTop: '0.25rem' }}>{event.name}</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            Configurez votre photo et vos informations pour participer à cet événement.
          </p>
        </div>

        {/* Info Banner if webcam is not supported */}
        {webcamStatus === 'unsupported' && (
          <div className="ai-status-bar" style={{ background: 'rgba(245, 158, 11, 0.1)', borderColor: 'rgba(245, 158, 11, 0.2)', marginBottom: '1.5rem', display: 'flex', alignItems: 'flex-start', gap: '0.5rem', textAlign: 'left' }}>
            <AlertTriangle size={18} className="text-warning" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <span style={{ fontWeight: 600, color: 'var(--color-warning)' }}>Caméra restreinte :</span>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                L'accès à la caméra requiert une connexion sécurisée (HTTPS ou localhost). Veuillez utiliser le bouton "Importer" pour ajouter un selfie de votre galerie.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          
          {/* STEP 1: Selfie Configuration */}
          <div style={{ marginBottom: '2rem' }}>
            <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.75rem', textAlign: 'center' }}>
              Votre Photo d'Identification (Optionnel)
            </label>

            {!imageSrc ? (
              !modelsLoaded ? (
                <div style={{ textAlign: 'center', padding: '2rem 1.5rem', background: 'var(--glass-bg)', border: '1px dashed var(--glass-border)', borderRadius: '12px', maxWidth: '360px', margin: '0 auto' }}>
                  <div className="loader-spinner" style={{ margin: '0 auto 1rem auto' }}></div>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Initialisation de la détection faciale (IA)...</span>
                </div>
              ) : (
                <div>
                  {/* Method selector if camera is supported */}
                  {webcamStatus !== 'unsupported' && (
                  <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem', maxWidth: '300px', margin: '0 auto 1.25rem auto' }}>
                    <button 
                      type="button"
                      className={`btn btn-secondary flex-1 btn-sm ${authMethod === 'webcam' ? 'active' : ''}`}
                      onClick={() => setAuthMethod('webcam')}
                      style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                    >
                      <Camera size={14} /> Caméra
                    </button>
                    <button 
                      type="button"
                      className={`btn btn-secondary flex-1 btn-sm ${authMethod === 'file' ? 'active' : ''}`}
                      onClick={() => setAuthMethod('file')}
                      style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                    >
                      <Upload size={14} /> Importer
                    </button>
                  </div>
                )}

                {authMethod === 'webcam' && webcamStatus !== 'unsupported' ? (
                  <div>
                    <div className="webcam-container" style={{ maxWidth: '360px' }}>
                      <video ref={videoRef} className="webcam-video" autoPlay playsInline muted></video>
                      <div className="webcam-overlay">
                        <div className="webcam-face-indicator"></div>
                      </div>
                    </div>
                    <button type="button" className="btn w-full" onClick={capturePhoto} style={{ maxWidth: '360px', margin: '0 auto', display: 'flex' }}>
                      Prendre la photo
                    </button>
                  </div>
                ) : (
                  <div 
                    className="dropzone"
                    onClick={() => fileInputRef.current && fileInputRef.current.click()}
                    style={{ padding: '2rem 1.5rem', maxWidth: '360px', margin: '0 auto' }}
                  >
                    <Upload size={32} className="dropzone-icon" />
                    <p style={{ fontSize: '0.85rem' }}>Sélectionner un selfie</p>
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
              <div style={{ textAlign: 'center' }}>
                <div style={{ position: 'relative', display: 'inline-block' }}>
                  <img src={imageSrc} alt="Visage enregistré" className="profile-avatar" style={{ width: '120px', height: '120px' }} />
                  {descriptor && (
                    <span 
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        right: 0,
                        background: 'var(--color-success)',
                        borderRadius: '50%',
                        padding: '0.2rem',
                        display: 'flex',
                        color: '#fff'
                      }}
                      title="Visage analysé et prêt"
                    >
                      ✓
                    </span>
                  )}
                </div>
                {isAnalyzing ? (
                  <div className="ai-status-bar" style={{ marginTop: '0.75rem', justifyContent: 'center' }}>
                    <div className="loader-spinner"></div>
                    <span>Analyse faciale...</span>
                  </div>
                ) : (
                  <div style={{ marginTop: '0.75rem' }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetPhoto}>
                      Changer la photo
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* STEP 2: Optional Profile Fields */}
          <div className="form-group">
            <label htmlFor="cfg-name">Nom complet (Affiché pour les autres invités)</label>
            <input 
              type="text" 
              id="cfg-name"
              className="form-control"
              placeholder="Ex: Sophie Lambert"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="cfg-role">Quel est votre lien avec l'événement ?</label>
            <input 
              type="text" 
              id="cfg-role"
              className="form-control"
              placeholder="Ex: Amie de la mariée, Cousin du marié, Collègue"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="cfg-bio">Petit mot ou bio (Affiché sur votre profil d'événement)</label>
            <textarea 
              id="cfg-bio"
              className="form-control"
              placeholder="Ajoutez une note sympa !"
              rows="2"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            ></textarea>
          </div>

          <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '1.25rem 0' }}>
            <input 
              type="checkbox" 
              id="cfg-identifiable" 
              checked={isIdentifiable}
              onChange={(e) => setIsIdentifiable(e.target.checked)}
              style={{ width: 'auto', cursor: 'pointer' }}
            />
            <label htmlFor="cfg-identifiable" style={{ marginBottom: 0, cursor: 'pointer', fontSize: '0.85rem' }}>
              Autoriser les autres participants à m'identifier par mon visage
            </label>
          </div>

          <div className="form-group">
            <label htmlFor="cfg-code">Code Contributeur (Si vous êtes un ami photographe)</label>
            <input 
              type="text" 
              id="cfg-code"
              className="form-control"
              placeholder="Entrez le code pour uploader des photos"
              value={shareCode}
              onChange={(e) => setShareCode(e.target.value)}
            />
          </div>

          {errorMsg && (
            <div style={{ color: 'var(--color-danger)', fontSize: '0.85rem', marginBottom: '1.25rem', textAlign: 'center' }}>
              {errorMsg}
            </div>
          )}

          {/* Actions */}
          <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
            <button type="button" className="btn btn-secondary flex-1" onClick={onCancel} disabled={isAnalyzing}>
              Retour
            </button>
            <button type="submit" className="btn flex-1" disabled={isAnalyzing || (imageSrc && !descriptor)}>
              {isAnalyzing ? 'Validation IA...' : 'Valider & Rejoindre'}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}
