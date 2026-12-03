import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../ui/Button.jsx';

const NotifyContext = createContext(null);

const AUTO_DISMISS_MS = 6000;
const TONES = new Set(['success', 'info', 'warning', 'danger']);

/**
 * Global toast notifications for the outcome of an action ("Invitation accepted").
 * - success/info dismiss themselves after 6 s; warning/danger stay until dismissed, so nothing important can vanish.
 * - The region is always in the DOM (a polite live region), so screen readers announce new messages;
 *   danger toasts are role="alert".
 * Not for page-level failures (use ErrorState) or backend notification feeds (TASK-013).
 */
export function NotificationProvider({ children, autoDismissMs = AUTO_DISMISS_MS }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    ({ title, body, tone = 'info' }) => {
      const id = crypto.randomUUID();
      const safeTone = TONES.has(tone) ? tone : 'info';
      setToasts((list) => [...list.slice(-4), { id, title, body, tone: safeTone }]); // keep at most 5
      if (safeTone === 'success' || safeTone === 'info') {
        timers.current.set(id, setTimeout(() => dismiss(id), autoDismissMs));
      }
      return id;
    },
    [autoDismissMs, dismiss],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => clearTimeout(timer));
  }, []);

  const api = useMemo(() => ({ notify, dismiss }), [notify, dismiss]);

  return (
    <NotifyContext value={api}>
      {children}
      <section className="toast-region" aria-label="Notifications" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`alert alert--${toast.tone} toast`} role={toast.tone === 'danger' ? 'alert' : undefined}>
            <div className="toast__message">
              <p><strong>{toast.title}</strong></p>
              {toast.body && <p>{toast.body}</p>}
            </div>
            <Button onClick={() => dismiss(toast.id)} aria-label={`Dismiss: ${toast.title}`}>
              Dismiss
            </Button>
          </div>
        ))}
      </section>
    </NotifyContext>
  );
}

/** `notify({ title, body?, tone? })` → id; `dismiss(id)`. */
export function useNotify() {
  const api = useContext(NotifyContext);
  if (!api) throw new Error('useNotify() must be used inside <NotificationProvider>');
  return api;
}
