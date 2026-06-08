import React, { useState } from 'react';
import { X, Check, Sparkles, ShieldCheck, CreditCard, Loader2 } from 'lucide-react';

export default function UpgradeModal({ isOpen, onClose, currentUser, activeEvent, onUpgradeSuccess }) {
  const [activeTab, setActiveTab] = useState('subscription'); // 'subscription' | 'event'
  const [billingCycle, setBillingCycle] = useState('yearly'); // 'monthly' | 'yearly'
  const [selectedPlan, setSelectedPlan] = useState(null); // plan object to checkout
  const [checkoutStep, setCheckoutStep] = useState('plans'); // 'plans' | 'payment' | 'processing' | 'success'
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const subscriptionPlans = [
    {
      id: 'free',
      name: 'Gratuit',
      price: '0€',
      period: '',
      color: 'var(--text-muted)',
      badge: 'Plan Actuel',
      quota: '10 GB',
      features: [
        'Queue d\'upload (2 slots simultanés)',
        'Redimensionnement auto des photos (1920px max)',
        'Scan IA de visages local',
        'Sélection multiple & Téléchargement direct'
      ]
    },
    {
      id: 'starter',
      name: '⭐ Starter',
      price: billingCycle === 'yearly' ? '19.99€' : '2.99€',
      period: billingCycle === 'yearly' ? '/ an' : '/ mois',
      color: '#c9a227',
      badge: 'Populaire',
      quota: '50 GB',
      features: [
        'Espace total de stockage augmenté à 50 GB',
        'Queue d\'upload accélérée (3 slots simultanés)',
        'Qualité originale (aucun redimensionnement)',
        'Support standard sous 48h'
      ]
    },
    {
      id: 'pro',
      name: '🚀 Pro',
      price: billingCycle === 'yearly' ? '49.99€' : '5.99€',
      period: billingCycle === 'yearly' ? '/ an' : '/ mois',
      color: '#7c3aed',
      badge: 'Professionnel',
      quota: '100 GB',
      features: [
        'Espace total de stockage augmenté à 100 GB',
        'Queue d\'upload accélérée (3 slots simultanés)',
        'Qualité originale (aucun redimensionnement)',
        'Support prioritaire premium sous 12h'
      ]
    }
  ];

  const eventPlans = [
    {
      id: 'event_s',
      name: '📦 Event S',
      price: '9.99€',
      period: '/ 3 mois',
      color: '#06b6d4',
      quota: '25 GB',
      features: [
        'Stockage dédié de 25 GB pour cet événement',
        'Valable pendant 3 mois',
        'Qualité originale (aucun redimensionnement)',
        'Scan IA ultra-rapide'
      ]
    },
    {
      id: 'event_m',
      name: '📦 Event M',
      price: '19.99€',
      period: '/ 3 mois',
      color: '#3b82f6',
      badge: 'Recommandé',
      quota: '60 GB',
      features: [
        'Stockage dédié de 60 GB pour cet événement',
        'Valable pendant 3 mois',
        'Idéal pour les mariages et soirées privées',
        'Scan IA ultra-rapide'
      ]
    },
    {
      id: 'event_l',
      name: '📦 Event L',
      price: '29.99€',
      period: '/ 4 mois',
      color: '#ec4899',
      quota: '100 GB',
      features: [
        'Stockage dédié de 100 GB pour cet événement',
        'Valable pendant 4 mois',
        'Idéal pour les festivals et grands événements publics',
        'Scan IA ultra-rapide'
      ]
    }
  ];

  const handleSelectPlan = (plan) => {
    if (plan.id === 'free') return; // Cannot purchase free plan
    setSelectedPlan(plan);
    setCheckoutStep('payment');
    setError('');
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (!cardNumber || !expiry || !cvc) {
      setError('Veuillez remplir tous les champs de paiement.');
      return;
    }

    setCheckoutStep('processing');
    setError('');

    try {
      const isEventPlan = selectedPlan.id.startsWith('event_');
      const payload = {
        plan: selectedPlan.id,
        amount: parseFloat(selectedPlan.price),
        userId: isEventPlan ? null : currentUser.id,
        eventId: isEventPlan ? activeEvent?.id : null
      };

      const res = await fetch('/api/payments/mock-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setCheckoutStep('success');
        if (onUpgradeSuccess) {
          onUpgradeSuccess(data.quotaBytes, selectedPlan.id);
        }
      } else {
        throw new Error(data.error || 'Erreur lors de la validation du paiement.');
      }
    } catch (err) {
      console.error(err);
      setError(err.message || 'Le paiement a échoué. Veuillez réessayer.');
      setCheckoutStep('payment');
    }
  };

  return (
    <div className="share-modal-overlay" onClick={onClose} style={{ zIndex: 1100 }}>
      <div className="share-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '780px', width: '90%', maxHeight: '90vh', overflowY: 'auto' }}>
        
        {/* Close Button */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Sparkles size={20} className="text-secondary" /> Booster votre Stockage
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Trouvez la formule idéale pour stocker vos plus beaux souvenirs</p>
          </div>
          <button className="share-modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {checkoutStep === 'plans' && (
          <>
            {/* Tabs */}
            <div style={{ display: 'flex', background: 'var(--bg-elevated)', borderRadius: '99px', padding: '0.25rem', marginBottom: '1.5rem', gap: '0.25rem' }}>
              <button
                style={{
                  flex: 1,
                  padding: '0.5rem 1rem',
                  borderRadius: '99px',
                  border: 'none',
                  background: activeTab === 'subscription' ? 'var(--color-primary)' : 'transparent',
                  color: activeTab === 'subscription' ? 'white' : 'var(--text-secondary)',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
                onClick={() => setActiveTab('subscription')}
              >
                Abonnement Compte (Starter / Pro)
              </button>
              <button
                style={{
                  flex: 1,
                  padding: '0.5rem 1rem',
                  borderRadius: '99px',
                  border: 'none',
                  background: activeTab === 'event' ? 'var(--color-primary)' : 'transparent',
                  color: activeTab === 'event' ? 'white' : 'var(--text-secondary)',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
                onClick={() => setActiveTab('event')}
              >
                Payer à l'Événement (Single-Use)
              </button>
            </div>

            {/* Billing Cycle Toggle for Subscriptions */}
            {activeTab === 'subscription' && (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: billingCycle === 'monthly' ? 'var(--text-main)' : 'var(--text-muted)' }}>Mensuel</span>
                <button
                  type="button"
                  onClick={() => setBillingCycle(c => c === 'monthly' ? 'yearly' : 'monthly')}
                  style={{
                    width: '42px',
                    height: '24px',
                    borderRadius: '99px',
                    background: 'var(--color-primary)',
                    border: 'none',
                    position: 'relative',
                    cursor: 'pointer',
                    padding: '2px',
                    transition: 'all 0.2s',
                    outline: 'none'
                  }}
                >
                  <div
                    style={{
                      width: '20px',
                      height: '20px',
                      borderRadius: '50%',
                      background: 'white',
                      position: 'absolute',
                      top: '2px',
                      left: billingCycle === 'yearly' ? '20px' : '2px',
                      transition: 'all 0.2s'
                    }}
                  />
                </button>
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: billingCycle === 'yearly' ? 'var(--text-main)' : 'var(--text-muted)' }}>
                  Annuel <span style={{ fontSize: '0.7rem', color: '#10b981', background: 'rgba(16, 185, 129, 0.12)', padding: '0.1rem 0.4rem', borderRadius: '4px', marginLeft: '0.25rem' }}>-45%</span>
                </span>
              </div>
            )}

            {/* Plans Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '1rem' }}>
              {(activeTab === 'subscription' ? subscriptionPlans : eventPlans).map(plan => {
                const isCurrent = currentUser?.plan === plan.id || (activeEvent?.plan === plan.id);
                return (
                  <div
                    key={plan.id}
                    className="glass-card"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      border: isCurrent ? `2px solid ${plan.color}` : '1px solid var(--glass-border)',
                      position: 'relative',
                      overflow: 'hidden',
                      padding: '1.5rem 1.25rem',
                      borderRadius: '16px',
                      background: isCurrent ? 'rgba(255,255,255,0.03)' : 'var(--glass-bg)'
                    }}
                  >
                    {plan.badge && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '12px',
                          right: '12px',
                          background: plan.color,
                          color: '#fff',
                          fontSize: '0.65rem',
                          fontWeight: 800,
                          padding: '0.2rem 0.5rem',
                          borderRadius: '99px',
                          textTransform: 'uppercase'
                        }}
                      >
                        {plan.badge}
                      </div>
                    )}

                    <h4 style={{ fontSize: '1.1rem', fontWeight: 700, color: plan.color, marginBottom: '0.4rem' }}>
                      {plan.name}
                    </h4>

                    <div style={{ display: 'flex', alignItems: 'baseline', marginBottom: '0.75rem' }}>
                      <span style={{ fontSize: '1.75rem', fontWeight: 800 }}>{plan.price}</span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginLeft: '0.15rem' }}>{plan.period}</span>
                    </div>

                    <div style={{ background: 'var(--bg-elevated)', padding: '0.4rem 0.75rem', borderRadius: '8px', textAlign: 'center', fontSize: '0.85rem', fontWeight: 700, marginBottom: '1rem' }}>
                      ⚡ {plan.quota} stockage
                    </div>

                    <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 1.5rem 0', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {plan.features.map((feat, i) => (
                        <li key={i} style={{ fontSize: '0.75rem', display: 'flex', gap: '0.4rem', color: 'var(--text-secondary)' }}>
                          <Check size={13} style={{ color: plan.color, flexShrink: 0, marginTop: '2px' }} />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>

                    <button
                      className="btn"
                      disabled={plan.id === 'free' || isCurrent}
                      onClick={() => handleSelectPlan(plan)}
                      style={{
                        width: '100%',
                        background: plan.id === 'free' ? 'transparent' : isCurrent ? 'rgba(16, 185, 129, 0.15)' : `linear-gradient(135deg, ${plan.color}, var(--color-primary))`,
                        color: plan.id === 'free' ? 'var(--text-muted)' : isCurrent ? '#10b981' : '#fff',
                        fontWeight: 700,
                        border: plan.id === 'free' || isCurrent ? '1px solid var(--glass-border)' : 'none',
                        cursor: plan.id === 'free' || isCurrent ? 'default' : 'pointer'
                      }}
                    >
                      {isCurrent ? 'Plan Actif' : plan.id === 'free' ? 'Formule de base' : 'Choisir ce plan'}
                    </button>
                  </div>
                );
              })}
            </div>
            {activeTab === 'event' && !activeEvent && (
              <p style={{ fontSize: '0.75rem', color: '#ef4444', textAlign: 'center', marginTop: '0.5rem' }}>
                ⚠️ Rejoignez ou sélectionnez d'abord un événement pour acheter un booster individuel.
              </p>
            )}
          </>
        )}

        {checkoutStep === 'payment' && selectedPlan && (
          <div style={{ maxWidth: '400px', margin: '0 auto', padding: '1rem 0' }} className="animate-fade-in">
            <h4 style={{ textAlign: 'center', marginBottom: '1.25rem', fontSize: '1.1rem' }}>
              Finalisez votre commande : <span style={{ color: selectedPlan.color }}>{selectedPlan.name}</span> ({selectedPlan.price})
            </h4>

            {error && (
              <div className="upload-error-banner" style={{ marginBottom: '1rem' }}>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleCheckout}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.4rem' }}>Numéro de carte</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="4242 4242 4242 4242"
                    maxLength={19}
                    value={cardNumber}
                    onChange={e => setCardNumber(e.target.value.replace(/\s?/g, '').replace(/(\d{4})/g, '$1 ').trim())}
                    style={{ paddingLeft: '2.5rem' }}
                    required
                  />
                  <CreditCard size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.4rem' }}>Expiration</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="MM/AA"
                    maxLength={5}
                    value={expiry}
                    onChange={e => setExpiry(e.target.value.replace(/(\d{2})(\d{2})/, '$1/$2'))}
                    required
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.4rem' }}>CVC</label>
                  <input
                    type="password"
                    className="form-control"
                    placeholder="123"
                    maxLength={3}
                    value={cvc}
                    onChange={e => setCvc(e.target.value.replace(/\D/g, ''))}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ flex: 1 }}
                  onClick={() => setCheckoutStep('plans')}
                >
                  Retour
                </button>
                <button
                  type="submit"
                  className="btn btn-cyan"
                  style={{ flex: 1, background: `linear-gradient(135deg, ${selectedPlan.color}, var(--color-primary))` }}
                >
                  Payer {selectedPlan.price}
                </button>
              </div>
            </form>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: 'var(--text-muted)', fontSize: '0.7rem', marginTop: '1.25rem' }}>
              <ShieldCheck size={14} className="text-success" /> Paiement sécurisé SSL par Stripe (Simulation)
            </div>
          </div>
        )}

        {checkoutStep === 'processing' && (
          <div style={{ textAlign: 'center', padding: '3rem 1rem' }} className="animate-fade-in">
            <Loader2 className="loader-spinner text-cyan" size={40} style={{ margin: '0 auto 1rem auto' }} />
            <h4>Traitement de la transaction...</h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>Veuillez ne pas fermer cette fenêtre.</p>
          </div>
        )}

        {checkoutStep === 'success' && selectedPlan && (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem' }} className="animate-fade-in">
            <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.1)', border: '2px solid #10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem auto' }}>
              <Check size={32} style={{ color: '#10b981' }} />
            </div>
            <h4 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>Paiement Réussi !</h4>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', maxWidth: '450px', margin: '0 auto 1.5rem auto' }}>
              Félicitations, votre espace de stockage a été mis à jour avec la formule <strong>{selectedPlan.name}</strong> ({selectedPlan.quota}). Profitez pleinement de Eyes of Memorie !
            </p>
            <button className="btn btn-cyan" onClick={onClose} style={{ padding: '0.5rem 2rem' }}>
              Super !
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
