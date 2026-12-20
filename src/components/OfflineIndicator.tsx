import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 min-[840px]:bottom-4 left-4 z-50 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--folio-reminder-bg)] border border-[var(--folio-reminder-ink)]/30 text-[var(--folio-reminder-ink)] text-xs font-semibold shadow-md"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      Offline Mode — Saved locally
    </div>
  );
}
