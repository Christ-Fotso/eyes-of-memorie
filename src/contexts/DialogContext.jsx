import React, { createContext, useContext, useState, useCallback } from 'react';
import { AlertCircle, CheckCircle2, Info, HelpCircle } from 'lucide-react';

const DialogContext = createContext(null);

export const useDialog = () => {
  const context = useContext(DialogContext);
  if (!context) {
    throw new Error('useDialog must be used within a DialogProvider');
  }
  return context;
};

export const DialogProvider = ({ children }) => {
  const [dialogState, setDialogState] = useState({
    isOpen: false,
    type: 'alert', // 'alert' | 'confirm'
    title: '',
    message: '',
    confirmText: 'OK',
    cancelText: 'Annuler',
    variant: 'info', // 'info' | 'danger' | 'success' | 'warning'
    onConfirm: null,
    onCancel: null,
  });

  const showAlert = useCallback(({ title = 'Information', message, confirmText = 'OK', variant = 'info' }) => {
    return new Promise((resolve) => {
      setDialogState({
        isOpen: true,
        type: 'alert',
        title,
        message,
        confirmText,
        variant,
        onConfirm: () => {
          setDialogState(prev => ({ ...prev, isOpen: false }));
          resolve(true);
        },
      });
    });
  }, []);

  const showConfirm = useCallback(({ title = 'Confirmation', message, confirmText = 'Confirmer', cancelText = 'Annuler', variant = 'warning' }) => {
    return new Promise((resolve) => {
      setDialogState({
        isOpen: true,
        type: 'confirm',
        title,
        message,
        confirmText,
        cancelText,
        variant,
        onConfirm: () => {
          setDialogState(prev => ({ ...prev, isOpen: false }));
          resolve(true);
        },
        onCancel: () => {
          setDialogState(prev => ({ ...prev, isOpen: false }));
          resolve(false);
        },
      });
    });
  }, []);

  const getIcon = () => {
    switch (dialogState.variant) {
      case 'danger': return <AlertCircle size={28} className="text-danger" style={{ color: '#ef4444' }} />;
      case 'success': return <CheckCircle2 size={28} className="text-success" style={{ color: '#10b981' }} />;
      case 'warning': return <HelpCircle size={28} className="text-warning" style={{ color: '#f59e0b' }} />;
      default: return <Info size={28} className="text-primary" style={{ color: 'var(--color-primary)' }} />;
    }
  };

  return (
    <DialogContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      {dialogState.isOpen && (
        <div className="lightbox-modal animate-fade-in" style={{ zIndex: 9999 }}>
          <div className="glass-card" style={{ maxWidth: '400px', width: '90%', padding: '2rem', textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
              <div style={{
                background: dialogState.variant === 'danger' ? 'rgba(239, 68, 68, 0.1)' : 
                            dialogState.variant === 'success' ? 'rgba(16, 185, 129, 0.1)' : 
                            dialogState.variant === 'warning' ? 'rgba(245, 158, 11, 0.1)' : 
                            'rgba(var(--color-primary-rgb), 0.1)',
                padding: '1rem',
                borderRadius: '50%'
              }}>
                {getIcon()}
              </div>
            </div>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '0.75rem', fontWeight: 700 }}>{dialogState.title}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', marginBottom: '1.75rem', lineHeight: '1.5' }}>
              {dialogState.message}
            </p>
            
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', width: '100%' }}>
              {dialogState.type === 'confirm' && (
                <button 
                  className="btn btn-secondary" 
                  onClick={dialogState.onCancel}
                  style={{ flex: 1 }}
                >
                  {dialogState.cancelText}
                </button>
              )}
              <button 
                className="btn" 
                onClick={dialogState.onConfirm}
                style={{ 
                  flex: 1, 
                  background: dialogState.variant === 'danger' ? 'var(--color-danger)' : 'var(--color-primary)',
                  boxShadow: dialogState.variant === 'danger' ? '0 4px 14px rgba(239, 68, 68, 0.25)' : 'none'
                }}
              >
                {dialogState.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
};
