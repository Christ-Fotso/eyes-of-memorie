import React, { useState, useEffect } from 'react';
import { ArrowLeft, Bell, Users, Settings, Check, CreditCard, Shield, RefreshCw, HardDrive } from 'lucide-react';
import { useDialog } from '../contexts/DialogContext';

export default function AdminDashboard({ currentUser, onBack }) {
  const [activeTab, setActiveTab] = useState('notifications'); // 'notifications' | 'tarifs' | 'users'
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [plans, setPlans] = useState([]);
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const { showConfirm } = useDialog();

  // Editing state for plans
  const [editingPlans, setEditingPlans] = useState([]);

  useEffect(() => {
    fetchNotifications();
    fetchPlans();
    fetchUsers();
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await fetch('/api/admin/notifications', {
        headers: { 
          'X-User-Id': currentUser.id,
          'Content-Type': 'application/json'
        }
      });
      const data = await res.json();
      if (data.success) {
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount);
      }
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  };

  const fetchPlans = async () => {
    try {
      const res = await fetch('/api/plans');
      const data = await res.json();
      if (data.success) {
        setPlans(data.plans);
        // Deep copy for editing
        setEditingPlans(JSON.parse(JSON.stringify(data.plans)));
      }
    } catch (err) {
      console.error('Failed to fetch plans:', err);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/admin/users', {
        headers: { 'X-User-Id': currentUser.id }
      });
      const data = await res.json();
      if (data.success) {
        setUsers(data.users);
      }
    } catch (err) {
      console.error('Failed to fetch users:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/notifications/read', {
        method: 'POST',
        headers: { 
          'X-User-Id': currentUser.id,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ ids: 'all' })
      });
      const data = await res.json();
      if (data.success) {
        fetchNotifications();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlanEditChange = (planId, field, value) => {
    setEditingPlans(prev => prev.map(p => {
      if (p.id === planId) {
        return { ...p, [field]: value };
      }
      return p;
    }));
  };

  const handleSavePlans = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setMessage('');

    try {
      const res = await fetch('/api/admin/plans/update', {
        method: 'POST',
        headers: { 
          'X-User-Id': currentUser.id,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ plans: editingPlans })
      });
      const data = await res.json();
      if (data.success) {
        setMessage('Plans et tarifs sauvegardés avec succès !');
        fetchPlans();
      } else {
        setError(data.error || 'Erreur lors de la sauvegarde');
      }
    } catch (err) {
      console.error(err);
      setError('Erreur réseau lors de la mise à jour des plans');
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangeUserPlan = async (userId, newPlan) => {
    const confirmed = await showConfirm({
      title: 'Changer le plan',
      message: `Confirmez-vous le passage de cet utilisateur au plan "${newPlan}" ?`,
      confirmText: 'Oui, confirmer'
    });
    if (!confirmed) return;
    setIsLoading(true);
    setError('');
    setMessage('');

    try {
      const res = await fetch(`/api/admin/users/${userId}/change-plan`, {
        method: 'POST',
        headers: { 
          'X-User-Id': currentUser.id,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ plan: newPlan })
      });
      const data = await res.json();
      if (data.success) {
        setMessage(data.message || 'Plan utilisateur mis à jour');
        fetchUsers();
        fetchNotifications(); // Refresh notifications as it logs this action
      } else {
        setError(data.error || 'Erreur lors du changement de plan');
      }
    } catch (err) {
      console.error(err);
      setError('Erreur réseau lors du changement de plan');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="admin-dashboard-container animate-fade-in" style={{ padding: '2rem 1.5rem', maxWidth: '1080px', margin: '0 auto' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2rem', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button className="btn btn-secondary btn-sm" onClick={onBack} style={{ padding: '0.45rem 0.65rem' }}>
            <ArrowLeft size={16} />
          </button>
          <div>
            <h2 style={{ fontSize: '1.5rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Shield size={22} className="text-secondary" /> Console d'administration
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Gérez les tarifs de stockage, consultez les notifications et configurez les quotas utilisateurs</p>
          </div>
        </div>
        
        <button className="btn btn-secondary btn-sm" onClick={() => { fetchNotifications(); fetchPlans(); fetchUsers(); }} style={{ display: 'flex', gap: '0.4rem' }}>
          <RefreshCw size={14} /> Refresh
        </button>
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

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', background: 'rgba(0, 0, 0, 0.03)', borderRadius: '99px', padding: '0.25rem', marginBottom: '2rem', gap: '0.25rem' }}>
        <button
          style={{
            flex: 1,
            padding: '0.6rem 1rem',
            borderRadius: '99px',
            border: 'none',
            background: activeTab === 'notifications' ? 'var(--color-primary)' : 'transparent',
            color: activeTab === 'notifications' ? 'white' : 'var(--text-secondary)',
            fontWeight: 600,
            fontSize: '0.85rem',
            cursor: 'pointer',
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem'
          }}
          onClick={() => setActiveTab('notifications')}
        >
          <Bell size={16} />
          <span>Notifications</span>
          {unreadCount > 0 && (
            <span style={{ background: '#ef4444', color: 'white', borderRadius: '50%', width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', fontWeight: 700 }}>
              {unreadCount}
            </span>
          )}
        </button>
        <button
          style={{
            flex: 1,
            padding: '0.6rem 1rem',
            borderRadius: '99px',
            border: 'none',
            background: activeTab === 'tarifs' ? 'var(--color-primary)' : 'transparent',
            color: activeTab === 'tarifs' ? 'white' : 'var(--text-secondary)',
            fontWeight: 600,
            fontSize: '0.85rem',
            cursor: 'pointer',
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem'
          }}
          onClick={() => setActiveTab('tarifs')}
        >
          <CreditCard size={16} />
          <span>Gestion des Tarifs</span>
        </button>
        <button
          style={{
            flex: 1,
            padding: '0.6rem 1rem',
            borderRadius: '99px',
            border: 'none',
            background: activeTab === 'users' ? 'var(--color-primary)' : 'transparent',
            color: activeTab === 'users' ? 'white' : 'var(--text-secondary)',
            fontWeight: 600,
            fontSize: '0.85rem',
            cursor: 'pointer',
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem'
          }}
          onClick={() => setActiveTab('users')}
        >
          <Users size={16} />
          <span>Gestion des Utilisateurs</span>
        </button>
      </div>

      {/* Tab 1: Notifications */}
      {activeTab === 'notifications' && (
        <div className="glass-card animate-fade-in" style={{ padding: '1.5rem', borderRadius: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h3 style={{ fontSize: '1.1rem', margin: 0 }}>Dernières Activités & Transactions</h3>
            {unreadCount > 0 && (
              <button className="btn btn-secondary btn-sm" onClick={handleMarkAllAsRead} disabled={isLoading} style={{ fontSize: '0.75rem' }}>
                Marquer tout comme lu
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '3rem 0', fontSize: '0.9rem' }}>Aucune notification pour le moment.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', maxHeight: '550px', overflowY: 'auto', paddingRight: '0.25rem' }}>
              {notifications.map(n => (
                <div 
                  key={n.id} 
                  style={{
                    background: n.isRead ? 'rgba(0,0,0,0.01)' : 'rgba(201, 162, 39, 0.05)',
                    border: n.isRead ? '1px solid var(--glass-border)' : '1px solid rgba(201, 162, 39, 0.2)',
                    padding: '0.85rem 1rem',
                    borderRadius: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.2rem'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', width: '100%' }}>
                    <span style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      padding: '0.15rem 0.45rem',
                      borderRadius: '4px',
                      color: n.type.includes('payment') || n.type.includes('subscription') ? '#10b981' : '#3b82f6',
                      background: n.type.includes('payment') || n.type.includes('subscription') ? 'rgba(16, 185, 129, 0.1)' : 'rgba(59, 130, 246, 0.1)'
                    }}>
                      {n.type === 'new_user' && 'Inscription'}
                      {n.type === 'photo_upload' && 'Upload IA'}
                      {n.type === 'new_subscription' && 'Abonnement'}
                      {n.type === 'new_event_payment' && 'Achat Booster'}
                      {n.type === 'admin_action' && 'Admin Edit'}
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.88rem', fontWeight: 600, margin: '0.2rem 0 0 0' }}>{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Price Manager */}
      {activeTab === 'tarifs' && (
        <form onSubmit={handleSavePlans} className="animate-fade-in">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
            {editingPlans.map(plan => (
              <div 
                key={plan.id} 
                className="glass-card" 
                style={{ 
                  padding: '1.5rem', 
                  borderRadius: '16px',
                  border: plan.id === 'free' ? '1.5px solid var(--glass-border)' : `2px solid ${plan.id.startsWith('event') ? '#0891b2' : '#c9a227'}`
                }}
              >
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>{plan.name}</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>{plan.type}</span>
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '0.72rem', fontWeight: 600 }}>Nom affiché</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={plan.name} 
                      onChange={e => handlePlanEditChange(plan.id, 'name', e.target.value)}
                      required 
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '0.72rem', fontWeight: 600 }}>Espace de Stockage (GB)</label>
                    <input 
                      type="number" 
                      className="form-control" 
                      value={plan.quota_gb} 
                      onChange={e => handlePlanEditChange(plan.id, 'quota_gb', parseInt(e.target.value) || 0)}
                      required 
                    />
                  </div>

                  {plan.type === 'subscription' ? (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label style={{ fontSize: '0.72rem', fontWeight: 600 }}>Prix Mensuel (€)</label>
                        <input 
                          type="number" 
                          step="0.01" 
                          className="form-control" 
                          value={plan.price_monthly !== null ? plan.price_monthly : ''} 
                          onChange={e => handlePlanEditChange(plan.id, 'price_monthly', e.target.value === '' ? null : parseFloat(e.target.value))}
                          required={plan.id !== 'free'} 
                          disabled={plan.id === 'free'}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label style={{ fontSize: '0.72rem', fontWeight: 600 }}>Prix Annuel (€)</label>
                        <input 
                          type="number" 
                          step="0.01" 
                          className="form-control" 
                          value={plan.price_yearly !== null ? plan.price_yearly : ''} 
                          onChange={e => handlePlanEditChange(plan.id, 'price_yearly', e.target.value === '' ? null : parseFloat(e.target.value))}
                          required={plan.id !== 'free'} 
                          disabled={plan.id === 'free'}
                        />
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label style={{ fontSize: '0.72rem', fontWeight: 600 }}>Prix Unique (€)</label>
                        <input 
                          type="number" 
                          step="0.01" 
                          className="form-control" 
                          value={plan.price_yearly !== null ? plan.price_yearly : ''} 
                          onChange={e => handlePlanEditChange(plan.id, 'price_yearly', e.target.value === '' ? null : parseFloat(e.target.value))}
                          required 
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label style={{ fontSize: '0.72rem', fontWeight: 600 }}>Durée d'activation</label>
                        <input 
                          type="text" 
                          className="form-control" 
                          placeholder="Ex: 3 mois"
                          value={plan.period || ''} 
                          onChange={e => handlePlanEditChange(plan.id, 'period', e.target.value)}
                          required 
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-cyan" disabled={isLoading} style={{ padding: '0.65rem 2.5rem' }}>
              Sauvegarder les modifications
            </button>
          </div>
        </form>
      )}

      {/* Tab 3: Users Manager */}
      {activeTab === 'users' && (
        <div className="glass-card animate-fade-in" style={{ padding: '1.5rem', borderRadius: '16px', overflowX: 'auto' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '1.25rem' }}>Liste des Comptes Utilisateurs</h3>
          
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '600px' }}>
            <thead>
              <tr style={{ borderBottom: '1.5px solid var(--glass-border)', color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '0.75rem 0.5rem' }}>Nom d'utilisateur / Email</th>
                <th style={{ padding: '0.75rem 0.5rem' }}>Rôle</th>
                <th style={{ padding: '0.75rem 0.5rem' }}>Plan Actuel</th>
                <th style={{ padding: '0.75rem 0.5rem' }}>Stockage Utilisé</th>
                <th style={{ padding: '0.75rem 0.5rem', textAlign: 'right' }}>Actions (Changer Plan)</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id} style={{ borderBottom: '1px solid var(--glass-border)', fontSize: '0.85rem' }}>
                  <td style={{ padding: '1rem 0.5rem' }}>
                    <div style={{ fontWeight: 700 }}>{u.username}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{u.email || 'Pas d\'email'}</div>
                  </td>
                  <td style={{ padding: '1rem 0.5rem' }}>
                    <span style={{ 
                      fontSize: '0.75rem', 
                      fontWeight: 600,
                      padding: '0.15rem 0.5rem', 
                      borderRadius: '4px',
                      background: u.role === 'admin' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(0,0,0,0.04)',
                      color: u.role === 'admin' ? '#ef4444' : 'var(--text-main)'
                    }}>
                      {u.role === 'admin' ? 'Administrateur' : 'Standard'}
                    </span>
                  </td>
                  <td style={{ padding: '1rem 0.5rem' }}>
                    <span className={`plan-badge plan-badge--${u.plan}`} style={{ textTransform: 'uppercase' }}>
                      {u.plan}
                    </span>
                  </td>
                  <td style={{ padding: '1rem 0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <HardDrive size={13} className="text-muted" />
                      <span>{(u.storageUsedBytes / 1048576).toFixed(1)} MB</span>
                    </div>
                  </td>
                  <td style={{ padding: '1rem 0.5rem', textAlign: 'right' }}>
                    {u.role !== 'admin' && (
                      <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                        <button 
                          className="btn-select-toggle"
                          disabled={u.plan === 'free'}
                          onClick={() => handleChangeUserPlan(u.id, 'free')}
                          style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem' }}
                        >
                          Free
                        </button>
                        <button 
                          className="btn-select-toggle"
                          disabled={u.plan === 'starter'}
                          onClick={() => handleChangeUserPlan(u.id, 'starter')}
                          style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem' }}
                        >
                          Starter
                        </button>
                        <button 
                          className="btn-select-toggle"
                          disabled={u.plan === 'pro'}
                          onClick={() => handleChangeUserPlan(u.id, 'pro')}
                          style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem' }}
                        >
                          Pro
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

    </div>
  );
}
