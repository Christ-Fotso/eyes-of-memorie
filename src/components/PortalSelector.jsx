import React from 'react';
import { Camera, Search, Settings } from 'lucide-react';

export default function PortalSelector({ onSelectPortal }) {
  return (
    <div className="portal-selector animate-fade-in">
      <div className="portal-title-area">
        <h1>Eyes of Memorie</h1>
        <p>Retrouvez instantanément vos souvenirs grâce à la reconnaissance faciale.</p>
      </div>

      <div className="portals-grid">
        {/* Guest Portal */}
        <div 
          className="glass-card portal-card" 
          onClick={() => onSelectPortal('guest')}
        >
          <div className="portal-icon">
            <Camera size={36} />
          </div>
          <h2>Espace Invité</h2>
          <p>Se connecter par visage, s'enregistrer et accéder à votre galerie photo personnalisée de la soirée.</p>
          <button className="btn w-full">Y accéder</button>
        </div>

        {/* Guest Lookup */}
        <div 
          className="glass-card portal-card lookup" 
          onClick={() => onSelectPortal('lookup')}
        >
          <div className="portal-icon">
            <Search size={36} />
          </div>
          <h2>Qui est-ce ?</h2>
          <p>Uploader ou prendre en photo quelqu'un au mariage pour identifier ses informations et contacts publics.</p>
          <button className="btn btn-accent w-full">Identifier quelqu'un</button>
        </div>

        {/* Organizer Portal */}
        <div 
          className="glass-card portal-card organizer" 
          onClick={() => onSelectPortal('organizer')}
        >
          <div className="portal-icon">
            <Settings size={36} />
          </div>
          <h2>Organisateur</h2>
          <p>Espace administration pour téléverser les photos de mariage en masse, gérer les codes et voir les statistiques.</p>
          <button className="btn btn-cyan w-full">Gérer l'événement</button>
        </div>
      </div>
    </div>
  );
}
