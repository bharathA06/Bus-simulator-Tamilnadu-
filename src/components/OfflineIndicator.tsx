import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-[max(0.75rem,env(safe-area-inset-left))] z-50 flex items-center gap-2 rounded-xl bg-[#1B222C] border border-[#F59E0B]/60 px-3 py-1.5 text-xs font-bold text-[#F59E0B] shadow-lg pointer-events-none">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Local Routes &amp; Progress Active</span>
    </div>
  );
}
