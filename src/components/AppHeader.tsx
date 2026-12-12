import { useState } from 'react';
import { Cross, Loader2, LogOut, Navigation } from 'lucide-react';
import { GpsCoordinates, requestLiveLocation } from '../dispatch/location';
import { UserProfile } from '../dispatch/types';

interface AppHeaderProps {
  user: UserProfile;
  onLogout: () => void;
  onUpdateLocation: (coords: GpsCoordinates) => void;
}

export function AppHeader({
  user,
  onLogout,
  onUpdateLocation,
}: AppHeaderProps) {
  const [refreshingGps, setRefreshingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const roleLabel = user.role === 'patient' ? 'Patient' : 'Pharmacist';

  const handleRefreshGps = async () => {
    if (refreshingGps) return;
    setGpsError(null);
    setRefreshingGps(true);
    try {
      const coords = await requestLiveLocation();
      onUpdateLocation(coords);
    } catch (err) {
      setGpsError(
        err instanceof Error ? err.message : 'Unable to update GPS location.'
      );
    } finally {
      setRefreshingGps(false);
    }
  };

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-lg bg-[#1E3A8A] text-white flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <Cross className="w-4 h-4 stroke-[2.5]" />
          </div>
          <span className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
            CodeBlue
          </span>
        </div>

        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleRefreshGps}
            disabled={refreshingGps}
            title="Refresh live GPS location"
            className="min-h-[40px] px-3 rounded-xl border border-[#059669]/30 bg-[#059669]/8 hover:bg-[#059669]/15 text-xs font-semibold text-[#065F46] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            {refreshingGps ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">Update GPS</span>
          </button>

          <div className="text-right min-w-0">
            <div className="text-sm font-semibold text-[#0F172A] truncate">
              {user.name}
            </div>
            <div className="text-xs text-slate-600 truncate">
              {roleLabel}
              {user.shopName ? ` · ${user.shopName}` : ''}
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-[#0F172A] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {gpsError && (
        <div
          role="alert"
          className="bg-amber-50 border-t border-amber-200 px-4 py-2 text-xs font-medium text-amber-900 text-center"
        >
          {gpsError}
        </div>
      )}
    </header>
  );
}
