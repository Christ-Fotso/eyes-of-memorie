import React, { useState, useEffect } from 'react';
import { ArrowLeft, Trash2, ShieldAlert, CreditCard, RefreshCw, LogOut } from 'lucide-react';
import { useDialog } from '../contexts/DialogContext';

export default function SubscriptionManager({ currentUser, onBack, onLogout }) {
  const [quotaData, setQuotaData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const { showAlert, showConfirm } = useDialog();

  const fetchQuota = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/user/quota', {
        headers: { 'X-User-Id': currentUser.id }
      });
      const data = await res.json();
      if (data.success) {
        setQuotaData(data.quota);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchQuota();
  }, []);

  const handleUnsubscribe = async () => {
    const confirmed = await showConfirm({
      title: 'Résilier l\'abonnement',
      message: 'Voulez-vous vraiment résilier votre abonnement premium ? Vos quotas repasseront au plan Gratuit (10 GB).',
      confirmText: 'Oui, résilier',
      variant: 'warning'
    });
    if (!confirmed) return;
    setIsLoading(true);
    setError('');
    setMessage('');
    try {
      const res = await fetch('/api/payments/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id })
      });
      const data = await res.json();
      if (data.success) {
        setMessage(data.message);
        fetchQuota();
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Erreur lors de la résiliation.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearStorage = async () => {
    const confirmed = await showConfirm({
      title: 'Nettoyer le stockage',
      message: 'ATTENTION: Cette action va supprimer définitivement toutes les photos importées dans les événements que vous organisez. Cette action est irréversible. Voulez-vous continuer ?',
      confirmText: 'Oui, tout supprimer',
      variant: 'danger'
    });
    if (!confirmed) return;
    setIsLoading(true);
    setError('');
    setMessage('');
    try {
      const res = await fetch('/api/user/clear-storage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id })
      });
      const data = await res.json();
      if (data.success) {
        setMessage(data.message);
        fetchQuota();
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Erreur lors du nettoyage du stockage.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch('/api/user/delete-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id })
      });
      const data = await res.json();
      if (data.success) {
        await showAlert({
          title: 'Compte supprimé',
          message: 'Votre compte a été supprimé avec succès. Au revoir !',
          variant: 'success'
        });
        if (onLogout) {
          onLogout();
        } else {
          window.location.href = '/';
        }
      } else {
        setError(data.error);
        setIsLoading(false);
      }
    } catch (err) {
      setError('Erreur lors de la suppression du compte.');
      setIsLoading(false);
    }
  };

  return (
    <div className="subscription-manager-container animate-fade-in" style={{ padding: '2rem 1.5rem', maxWidth: '680px', margin: '0 auto' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2rem' }}>
        <button className="btn btn-secondary btn-sm" onClick={onBack} style={{ padding: '0.45rem 0.65rem' }}>
          <ArrowLeft size={16} />
        </button>
        <div>
          <h2 style={{ fontSize: '1.5rem', margin: 0 }}>Gestion du Compte & Premium</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Gérez votre abonnement, nettoyez votre espace ou résiliez votre compte</p>
        </div>
      </div>

      {message && (
        <div className="upload-error-banner" style={{ background: 'rgba(16, 185, 129, 0.08)', borderColor: 'rgba(16, 185, 129, 0.2)', color: 'var(--color-success)', marginBottom: '1.5rem' }}>
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="upload-error-banner" style={{ marginBottom: '1.5rem' }}>
          <span>{error}</span>
        </div>
      )}

      {/* Subscription Card */}
      <div className="glass-card" style={{ padding: '1.5rem', borderRadius: '16px', marginBottom: '1.5rem' }}>
        <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CreditCard size={18} className="text-secondary" /> Mon Abonnement Actuel
        </h3>

        {quotaData ? (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                <span style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                  Plan {quotaData.plan === 'free' ? 'Gratuit' : quotaData.plan === 'starter' ? 'Starter' : 'Pro'}
                </span>
                <span className={`plan-badge plan-badge--${quotaData.plan}`} style={{ fontSize: '0.65rem' }}>
                  {quotaData.plan === 'free' ? 'Base' : 'Premium'}
                </span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Espace disponible : <strong>{(quotaData.storageQuotaBytes / 1e9).toFixed(0)} GB</strong> • 
                Utilisé : <strong>{(quotaData.storageUsedBytes / 1e9).toFixed(2)} GB ({quotaData.percentUsed}%)</strong>
              </p>
            </div>
            
            {quotaData.plan !== 'free' && (
              <button 
                className="btn btn-secondary btn-sm"
                onClick={handleUnsubscribe}
                disabled={isLoading}
                style={{ background: 'rgba(239, 68, 68, 0.08)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.15)' }}
              >
                Se désabonner
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <RefreshCw size={14} className="loader-spinner" />
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Chargement des données...</span>
          </div>
        )}
      </div>

      {/* Danger Zone */}
      <div className="glass-card" style={{ padding: '1.5rem', borderRadius: '16px', border: '1px solid rgba(239, 68, 68, 0.25)', background: 'rgba(239, 68, 68, 0.02)' }}>
        <h3 style={{ fontSize: '1.1rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ef4444' }}>
          <ShieldAlert size={18} /> Zone de Danger
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {/* Action: Clear Storage */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid rgba(239, 68, 68, 0.1)', paddingBottom: '1.25rem' }}>
            <div style={{ flex: 1, minWidth: '240px' }}>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 700, margin: '0 0 0.25rem 0' }}>Vider l'espace de stockage</h4>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
                Supprime définitivement toutes les photos téléversées dans les événements que vous organisez. Utile pour libérer de la place sans résilier le compte.
              </p>
            </div>
            <button 
              className="btn btn-secondary btn-sm"
              onClick={handleClearStorage}
              disabled={isLoading}
              style={{ background: 'rgba(239, 68, 68, 0.08)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.15)' }}
            >
              Vider le Stockage
            </button>
          </div>

          {/* Action: Delete Account */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ flex: 1, minWidth: '240px' }}>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 700, margin: '0 0 0.25rem 0' }}>Supprimer mon compte</h4>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
                Supprime définitivement votre compte, tous vos événements et toutes vos photos stockées. Cette opération est immédiate et irréversible.
              </p>
            </div>
            
            {!showConfirmDelete ? (
              <button 
                className="btn btn-sm"
                onClick={() => setShowConfirmDelete(true)}
                style={{ background: '#ef4444', color: '#fff' }}
              >
                Supprimer le compte
              </button>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'flex-end' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#ef4444' }}>Êtes-vous absolument sûr ?</span>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => setShowConfirmDelete(false)}>Annuler</button>
                  <button className="btn btn-sm" onClick={handleDeleteAccount} style={{ background: '#b91c1c', color: '#fff' }}>Oui, Supprimer</button>
                </div>
              </div>
            )}

          </div>

        </div>
      </div>

    </div>
  );
}
