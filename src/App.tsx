import { useCallback, useEffect, useMemo, useState } from 'react';
import { getWaveRadiusKm } from './dispatch/geo';
import type { GpsCoordinates } from './dispatch/location';
import type { EmergencyRequest, UserProfile, WaveNumber } from './dispatch/types';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { AuthScreen } from './components/AuthScreen';
import { AppHeader } from './components/AppHeader';
import { PwaInstallBanner } from './components/PwaInstallBanner';
import { PatientDashboard } from './components/PatientDashboard';
import { PharmacistDashboard } from './components/PharmacistDashboard';

const USER_STORAGE_KEY = 'codeblue_user';
const ACTIVE_REQ_STORAGE_KEY = 'codeblue_active_request_id';
const RATE_LIMIT_STORAGE_KEY = 'codeblue_request_timestamps';
const MAX_REQUESTS_PER_HOUR = 3;
const ONE_HOUR_MS = 60 * 60 * 1000;

interface EmergencyRequestRow {
  id: string;
  patient_name: string;
  patient_phone: string;
  user_lat: number;
  user_lng: number;
  medicine: string;
  status: EmergencyRequest['status'];
  wave: WaveNumber;
  current_wave_radius: number;
  created_at: number;
  rejected_by_ids: string[] | null;
  accepted_by: EmergencyRequest['acceptedBy'] | null;
  requires_prescription: boolean | null;
  prescription_url: string | null;
}

function isTransientNetworkError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('aborted')
  );
}

function mapRowToRequest(row: EmergencyRequestRow): EmergencyRequest {
  return {
    id: row.id,
    patientName: row.patient_name,
    patientPhone: row.patient_phone,
    userLat: Number(row.user_lat),
    userLng: Number(row.user_lng),
    medicine: row.medicine,
    status: row.status,
    wave: row.wave,
    currentWaveRadius: Number(row.current_wave_radius),
    createdAt: Number(row.created_at),
    rejectedByIds: row.rejected_by_ids ?? [],
    requiresPrescription: Boolean(row.requires_prescription),
    ...(row.prescription_url ? { prescriptionUrl: row.prescription_url } : {}),
    ...(row.accepted_by ? { acceptedBy: row.accepted_by } : {}),
  };
}

function loadStoredUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

function getRecentLocalTimestamps(now: number): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RATE_LIMIT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (ts): ts is number => typeof ts === 'number' && now - ts < ONE_HOUR_MS
    );
  } catch {
    return [];
  }
}

