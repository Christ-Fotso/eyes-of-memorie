import React, { useState, useEffect } from 'react';
import { Sparkles, Calendar, Plus, DoorOpen, Image as ImageIcon, Heart, Gift, GlassWater, Landmark } from 'lucide-react';

export default function EventSelector({ currentUser, onSelectEvent, onJoinConfig }) {
  const [createdEvents, setCreatedEvents] = useState([]);
  const [joinedEvents, setJoinedEvents] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Form States
  const [eventName, setEventName] = useState('');
  const [eventType, setEventType] = useState('Mariage');
  const [eventDate, setEventDate] = useState(new Date().toISOString().split('T')[0]);
  const [eventCodeInput, setEventCodeInput] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    fetchEvents();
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
          creatorId: currentUser.id
        })
      });
      const data = await res.json();

      if (data.success) {
        setShowCreateModal(false);
        setEventName('');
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
          <h1 style={{ fontSize: '2.5rem', background: 'linear-gradient(135deg, #fff 30%, #c084fc 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Vos Événements
          </h1>
          <p style={{ color: 'var(--text-muted)' }}>Créez ou rejoignez un événement pour retrouver toutes vos photos.</p>
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <button className="btn btn-secondary" onClick={() => setShowJoinModal(true)}>
            <DoorOpen size={16} /> Rejoindre par Code
          </button>
          <button className="btn" onClick={() => setShowCreateModal(true)}>
            <Plus size={16} /> Créer un Événement
          </button>
        </div>
      </div>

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
        <div className="lightbox-modal animate-fade-in" onClick={() => setShowCreateModal(false)}>
          <div className="glass-card" style={{ maxWidth: '400px', width: '90%', background: '#0e0b1e' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: '1.5rem' }}>Créer un Événement</h2>
            <form onSubmit={handleCreateEvent}>
              <div className="form-group">
                <label>Nom de l'événement</label>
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
                <label>Type d'événement</label>
                <select 
                  className="form-control"
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                  style={{ background: '#1c1735' }}
                >
                  <option value="Mariage">Mariage 💍</option>
                  <option value="Anniversaire">Anniversaire 🎂</option>
                  <option value="Soirée">Soirée / Fête 🥳</option>
                  <option value="Autre">Autre 🌟</option>
                </select>
              </div>

              <div className="form-group">
                <label>Date de l'événement</label>
                <input 
                  type="date" 
                  className="form-control" 
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  required
                />
              </div>

              {formError && <p style={{ color: 'var(--color-danger)', fontSize: '0.85rem', marginBottom: '1rem' }}>{formError}</p>}

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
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
        <div className="lightbox-modal animate-fade-in" onClick={() => setShowJoinModal(false)}>
          <div className="glass-card" style={{ maxWidth: '400px', width: '90%', background: '#0e0b1e' }} onClick={(e) => e.stopPropagation()}>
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
                  style={{ textTransform: 'uppercase', textAlign: 'center', fontSize: '1.5rem', letterSpacing: '0.2em' }}
                  required
                />
              </div>

              {formError && <p style={{ color: 'var(--color-danger)', fontSize: '0.85rem', marginBottom: '1rem' }}>{formError}</p>}

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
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

    </div>
  );
}
