import { useEffect } from 'react';
import { Icon } from './Icon';

export type ToastMessage = {
  tone: 'success' | 'error';
  text: string;
  id: number;
};

/** Aviso flotante de guardado, publicación o error. Se cierra solo a los 5 segundos. */
export function Toast({ toast, onClose, }: { toast: ToastMessage | null; onClose: () => void; }) {

  useEffect(() => {

    if (!toast) {
      return;
    }

    const timer = window.setTimeout(onClose, 5000);

    return () => window.clearTimeout(timer);
  }, [toast, onClose]);

  return (
    <div
      className="producer-toast-region"
      role={toast?.tone === 'error' ? 'alert' : 'status'}
      aria-live={toast?.tone === 'error' ? 'assertive' : 'polite'}
    >
      {toast && (
        <div key={toast.id} className={'producer-toast ' + toast.tone}>
          <Icon name={toast.tone === 'error' ? 'close' : 'check'} />
          <span>{toast.text}</span>
          <button type="button" aria-label="Cerrar aviso" onClick={onClose}>
            <Icon name="close" size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
