import React, { useState, useEffect } from 'react';
import { Users, Search, Image as ImageIcon, ArrowLeft } from 'lucide-react';

export default function ContributorsList({ event }) {
  const [contributors, setContributors] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedContributor, setSelectedContributor] = useState(null);
  const [contributorPhotos, setContributorPhotos] = useState([]);
  const [isLoadingPhotos, setIsLoadingPhotos] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null);

  // Load contributors list for this specific event
  useEffect(() => {
    fetchContributors();
  }, [event]);

  const fetchContributors = async () => {
    try {
      const res = await fetch(`/api/contributors/${event.id}`);
      const data = await res.json();
      if (data.success) {
        setContributors(data.contributors);
      }
    } catch (err) {
      console.error('Error fetching contributors:', err);
    }
  };

  // Load contributor's photos when selected
  useEffect(() => {
    if (selectedContributor) {
      fetchContributorPhotos();
    }
  }, [selectedContributor, event]);

  const fetchContributorPhotos = async () => {
    setIsLoadingPhotos(true);
    try {
      const res = await fetch(`/api/photos-by-uploader/${event.id}/${selectedContributor.id}`);
      const data = await res.json();
      if (data.success) {
        setContributorPhotos(data.photos);
      }
    } catch (err) {
      console.error('Error fetching photos:', err);
    } finally {
      setIsLoadingPhotos(false);
    }
  };

  const filteredContributors = contributors.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.role.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="contributors-list-container animate-fade-in" style={{ marginTop: '1rem' }}>
      
      {/* 1. List View */}
      {!selectedContributor ? (
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h1 style={{ fontSize: '1.8rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Users className="text-secondary" /> Photographes & Collaborateurs
              </h1>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Les membres de cet événement accrédités pour partager des clichés.</p>
            </div>
          </div>

          {/* Search */}
          <div className="search-container">
            <div className="search-input-wrapper">
              <Search className="search-input-icon" size={18} />
              <input 
                type="text" 
                className="form-control search-input" 
                placeholder="Rechercher par nom ou relation..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {filteredContributors.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '4rem 2rem', color: 'var(--text-muted)' }}>
              <Users size={48} style={{ marginBottom: '1rem', opacity: 0.5 }} />
              <h3>Aucun contributeur</h3>
              <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
                Personne n'a encore rejoint cet événement en tant que contributeur avec le code de partage.
              </p>
            </div>
          ) : (
            <div className="contributors-grid">
              {filteredContributors.map(c => (
                <div 
                  key={c.id} 
                  className="glass-card contributor-list-card"
                  onClick={() => setSelectedContributor(c)}
                >
                  <img src={c.selfiePath} alt={c.name} className="contributor-list-avatar" />
                  <div className="contributor-list-info">
                    <h3>{c.name}</h3>
                    <p className="profile-role" style={{ fontSize: '0.7rem', padding: '0.15rem 0.5rem', marginBottom: 0 }}>
                      {c.role}
                    </p>
                    {c.bio && (
                      <p style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: 'var(--text-muted)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '200px' }}>
                        {c.bio}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* 2. Contributor's Gallery View */
        <div className="animate-fade-in">
          <button 
            className="btn btn-secondary" 
            style={{ marginBottom: '1.5rem', padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
            onClick={() => setSelectedContributor(null)}
          >
            <ArrowLeft size={14} /> Retour à la liste
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '2rem' }}>
            {/* Sidebar */}
            <div style={{ gridColumn: 'span 4' }}>
              <div className="glass-card profile-card">
                <img src={selectedContributor.selfiePath} alt={selectedContributor.name} className="profile-avatar" style={{ borderColor: 'var(--color-secondary)' }} />
                <div>
                  <h2 className="profile-name">{selectedContributor.name}</h2>
                  <span className="profile-role" style={{ background: 'rgba(6, 182, 212, 0.1)', color: 'var(--color-secondary)' }}>
                    {selectedContributor.role}
                  </span>
                  {selectedContributor.bio && (
                    <p className="profile-bio" style={{ marginTop: '1rem' }}>"{selectedContributor.bio}"</p>
                  )}
                </div>
              </div>
            </div>

            {/* Gallery Grid */}
            <div style={{ gridColumn: 'span 8' }}>
              <div className="glass-card">
                <div className="gallery-header">
                  <h2>Photos de {selectedContributor.name} ({contributorPhotos.length})</h2>
                </div>

                {isLoadingPhotos ? (
                  <div className="ai-status-bar">
                    <div className="loader-spinner"></div>
                    <span>Chargement de la galerie...</span>
                  </div>
                ) : contributorPhotos.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '4rem 2rem', color: 'var(--text-muted)' }}>
                    <ImageIcon size={48} style={{ marginBottom: '1rem', opacity: 0.5 }} />
                    <h3>Aucune photo</h3>
                    <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
                      Ce contributeur n'a pas encore ajouté de photos dans cet événement.
                    </p>
                  </div>
                ) : (
                  <div className="gallery-grid">
                    {contributorPhotos.map(photo => (
                      <div 
                        key={photo.id} 
                        className="gallery-item"
                        onClick={() => setSelectedPhoto(photo)}
                      >
                        <img src={photo.path} alt="Événement" className="gallery-img" />
                        <div className="gallery-item-overlay">
                          <div className="gallery-item-info">
                            <span className="gallery-item-date">
                              Le {new Date(photo.uploadedAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {selectedPhoto && (
        <div className="lightbox-modal animate-fade-in" onClick={() => setSelectedPhoto(null)}>
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <button className="lightbox-close" onClick={() => setSelectedPhoto(null)}>✕</button>
            <div className="lightbox-img-wrapper">
              <img src={selectedPhoto.path} alt="Agrandissement" className="lightbox-img" />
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
