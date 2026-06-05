import React from 'react';
import { ArrowLeft, FileText } from 'lucide-react';

export default function TermsOfService({ onBack }) {
  return (
    <div className="app-container" style={{ overflowY: 'auto', padding: '2rem 1rem' }}>
      <div className="glowing-bg-orbs">
        <div className="orb orb-1"></div>
      </div>
      
      <div style={{ maxWidth: '800px', margin: '0 auto', background: 'var(--bg-card)', padding: '2.5rem', borderRadius: '1rem', border: '1px solid var(--glass-border)' }}>
        <button onClick={onBack} className="btn-link" style={{ marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ArrowLeft size={16} /> Retour à l'accueil
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
          <FileText size={32} className="text-accent" />
          <h1 style={{ fontSize: '2rem', margin: 0, color: 'var(--text-main)' }}>Conditions d'Utilisation</h1>
        </div>

        <div style={{ color: 'var(--text-secondary)', lineHeight: '1.6', fontSize: '0.95rem' }}>
          <p>Dernière mise à jour : {new Date().toLocaleDateString('fr-FR')}</p>
          
          <h2 style={{ color: 'var(--text-main)', marginTop: '2rem', fontSize: '1.3rem' }}>1. Acceptation des conditions</h2>
          <p>En accédant et en utilisant l'application Eyes of Memorie, vous acceptez d'être lié par ces Conditions d'Utilisation. Si vous n'acceptez pas ces termes, veuillez ne pas utiliser l'application.</p>
          
          <h2 style={{ color: 'var(--text-main)', marginTop: '1.5rem', fontSize: '1.3rem' }}>2. Objectif du service</h2>
          <p>Eyes of Memorie est une plateforme collaborative destinée à faciliter le partage de photos lors d'événements privés. L'application met à disposition des outils locaux de filtrage par reconnaissance faciale pour aider les invités à retrouver les photos où ils apparaissent.</p>

          <h2 style={{ color: 'var(--text-main)', marginTop: '1.5rem', fontSize: '1.3rem' }}>3. Responsabilité de l'utilisateur</h2>
          <p>Vous êtes responsable de toutes les photos que vous téléchargez ou partagez via la plateforme. Vous vous engagez à ne télécharger aucun contenu illégal, offensant ou qui viole les droits d'auteur ou le droit à l'image des autres participants.</p>

          <h2 style={{ color: 'var(--text-main)', marginTop: '1.5rem', fontSize: '1.3rem' }}>4. Clause de non-responsabilité</h2>
          <p>Le service de reconnaissance faciale est fourni tel quel, exécuté sur l'appareil du client. Bien que nous nous efforcions d'offrir une précision maximale, Eyes of Memorie ne garantit pas que toutes les photos d'une personne seront détectées avec une exactitude de 100%.</p>

          <h2 style={{ color: 'var(--text-main)', marginTop: '1.5rem', fontSize: '1.3rem' }}>5. Résiliation</h2>
          <p>Les organisateurs d'un événement se réservent le droit de révoquer l'accès d'un utilisateur à leur galerie privée en cas de comportement inapproprié ou de non-respect des présentes conditions.</p>
        </div>
      </div>
    </div>
  );
}
