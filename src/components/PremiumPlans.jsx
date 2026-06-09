import React, { useState, useEffect } from 'react';
import { ArrowLeft, Check, Sparkles, ShieldCheck, CreditCard, Loader2 } from 'lucide-react';

export default function PremiumPlans({ currentUser, activeEvent, onBack, onUpgradeSuccess }) {
  const [activeTab, setActiveTab] = useState('subscription'); // 'subscription' | 'event'
  const [billingCycle, setBillingCycle] = useState('yearly'); // 'monthly' | 'yearly'
  const [selectedPlan, setSelectedPlan] = useState(null); // plan object to checkout
  const [checkoutStep, setCheckoutStep] = useState('plans'); // 'plans' | 'payment' | 'processing' | 'success'
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [error, setError] = useState('');

  const [plans, setPlans] = useState([]);

  useEffect(() => {
    async function loadPlans() {
      try {
        const res = await fetch('/api/plans');
        const data = await res.json();
        if (data.success && data.plans && data.plans.length > 0) {
          setPlans(data.plans);
        }
      } catch (err) {
        console.error('Failed to load plans from DB:', err);
      }
    }
    loadPlans();
  }, []);

  const subscriptionPlans = plans.length > 0
    ? plans.filter(p => p.type === 'subscription').map(p => ({
        ...p,
        price: p.id === 'free' ? '0€' : (billingCycle === 'yearly' ? `${p.price_yearly}€` : `${p.price_monthly}€`),
        period: p.id === 'free' ? '' : (billingCycle === 'yearly' ? '/ an' : '/ mois'),
        color: p.id === 'free' ? 'var(--text-muted)' : p.id === 'starter' ? '#c9a227' : '#7c3aed',
        badge: p.id === 'free' ? 'Plan Actuel' : p.id === 'starter' ? 'Populaire' : 'Professionnel',
        quota: `${p.quota_gb} GB`
      }))
    : [
        {
          id: 'free',
          name: 'Gratuit',
          price: '0€',
          period: '',
          color: 'var(--text-muted)',
          badge: 'Plan Actuel',
          quota: '10 GB',
          features: [
            "Queue d'upload (2 slots simultanés)",
            "Redimensionnement auto des photos (1920px max)",
            "Scan IA de visages local",
            "Sélection multiple & Téléchargement direct"
          ]
        },
        {
          id: 'starter',
          name: 'Starter',
          price: billingCycle === 'yearly' ? '21.99€' : '3.49€',
          period: billingCycle === 'yearly' ? '/ an' : '/ mois',
          color: '#c9a227',
          badge: 'Populaire',
          quota: '60 GB',
          features: [
            "Espace total de stockage augmenté à 60 GB",
            "Queue d'upload accélérée (3 slots simultanés)",
            "Qualité originale (aucun redimensionnement)",
            "Support standard sous 48h"
          ]
        },
        {
          id: 'pro',
          name: 'Pro',
          price: billingCycle === 'yearly' ? '35.99€' : '4.99€',
          period: billingCycle === 'yearly' ? '/ an' : '/ mois',
          color: '#7c3aed',
          badge: 'Professionnel',
          quota: '100 GB',
          features: [
            "Espace total de stockage augmenté à 100 GB",
            "Queue d'upload accélérée (3 slots simultanés)",
            "Qualité originale (aucun redimensionnement)",
            "Support prioritaire premium sous 12h"
          ]
        }
      ];

  const eventPlans = plans.length > 0
    ? plans.filter(p => p.type === 'event').map(p => ({
        ...p,
        price: `${p.price_yearly}€`,
        period: `/ ${p.period}`,
        color: p.id === 'event_s' ? '#06b6d4' : p.id === 'event_m' ? '#3b82f6' : '#ec4899',
        badge: p.id === 'event_m' ? 'Recommandé' : null,
        quota: `${p.quota_gb} GB`
      }))
    : [
        {
          id: 'event_s',
          name: 'Event S',
          price: '9.99€',
          period: '/ 3 mois',
          color: '#06b6d4',
          quota: '30 GB',
          features: [
            "Stockage dédié de 30 GB pour cet événement",
            "Valable pendant 3 mois",
            "Qualité originale (aucun redimensionnement)",
            "Scan IA ultra-rapide"
          ]
        },
        {
          id: 'event_m',
          name: 'Event M',
          price: '17.99€',
          period: '/ 4 mois',
          color: '#3b82f6',
          badge: 'Recommandé',
          quota: '60 GB',
          features: [
            "Stockage dédié de 60 GB pour cet événement",
            "Valable pendant 4 mois",
            "Idéal pour les mariages et soirées privées",
            "Scan IA ultra-rapide"
          ]
        },
        {
          id: 'event_l',
          name: 'Event L',
          price: '25.99€',
          period: '/ 6 mois',
          color: '#ec4899',
          quota: '99 GB',
          features: [
            "Stockage dédié de 99 GB pour cet événement",
            "Valable pendant 6 mois",
            "Idéal pour les festivals et grands événements publics",
            "Scan IA ultra-rapide"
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
        eventId: isEventPlan ? activeEvent?.id : null,
        billingCycle: isEventPlan ? null : billingCycle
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
    <div className="premium-plans-container animate-fade-in" style={{ padding: '2rem 1.5rem', maxWidth: '960px', margin: '0 auto' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2rem' }}>
        <button className="btn btn-secondary btn-sm" onClick={onBack} style={{ padding: '0.45rem 0.65rem' }}>
          <ArrowLeft size={16} />
        </button>
        <div>
          <h2 style={{ fontSize: '1.5rem', margin: 0 }}>Booster votre Stockage</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Trouvez la formule idéale pour stocker vos plus beaux souvenirs</p>
        </div>
      </div>

      {checkoutStep === 'plans' && (
        <>
          {/* Tabs */}
          <div style={{ display: 'flex', background: 'rgba(0, 0, 0, 0.03)', borderRadius: '99px', padding: '0.25rem', marginBottom: '1.5rem', gap: '0.25rem' }}>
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
              Abonnement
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
              Payer à l'événement
            </button>
          </div>

          {/* Billing Cycle Toggle for Subscriptions */}
          {activeTab === 'subscription' && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.75rem', marginBottom: '2rem' }}>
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
                Annuel <span style={{ fontSize: '0.7rem', color: '#10b981', background: 'rgba(16, 185, 129, 0.12)', padding: '0.1rem 0.4rem', borderRadius: '4px', marginLeft: '0.25rem' }}>Promo</span>
              </span>
            </div>
          )}

          {/* Plans Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
            {(activeTab === 'subscription' ? subscriptionPlans : eventPlans).map(plan => {
              const isCurrent = currentUser?.plan === plan.id || (activeEvent?.plan === plan.id);
              return (
                <div
                  key={plan.id}
                  className="glass-card"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    border: isCurrent ? `2.5px solid ${plan.color}` : '1.5px solid var(--glass-border)',
                    position: 'relative',
                    overflow: 'hidden',
                    padding: '2rem 1.5rem',
                    borderRadius: '16px',
                    background: isCurrent ? 'rgba(255,255,255,0.03)' : 'var(--glass-bg)',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.03)'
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

                  <h4 style={{ fontSize: '1.2rem', fontWeight: 700, color: plan.color, marginBottom: '0.5rem' }}>
                    {plan.name}
                  </h4>

                  <div style={{ display: 'flex', alignItems: 'baseline', marginBottom: '1rem' }}>
                    <span style={{ fontSize: '2rem', fontWeight: 800 }}>{plan.price}</span>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginLeft: '0.15rem' }}>{plan.period}</span>
                  </div>

                  <div style={{ background: 'rgba(0, 0, 0, 0.02)', border: '1px solid var(--glass-border)', padding: '0.5rem 0.75rem', borderRadius: '8px', textAlign: 'center', fontSize: '0.9rem', fontWeight: 700, marginBottom: '1.25rem' }}>
                    {plan.quota} stockage
                  </div>

                  <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 2rem 0', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    {plan.features.map((feat, i) => (
                      <li key={i} style={{ fontSize: '0.8rem', display: 'flex', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                        <Check size={14} style={{ color: plan.color, flexShrink: 0, marginTop: '3px' }} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    className="btn w-full"
                    disabled={plan.id === 'free' || isCurrent}
                    onClick={() => handleSelectPlan(plan)}
                    style={{
                      background: plan.id === 'free' ? 'transparent' : isCurrent ? 'rgba(16, 185, 129, 0.15)' : `linear-gradient(135deg, ${plan.color}, var(--color-primary))`,
                      color: plan.id === 'free' ? 'var(--text-muted)' : isCurrent ? '#10b981' : '#fff',
                      fontWeight: 700,
                      border: plan.id === 'free' || isCurrent ? '1.5px solid var(--glass-border)' : 'none',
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
            <p style={{ fontSize: '0.8rem', color: '#ef4444', textAlign: 'center', marginTop: '0.5rem' }}>
              Veuillez rejoindre ou sélectionner un événement pour acheter un stockage événementiel individuel.
            </p>
          )}
        </>
      )}

      {checkoutStep === 'payment' && selectedPlan && (
        <div style={{ maxWidth: '440px', margin: '2rem auto 0 auto' }} className="glass-card animate-fade-in">
          <h4 style={{ textAlign: 'center', marginBottom: '1.5rem', fontSize: '1.15rem' }}>
            Finalisez votre commande : <span style={{ color: selectedPlan.color }}>{selectedPlan.name}</span> ({selectedPlan.price})
          </h4>

          {error && (
            <div className="upload-error-banner" style={{ marginBottom: '1rem' }}>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCheckout}>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.4rem' }}>Numéro de carte</label>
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
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.4rem' }}>Expiration</label>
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
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.4rem' }}>CVC</label>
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

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '1.5rem' }}>
            <ShieldCheck size={14} className="text-success" /> Paiement sécurisé SSL par Stripe (Simulation)
          </div>
        </div>
      )}

      {checkoutStep === 'processing' && (
        <div style={{ textAlign: 'center', padding: '4rem 1rem' }} className="glass-card animate-fade-in">
          <Loader2 className="loader-spinner text-cyan" size={40} style={{ margin: '0 auto 1.5rem auto' }} />
          <h4>Traitement de la transaction...</h4>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>Veuillez ne pas fermer cette fenêtre.</p>
        </div>
      )}

      {checkoutStep === 'success' && selectedPlan && (
        <div style={{ textAlign: 'center', padding: '3rem 1.5rem' }} className="glass-card animate-fade-in">
          <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.1)', border: '2px solid #10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem auto' }}>
            <Check size={32} style={{ color: '#10b981' }} />
          </div>
          <h4 style={{ fontSize: '1.3rem', marginBottom: '0.75rem' }}>Paiement Réussi !</h4>
          <p style={{ fontSize: '0.95rem', color: 'var(--text-muted)', maxWidth: '450px', margin: '0 auto 2rem auto', lineHeight: 1.5 }}>
            Félicitations, votre espace de stockage a été mis à jour avec la formule <strong>{selectedPlan.name}</strong> ({selectedPlan.quota}). Profitez pleinement de Eyes of Memorie !
          </p>
          <button className="btn btn-cyan" onClick={onBack} style={{ padding: '0.6rem 2.5rem', margin: '0 auto' }}>
            Super !
          </button>
        </div>
      )}

    </div>
  );
}