function recordLocalRequestTimestamp(now: number): void {
  if (typeof window === 'undefined') return;
  try {
    const recent = getRecentLocalTimestamps(now);
    recent.push(now);
    window.localStorage.setItem(RATE_LIMIT_STORAGE_KEY, JSON.stringify(recent));
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(loadStoredUser);
  const [requests, setRequests] = useState<EmergencyRequest[]>([]);
  const [activeRequestId, setActiveRequestId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(ACTIVE_REQ_STORAGE_KEY);
  });
  const [dbError, setDbError] = useState<string | null>(() =>
    isSupabaseConfigured
      ? null
      : 'Supabase keys missing: add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env (and Vercel Environment Variables, then Redeploy).'
  );

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let isMounted = true;

    async function fetchRequests() {
      const { data, error } = await supabase
        .from('emergency_requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (!isMounted) return;

      if (error) {
        if (!isTransientNetworkError(error.message)) {
          setDbError(`Database read error: ${error.message}`);
        }
        return;
      }

      if (data) {
        setDbError(null);
        const mapped = (data as EmergencyRequestRow[]).map(mapRowToRequest);
        setRequests((prev) =>
          JSON.stringify(prev) === JSON.stringify(mapped) ? prev : mapped
        );
      }
    }

    fetchRequests();
    const pollInterval = window.setInterval(fetchRequests, 3000);

    const channel = supabase
      .channel('emergency_requests_realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'emergency_requests' },
        (payload) => {
          const incoming = mapRowToRequest(payload.new as EmergencyRequestRow);
          setRequests((prev) =>
            prev.some((req) => req.id === incoming.id)
              ? prev.map((req) => (req.id === incoming.id ? incoming : req))
              : [incoming, ...prev]
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'emergency_requests' },
        (payload) => {
          const updated = mapRowToRequest(payload.new as EmergencyRequestRow);
          if (updated.status === 'ACCEPTED') {
            setDbError(null);
          }
          setRequests((prev) =>
            prev.map((req) => (req.id === updated.id ? updated : req))
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'emergency_requests' },
        (payload) => {
          const deletedId = (payload.old as { id?: string }).id;
          if (!deletedId) return;
          setRequests((prev) => prev.filter((req) => req.id !== deletedId));
        }
      )
      .subscribe();

    return () => {
      isMounted = false;
      window.clearInterval(pollInterval);
      supabase.removeChannel(channel);
    };
  }, []);

  const handleLogin = useCallback((loggedInUser: UserProfile) => {
    try {
      window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(loggedInUser));
    } catch {
      // Ignore storage quota errors
    }
    setUser(loggedInUser);
  }, []);

  const handleLogout = useCallback(() => {
    window.localStorage.removeItem(USER_STORAGE_KEY);
    window.localStorage.removeItem(ACTIVE_REQ_STORAGE_KEY);
    setUser(null);
    setActiveRequestId(null);
  }, []);

  const handleUpdateLocation = useCallback((coords: GpsCoordinates) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, lat: coords.lat, lng: coords.lng };
      try {
        window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage quota errors
      }
      return updated;
    });
  }, []);

  const handleCreateRequest = useCallback(
    async (
      medicine: string,
      options?: { requiresPrescription?: boolean; prescriptionUrl?: string }
    ) => {
      if (!user) return;
      if (!isSupabaseConfigured) {
        setDbError(
          'Cannot send request: VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is missing in this build.'
        );
        return;
      }

      const now = Date.now();
      const localTimestamps = getRecentLocalTimestamps(now);
      const serverTimestamps = user.phone
        ? requests
            .filter(
              (req) =>
                req.patientPhone === user.phone &&
                now - req.createdAt < ONE_HOUR_MS
            )
            .map((req) => req.createdAt)
        : [];
      const combinedTimestamps = Array.from(
        new Set([...localTimestamps, ...serverTimestamps])
      ).sort((a, b) => a - b);

      if (combinedTimestamps.length >= MAX_REQUESTS_PER_HOUR) {
        const oldest = combinedTimestamps[0];
        const waitMins = Math.max(
          1,
          Math.ceil((oldest + ONE_HOUR_MS - now) / 60000)
        );
        setDbError(
          `Anti-spam limit: Maximum ${MAX_REQUESTS_PER_HOUR} emergency broadcasts per hour. Please try again in ${waitMins} min.`
        );
        return;
      }

      setDbError(null);
      const initialRadius = getWaveRadiusKm(1);
      const requiresPrescription = Boolean(options?.requiresPrescription);
      const prescriptionUrl = options?.prescriptionUrl;

      const newRequest: EmergencyRequest = {
        id: `req-${now}-${Math.random().toString(36).slice(2, 7)}`,
        patientName: user.name || 'Patient',
        patientPhone: user.phone ?? '',
        userLat: Number.isFinite(user.lat) ? user.lat : 0,
        userLng: Number.isFinite(user.lng) ? user.lng : 0,
        medicine,
        status: 'SEARCHING',
        wave: 1,
        currentWaveRadius: initialRadius,
        createdAt: now,
        rejectedByIds: [],
        requiresPrescription,
        ...(prescriptionUrl ? { prescriptionUrl } : {}),
      };

      recordLocalRequestTimestamp(now);
      setRequests((prev) => [newRequest, ...prev]);
      setActiveRequestId(newRequest.id);
      try {
        window.localStorage.setItem(ACTIVE_REQ_STORAGE_KEY, newRequest.id);
      } catch {
        // Ignore storage quota errors
      }

      const { error } = await supabase.from('emergency_requests').insert({
        id: newRequest.id,
        patient_name: newRequest.patientName,
        patient_phone: newRequest.patientPhone,
        user_lat: newRequest.userLat,
        user_lng: newRequest.userLng,
        medicine: newRequest.medicine,
        status: newRequest.status,
        wave: newRequest.wave,
        current_wave_radius: newRequest.currentWaveRadius,
        created_at: newRequest.createdAt,
        rejected_by_ids: newRequest.rejectedByIds,
        requires_prescription: newRequest.requiresPrescription,
        prescription_url: newRequest.prescriptionUrl ?? null,
      });

      if (error) {
        setDbError(`Insert failed: ${error.message}`);
        setRequests((prev) => prev.filter((req) => req.id !== newRequest.id));
        setActiveRequestId(null);
        window.localStorage.removeItem(ACTIVE_REQ_STORAGE_KEY);
      }
    },
    [user, requests]
  );

  const handleUpdateWave = useCallback(
    async (requestId: string, wave: WaveNumber, radiusKm: number) => {
      setRequests((prev) =>
        prev.map((req) =>
          req.id === requestId && req.status === 'SEARCHING'
            ? { ...req, wave, currentWaveRadius: radiusKm }
            : req
        )
      );

      if (!isSupabaseConfigured) return;

      const { error } = await supabase
        .from('emergency_requests')
        .update({ wave, current_wave_radius: radiusKm })
        .eq('id', requestId)
        .eq('status', 'SEARCHING');

      if (error && !isTransientNetworkError(error.message)) {
        setDbError(`Wave update failed: ${error.message}`);
      }
    },
    []
  );

  const handleExpireRequest = useCallback(async (requestId: string) => {
    setRequests((prev) =>
      prev.map((req) =>
        req.id === requestId && req.status === 'SEARCHING'
          ? { ...req, status: 'NO_MATCH' }
          : req
      )
    );

    if (!isSupabaseConfigured) return;

    const { error } = await supabase
      .from('emergency_requests')
      .update({ status: 'NO_MATCH' })
      .eq('id', requestId)
      .eq('status', 'SEARCHING');

    if (error && !isTransientNetworkError(error.message)) {
      setDbError(`Expire update failed: ${error.message}`);
    }
  }, []);

  const handleCancelRequest = useCallback(async (requestId: string) => {
    setRequests((prev) => prev.filter((req) => req.id !== requestId));
    setActiveRequestId((prev) => (prev === requestId ? null : prev));
    window.localStorage.removeItem(ACTIVE_REQ_STORAGE_KEY);

    if (!isSupabaseConfigured) return;

    const { error } = await supabase
      .from('emergency_requests')
      .delete()
      .eq('id', requestId);

    if (error && !isTransientNetworkError(error.message)) {
      setDbError(`Cancel failed: ${error.message}`);
    }
  }, []);

  const handleAcceptRequest = useCallback(
    async (requestId: string, pharmacist: UserProfile, counterNote?: string) => {
      if (!isSupabaseConfigured) return;

      const trimmedNote = counterNote?.trim();
      const trimmedLicense = pharmacist.drugLicenseNumber?.trim();
      const acceptedBy = {
        pharmacistId: pharmacist.id,
        pharmacistName: pharmacist.name,
        shopName: pharmacist.shopName ?? '',
        phone: pharmacist.phone,
        lat: Number.isFinite(pharmacist.lat) ? pharmacist.lat : 0,
        lng: Number.isFinite(pharmacist.lng) ? pharmacist.lng : 0,
        acceptedAt: Date.now(),
        ...(trimmedNote ? { counterNote: trimmedNote } : {}),
        ...(trimmedLicense ? { drugLicenseNumber: trimmedLicense } : {}),
      };

      const { data, error } = await supabase
        .from('emergency_requests')
        .update({
          status: 'ACCEPTED',
          accepted_by: acceptedBy,
        })
        .eq('id', requestId)
        .eq('status', 'SEARCHING')
        .select()
        .maybeSingle();

      if (error) {
        setDbError(`Accept failed: ${error.message}`);
        return;
      }

      if (data) {
        setDbError(null);
        const confirmed = mapRowToRequest(data as EmergencyRequestRow);
        setRequests((prev) =>
          prev.map((req) => (req.id === requestId ? confirmed : req))
        );
      }
    },
    []
  );

  const handleReleaseRequest = useCallback(
    async (requestId: string, pharmacistId: string) => {
      const now = Date.now();
      const initialRadius = getWaveRadiusKm(1);
      let mergedIds: string[] = [pharmacistId];

      setRequests((prev) =>
        prev.map((req) => {
          if (req.id !== requestId) return req;
          mergedIds = Array.from(
            new Set([...(req.rejectedByIds ?? []), pharmacistId])
          );
          const { acceptedBy: _removed, ...rest } = req;
          return {
            ...rest,
            status: 'SEARCHING',
            wave: 1,
            currentWaveRadius: initialRadius,
            createdAt: now,
            rejectedByIds: mergedIds,
          };
        })
      );

      if (!isSupabaseConfigured) return;

      const { data: latestRow } = await supabase
        .from('emergency_requests')
        .select('rejected_by_ids')
        .eq('id', requestId)
        .maybeSingle();

      const serverIds = Array.isArray(latestRow?.rejected_by_ids)
        ? (latestRow.rejected_by_ids as string[])
        : [];
      const finalIds = Array.from(new Set([...serverIds, ...mergedIds]));

      const { error } = await supabase
        .from('emergency_requests')
        .update({
          status: 'SEARCHING',
          accepted_by: null,
          wave: 1,
          current_wave_radius: initialRadius,
          created_at: now,
          rejected_by_ids: finalIds,
        })
        .eq('id', requestId);

      if (error) {
        setDbError(`Re-queue failed: ${error.message}`);
      }
    },
    []
  );

  const handleRejectRequest = useCallback(
    async (requestId: string, pharmacistId: string) => {
      let mergedIds: string[] = [pharmacistId];

      setRequests((prev) =>
        prev.map((req) => {
          if (req.id !== requestId) return req;
          mergedIds = Array.from(
            new Set([...(req.rejectedByIds ?? []), pharmacistId])
          );
          return { ...req, rejectedByIds: mergedIds };
        })
      );

      if (!isSupabaseConfigured) return;

      const { data: latestRow } = await supabase
        .from('emergency_requests')
        .select('rejected_by_ids')
        .eq('id', requestId)
        .maybeSingle();

      const serverIds = Array.isArray(latestRow?.rejected_by_ids)
        ? (latestRow.rejected_by_ids as string[])
        : [];
      const finalIds = Array.from(new Set([...serverIds, ...mergedIds]));

      const { error } = await supabase
        .from('emergency_requests')
        .update({ rejected_by_ids: finalIds })
        .eq('id', requestId);

      if (error && !isTransientNetworkError(error.message)) {
        setDbError(`Reject failed: ${error.message}`);
      }
    },
    []
  );

  const activePatientRequest = useMemo(() => {
    if (!user || user.role !== 'patient') return null;
    if (activeRequestId) {
      const byId = requests.find((req) => req.id === activeRequestId);
      if (byId) return byId;
    }
    return (
      requests.find(
        (req) =>
          req.patientName === user.name && req.patientPhone === user.phone
      ) ?? null
    );
  }, [requests, user, activeRequestId]);

  if (!user) {
    return (
      <div>
        {dbError && (
          <div className="bg-red-600 px-4 py-2 text-center text-sm font-medium text-white">
            {dbError}
          </div>
        )}
        <AuthScreen onLogin={handleLogin} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <PwaInstallBanner />
      <AppHeader
        user={user}
        onLogout={handleLogout}
        onUpdateLocation={handleUpdateLocation}
      />
      {dbError && (
        <div className="mx-auto mt-3 flex max-w-2xl items-center justify-between rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>{dbError}</span>
          <button
            type="button"
            onClick={() => setDbError(null)}
            className="ml-4 font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}
      {user.role === 'patient' ? (
        <PatientDashboard
          user={user}
          activeRequest={activePatientRequest}
          onCreateRequest={handleCreateRequest}
          onUpdateWave={handleUpdateWave}
          onExpireRequest={handleExpireRequest}
          onCancelRequest={handleCancelRequest}
        />
      ) : (
        <PharmacistDashboard
          user={user}
          requests={requests}
          onAcceptRequest={handleAcceptRequest}
          onRejectRequest={handleRejectRequest}
          onReleaseRequest={handleReleaseRequest}
          onCompleteRequest={handleCancelRequest}
        />
      )}
    </div>
  );
}