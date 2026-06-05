import React, { useState, useRef, useEffect } from 'react';
import { Camera, Upload, Search, UserCheck, UserX, AlertTriangle } from 'lucide-react';
import { detectSingleFaceDescriptor, resizeImageToMax } from '../utils/faceApi';

export default function GuestLookup({ event, modelsLoaded }) {
  const [authMethod, setAuthMethod] = useState('webcam'); // 'webcam' or 'file'
  const [imageSrc, setImageSrc] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [identifiedGuest, setIdentifiedGuest] = useState(null);
  const [confidence, setConfidence] = useState(0);
  const [notFound, setNotFound] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [webcamStatus, setWebcamStatus] = useState('unknown'); // 'unknown', 'allowed', 'denied', 'unsupported'

  // Refs
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  // Monitor webcam support and start webcam if selected
  useEffect(() => {
    const isCameraSupported = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    
    if (!isCameraSupported) {
      setWebcamStatus('unsupported');
      setAuthMethod('file');
      return;
    }

    if (authMethod === 'webcam' && !imageSrc && !identifiedGuest && !notFound) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [authMethod, imageSrc, identifiedGuest, notFound]);

  const startCamera = async () => {
    try {
      setErrorMsg('');
      setWebcamStatus('unknown');
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 640 }, 
          height: { ideal: 480 },
          facingMode: 'environment' // default to back camera if available for lookup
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
      console.error('Error starting camera in lookup:', err);
      setWebcamStatus('denied');
      setErrorMsg('Impossible d\'ouvrir la caméra. Veuillez utiliser l\'importation de fichier.');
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
      
      // Draw standard (no mirroring needed if capturing someone else, but let's keep it simple)
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);

      const dataUrl = canvas.toDataURL('image/jpeg');
      setImageSrc(dataUrl);
      stopCamera();
      identifyFace(dataUrl);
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
      identifyFace(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const identifyFace = async (src) => {
    setIsAnalyzing(true);
    setErrorMsg('');
    setNotFound(false);
    setIdentifiedGuest(null);

    try {
      const img = new Image();
      img.src = src;
      await new Promise((resolve) => {
        img.onload = resolve;
      });

      const resizedCanvas = resizeImageToMax(img, 800);
      const faceData = await detectSingleFaceDescriptor(resizedCanvas);

      if (!faceData) {
        throw new Error('Aucun visage détecté. Veuillez cadrer le visage de plus près.');
      }

      // Query database for face specifically in this event
      const res = await fetch('/api/identify-guest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: event.id, descriptor: faceData.descriptor })
      });
      const data = await res.json();

      if (data.success) {
        setIdentifiedGuest(data.guest);
        setConfidence(data.confidence);
      } else {
        setNotFound(true);
      }
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Erreur lors de l\'identification.');
      setImageSrc(null);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleReset = () => {
    setImageSrc(null);
    setIdentifiedGuest(null);
    setNotFound(false);
    setConfidence(0);
    setErrorMsg('');
  };

  return (
    <div className="guest-lookup-container animate-fade-in" style={{ maxWidth: '600px', margin: '1rem auto 0 auto' }}>
      <div className="glass-card text-center">
        <h1 style={{ fontSize: '1.8rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
          <Search className="text-accent" /> Qui est-ce ?
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
          Photographiez un invité pour découvrir son profil et sa relation avec l'événement.
        </p>

        {webcamStatus === 'unsupported' && !imageSrc && !identifiedGuest && !notFound && (
          <div className="ai-status-bar" style={{ background: 'rgba(245, 158, 11, 0.1)', borderColor: 'rgba(245, 158, 11, 0.2)', marginBottom: '1.5rem', display: 'flex', alignItems: 'flex-start', gap: '0.5rem', textAlign: 'left' }}>
            <AlertTriangle size={18} className="text-warning" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <span style={{ fontWeight: 600, color: 'var(--color-warning)' }}>Caméra restreinte :</span>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                L'accès à la caméra requiert une connexion sécurisée (HTTPS). Veuillez importer une photo de votre galerie pour identifier l'invité.
              </p>
            </div>
          </div>
        )}

        {!imageSrc && !identifiedGuest && !notFound ? (
          !modelsLoaded ? (
            <div style={{ textAlign: 'center', padding: '2rem 1.5rem', background: 'var(--glass-bg)', border: '1px dashed var(--glass-border)', borderRadius: '12px', maxWidth: '360px', margin: '0 auto' }}>
              <div className="loader-spinner" style={{ margin: '0 auto 1rem auto' }}></div>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Initialisation de la détection faciale (IA)...</span>
            </div>
          ) : (
            <div>
              {/* Method Selector */}
              {webcamStatus !== 'unsupported' && (
                <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', maxWidth: '320px', margin: '0 auto 1.5rem auto' }}>
                  <button 
                    type="button"
                    className={`btn flex-1 btn-sm ${authMethod === 'webcam' ? 'btn-accent' : 'btn-secondary'}`}
                    onClick={() => setAuthMethod('webcam')}
                  >
                    <Camera size={16} /> Caméra
                  </button>
                  <button 
                    type="button"
                    className={`btn flex-1 btn-sm ${authMethod === 'file' ? 'btn-accent' : 'btn-secondary'}`}
                    onClick={() => setAuthMethod('file')}
                  >
                    <Upload size={16} /> Importer
                  </button>
                </div>
              )}

              {authMethod === 'webcam' && webcamStatus !== 'unsupported' ? (
                <div>
                  <div className="webcam-container" style={{ maxWidth: '360px' }}>
                    <video ref={videoRef} className="webcam-video" autoPlay playsInline muted style={{ transform: 'none' /* No mirror for back camera lookup */ }}></video>
                    <div className="webcam-overlay">
                      <div className="webcam-face-indicator" style={{ borderColor: 'var(--color-accent)' }}></div>
                    </div>
                  </div>
                  {isAnalyzing ? (
                    <div className="ai-status-bar" style={{ background: 'rgba(236, 72, 153, 0.1)', borderColor: 'rgba(236, 72, 153, 0.2)', maxWidth: '360px', margin: '0 auto' }}>
                      <div className="loader-spinner" style={{ borderTopColor: 'var(--color-accent)' }}></div>
                      <span>Recherche de la personne...</span>
                    </div>
                  ) : (
                    <button className="btn btn-accent w-full" onClick={capturePhoto} style={{ maxWidth: '360px', margin: '0 auto', display: 'flex' }}>
                      Identifier
                    </button>
                  )}
                </div>
              ) : (
                <div>
                  <div 
                    className="dropzone"
                    onClick={() => fileInputRef.current && fileInputRef.current.click()}
                    style={{ maxWidth: '360px', margin: '0 auto' }}
                  >
                    <Upload size={32} className="dropzone-icon" style={{ color: 'var(--color-accent)' }} />
                    <p style={{ fontSize: '0.85rem' }}>Sélectionner une photo</p>
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      className="file-input" 
                      accept="image/*"
                      onChange={handleFileChange}
                    />
                  </div>
                  {isAnalyzing && (
                    <div className="ai-status-bar" style={{ marginTop: '1rem', background: 'rgba(236, 72, 153, 0.1)', borderColor: 'rgba(236, 72, 153, 0.2)', maxWidth: '360px', margin: '1rem auto 0 auto' }}>
                      <div className="loader-spinner" style={{ borderTopColor: 'var(--color-accent)' }}></div>
                      <span>Identification...</span>
                    </div>
                  )}
                </div>
              )}

              {errorMsg && (
                <div style={{ color: 'var(--color-danger)', fontSize: '0.9rem', marginTop: '1rem' }}>
                  {errorMsg}
                </div>
              )}
            </div>
          )
        ) : null}

        {/* 1. Guest Identified Card */}
        {identifiedGuest && (
          <div className="animate-fade-in" style={{ padding: '1rem 0' }}>
            <div className="profile-card" style={{ gap: '1rem' }}>
              <div style={{ position: 'relative' }}>
                <img src={identifiedGuest.selfiePath} alt={identifiedGuest.name} className="profile-avatar" style={{ borderColor: 'var(--color-accent)', width: '130px', height: '130px' }} />
                <span 
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    right: 0,
                    background: 'var(--color-accent)',
                    color: '#fff',
                    borderRadius: '50%',
                    padding: '0.3rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 0 10px rgba(236, 72, 153, 0.5)'
                  }}
                >
                  <UserCheck size={16} />
                </span>
              </div>
              <div>
                <h2 style={{ fontSize: '1.6rem' }}>{identifiedGuest.name}</h2>
                <span className="profile-role" style={{ background: 'rgba(236, 72, 153, 0.1)', color: 'var(--color-accent)' }}>
                  {identifiedGuest.role}
                </span>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '0.4rem' }}>
                  Correspondance : {confidence}%
                </p>
                {identifiedGuest.bio ? (
                  <p className="profile-bio" style={{ marginTop: '1rem' }}>"{identifiedGuest.bio}"</p>
                ) : (
                  <p className="profile-bio" style={{ marginTop: '1rem', fontStyle: 'italic' }}>Aucune biographie renseignée.</p>
                )}
              </div>

              <div style={{ width: '100%', marginTop: '1.5rem' }}>
                <button className="btn btn-secondary w-full" onClick={handleReset}>
                  Identifier quelqu'un d'autre
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 2. Face Not Found State */}
        {notFound && (
          <div className="animate-fade-in" style={{ padding: '1.5rem 1rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', color: 'var(--text-muted)' }}>
              <div 
                style={{
                  width: '70px',
                  height: '70px',
                  borderRadius: '50%',
                  background: 'rgba(239, 68, 68, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-danger)'
                }}
              >
                <UserX size={36} />
              </div>
              <h2>Visage non reconnu</h2>
              <p style={{ maxWidth: '360px', fontSize: '0.9rem' }}>
                Cette personne ne s'est pas enregistrée pour cet événement ou la photo n'est pas nette.
              </p>
              
              <div style={{ display: 'flex', gap: '1rem', width: '100%', marginTop: '1.5rem' }}>
                <button className="btn btn-secondary flex-1" onClick={handleReset}>
                  Réessayer
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
