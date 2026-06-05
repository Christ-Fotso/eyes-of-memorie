import React from 'react';
import { ArrowLeft, Shield } from 'lucide-react';

export default function PrivacyPolicy({ onBack }) {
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
          <Shield size={32} className="text-accent" />
          <h1 style={{ fontSize: '2rem', margin: 0, color: 'var(--text-main)' }}>Politique de Confidentialité</h1>
        </div>

        <div style={{ color: 'var(--text-secondary)', lineHeight: '1.6', fontSize: '0.95rem' }}>
          <p>Dernière mise à jour : {new Date().toLocaleDateString('fr-FR')}</p>
          
          <h2 style={{ color: 'var(--text-main)', marginTop: '2rem', fontSize: '1.3rem' }}>1. Collecte des données</h2>
          <p>L'application Eyes of Memorie collecte votre adresse e-mail et votre nom complet lors de la connexion via Google ou de la création de votre compte. Ces informations sont nécessaires pour vous authentifier et protéger l'accès aux galeries privées des événements.</p>
          
          <h2 style={{ color: 'var(--text-main)', marginTop: '1.5rem', fontSize: '1.3rem' }}>2. Utilisation de la biométrie faciale</h2>
          <p>L'application utilise un système de reconnaissance faciale 100% local (exécuté sur votre propre appareil). <strong>Aucune donnée biométrique, empreinte faciale ou "Selfie" de référence n'est envoyé, stocké ou traité sur nos serveurs.</strong> L'intelligence artificielle analyse les photos directement dans la mémoire vive de votre téléphone ou de votre ordinateur.</p>

          <h2 style={{ color: 'var(--text-main)', marginTop: '1.5rem', fontSize: '1.3rem' }}>3. Stockage des photos d'événements</h2>
          <p>Les photos téléchargées par les organisateurs et les contributeurs sont stockées de manière sécurisée et ne sont accessibles qu'aux membres ayant rejoint l'événement via un code de ralliement ou un lien d'invitation.</p>

          <h2 style={{ color: 'var(--text-main)', marginTop: '1.5rem', fontSize: '1.3rem' }}>4. Partage des données</h2>
          <p>Nous ne vendons, n'échangeons ni ne louons vos informations d'identification personnelle à des tiers.</p>

          <h2 style={{ color: 'var(--text-main)', marginTop: '1.5rem', fontSize: '1.3rem' }}>5. Vos droits</h2>
          <p>Vous avez le droit de demander la suppression totale de votre compte et de toutes les données associées en contactant l'organisateur de l'événement ou via les paramètres de votre espace Clerk.</p>
        </div>
      </div>
    </div>
  );
}
