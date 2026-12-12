import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  MapPin,
  PauseCircle,
  Phone,
  Pill,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  User,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { filterRequestsForPharmacist } from '../dispatch/geo';
import { EmergencyRequest, UserProfile } from '../dispatch/types';

interface PharmacistDashboardProps {
  user: UserProfile;
  requests: EmergencyRequest[];
  onAcceptRequest: (
    requestId: string,
    pharmacist: UserProfile,
    counterNote?: string
  ) => void;
  onRejectRequest: (requestId: string, pharmacistId: string) => void;
  onReleaseRequest: (requestId: string, pharmacistId: string) => void;
  onCompleteRequest: (requestId: string) => void;
}

const HOLD_DURATION_MS = 15 * 60 * 1000;

function formatHoldCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function playEmergencyChime(ctx: AudioContext | null) {
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;
  const notes = [
    { freq: 880, start: 0, duration: 0.14 },
    { freq: 1174.66, start: 0.16, duration: 0.16 },
    { freq: 880, start: 0.36, duration: 0.14 },
    { freq: 1174.66, start: 0.52, duration: 0.24 },
  ];

  for (const note of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(note.freq, now + note.start);

    gain.gain.setValueAtTime(0.001, now + note.start);
    gain.gain.exponentialRampToValueAtTime(0.28, now + note.start + 0.02);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + note.start + note.duration
    );

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + note.start);
    osc.stop(now + note.start + note.duration + 0.02);
  }
}

export function PharmacistDashboard({
  user,
  requests,
  onAcceptRequest,
  onRejectRequest,
  onReleaseRequest,
  onCompleteRequest,
}: PharmacistDashboardProps) {
  const [scanning, setScanning] = useState(true);
  const [zoomedRxUrl, setZoomedRxUrl] = useState<string | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notifPermission, setNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const alertedIdsRef = useRef<Set<string>>(new Set());

  const ensureAudioUnlocked = useCallback(() => {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const handleEnableAlerts = async () => {
    const ctx = ensureAudioUnlocked();
    setSoundEnabled(true);
    playEmergencyChime(ctx);

    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        const result = await Notification.requestPermission();
        setNotifPermission(result);
      } else {
        setNotifPermission(Notification.permission);
      }
    }
  };

  useEffect(() => {
    const unlock = () => {
      ensureAudioUnlocked();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, [ensureAudioUnlocked]);

  const visibleRequests = scanning
    ? filterRequestsForPharmacist(requests, user.id, user.lat, user.lng)
    : [];

  const acceptedRequests = requests.filter(
    (req) =>
      req.status === 'ACCEPTED' &&
      req.acceptedBy?.pharmacistId === user.id
  );

  // Tick 1-second clock for active hold timers
  useEffect(() => {
    if (acceptedRequests.length === 0) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [acceptedRequests.length]);

  // Trigger audio chime, vibration, and OS notification whenever a new request enters range
  useEffect(() => {
    if (!scanning || visibleRequests.length === 0) return;

    let hasBrandNew = false;

    for (const { request, distanceKm } of visibleRequests) {
      if (!alertedIdsRef.current.has(request.id)) {
        alertedIdsRef.current.add(request.id);
        hasBrandNew = true;

        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            const notification = new Notification(
              `Urgent Request: ${request.medicine}`,
              {
                body: `${request.patientName} (${distanceKm.toFixed(2)} km away) · Wave ${request.wave}`,
                tag: request.id,
                requireInteraction: true,
              }
            );
            notification.onclick = () => {
              window.focus();
              notification.close();
            };
          } catch {
            // Ignore environments where Notification constructor is restricted
          }
        }
      }
    }

    if (hasBrandNew) {
      if (soundEnabled) {
        const ctx = ensureAudioUnlocked();
        playEmergencyChime(ctx);
      }
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([300, 150, 300, 150, 400]);
      }
    }
  }, [scanning, visibleRequests, soundEnabled, ensureAudioUnlocked]);

  // Repeat reminder chime every 12s while at least one request is still unanswered
  useEffect(() => {
    if (!scanning || !soundEnabled || visibleRequests.length === 0) return;

    const repeatTimer = window.setInterval(() => {
      const ctx = ensureAudioUnlocked();
      playEmergencyChime(ctx);
    }, 12000);

    return () => window.clearInterval(repeatTimer);
  }, [scanning, soundEnabled, visibleRequests.length, ensureAudioUnlocked]);

  // Flash browser tab title while emergency requests are waiting
  useEffect(() => {
    const defaultTitle = 'CodeBlue — Pharmacy Dispatch';
    if (!scanning || visibleRequests.length === 0) {
      document.title = defaultTitle;
      return;
    }

    let toggle = false;
    const count = visibleRequests.length;
    const titleInterval = window.setInterval(() => {
      toggle = !toggle;
      document.title = toggle
        ? `(${count}) URGENT MEDICINE REQUEST!`
        : defaultTitle;
    }, 1000);

    return () => {
      window.clearInterval(titleInterval);
      document.title = defaultTitle;
    };
  }, [scanning, visibleRequests.length]);

  return (
    <main className="w-full max-w-3xl mx-auto px-4 py-8 flex flex-col gap-6">
      <div className="bg-white border border-slate-200 rounded-2xl px-6 py-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-bold text-[#0F172A]">
              {user.shopName ?? 'Pharmacy Dispatch Desk'}
            </h1>
            {user.drugLicenseNumber && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#059669]/10 text-[#065F46] text-xs font-bold">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Verified · DL {user.drugLicenseNumber}</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
            {user.shopAddress} · GPS {user.lat.toFixed(4)}, {user.lng.toFixed(4)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleEnableAlerts}
            title="Test alert chime and enable desktop notifications"
            className={`min-h-[48px] px-3.5 py-2 rounded-xl border font-semibold text-xs inline-flex items-center gap-2 transition-colors cursor-pointer ${
              notifPermission === 'granted'
                ? 'bg-[#1E3A8A]/8 border-[#1E3A8A]/25 text-[#1E3A8A] hover:bg-[#1E3A8A]/15'
                : 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100'
            }`}
          >
            {notifPermission === 'granted' ? (
              <>
                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Test Chime</span>
              </>
            ) : (
              <>
                <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Enable Alerts</span>
              </>
            )}
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={scanning}
            onClick={() => {
              ensureAudioUnlocked();
              setScanning((prev) => !prev);
            }}
            className={`min-h-[48px] px-4 py-2 rounded-xl border font-semibold text-sm inline-flex items-center gap-2.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
              scanning
                ? 'bg-[#059669]/10 border-[#059669]/35 text-[#065F46]'
                : 'bg-slate-100 border-slate-300 text-slate-700'
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-2.5 h-2.5 rounded-full ${
                scanning ? 'bg-[#059669] animate-pulse' : 'bg-slate-400'
              }`}
            />
            <span>{scanning ? 'Scanning: ON' : 'Scanning: OFF'}</span>
          </button>
        </div>
      </div>

      {scanning && visibleRequests.length > 0 && (
        <div
          role="status"
          className="rounded-xl bg-red-50 border border-red-300 px-4 py-3 flex items-center justify-between gap-3 text-red-900"
        >
          <div className="flex items-center gap-2.5 text-sm font-bold">
            <BellRing className="w-5 h-5 text-red-600 animate-bounce shrink-0" aria-hidden="true" />
            <span>
              {visibleRequests.length} active emergency{' '}
              {visibleRequests.length === 1 ? 'request' : 'requests'} awaiting response
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            className="text-xs font-semibold underline text-red-800 hover:text-red-950 cursor-pointer shrink-0"
          >
            {soundEnabled ? 'Mute Chime' : 'Unmute Chime'}
          </button>
        </div>
      )}

      {!scanning ? (
        <section
          data-testid="pharmacist-scanning-off"
          className="bg-white border border-slate-200 rounded-2xl p-10 shadow-xs flex flex-col items-center justify-center text-center min-h-[280px]"
        >
          <PauseCircle className="w-12 h-12 text-slate-400 mb-4" aria-hidden="true" />
          <h2 className="text-xl font-bold text-[#0F172A]">Scanning is OFF</h2>
          <p className="text-sm text-slate-600 mt-1.5 max-w-md">
            Incoming emergency medicine alerts are paused. Toggle Scanning ON to listen for live requests.
          </p>
        </section>
      ) : visibleRequests.length > 0 ? (
        <section aria-label="Incoming Emergency Requests" className="flex flex-col gap-5">
          {visibleRequests.map(({ request, distanceKm }) => {
            const hasRxImage = Boolean(request.prescriptionUrl);
            const showRxNotice = request.requiresPrescription || hasRxImage;

            return (
              <div
                key={request.id}
                role="alertdialog"
                data-testid="pharmacist-alert-card"
                className="bg-white border-2 border-red-600 rounded-2xl overflow-hidden shadow-lg"
              >
                <div className="bg-red-600 text-white px-6 py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
                    <div>
                      <h2 className="text-lg font-bold">
                        Incoming Emergency Request
                      </h2>
                      <p className="text-xs text-red-100 font-medium">
                        Wave {request.wave} ({request.currentWaveRadius}km radius)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {showRxNotice && (
                      <span className="text-xs font-bold bg-amber-300 text-amber-950 px-2.5 py-1 rounded-lg">
                        Rx Note
                      </span>
                    )}
                    <span className="text-xs font-bold bg-white text-red-700 px-3 py-1 rounded-lg tabular-nums">
                      {distanceKm.toFixed(2)} km
                    </span>
                  </div>
                </div>

                <div className="p-6 flex flex-col gap-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-start gap-3">
                      <User className="w-5 h-5 text-[#1E3A8A] shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <div className="text-xs font-semibold text-slate-500">
                          Patient Name
                        </div>
                        <div className="text-base font-bold text-[#0F172A] mt-0.5">
                          {request.patientName}
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-start gap-3">
                      <Phone className="w-5 h-5 text-[#1E3A8A] shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <div className="text-xs font-semibold text-slate-500">
                          Patient Phone
                        </div>
                        <div className="text-base font-bold text-[#0F172A] mt-0.5 tabular-nums">
                          {request.patientPhone}
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-start gap-3">
                      <Pill className="w-5 h-5 text-[#1E3A8A] shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <div className="text-xs font-semibold text-slate-500">
                          Medicine Name
                        </div>
                        <div className="text-base font-bold text-[#0F172A] mt-0.5">
                          {request.medicine}
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-start gap-3">
                      <MapPin className="w-5 h-5 text-[#1E3A8A] shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <div className="text-xs font-semibold text-slate-500">
                          Distance
                        </div>
                        <div className="text-base font-bold text-[#0F172A] mt-0.5 tabular-nums">
                          {distanceKm.toFixed(2)} km
                        </div>
                      </div>
                    </div>
                  </div>

                  {showRxNotice && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-4 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-amber-950 font-bold text-sm">
                          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0" aria-hidden="true" />
                          <span>
                            {request.requiresPrescription
                              ? 'Schedule H / Restricted Drug — Check Rx at Counter'
                              : 'Patient Attached Prescription'}
                          </span>
                        </div>
                        {request.prescriptionUrl && (
                          <button
                            type="button"
                            onClick={() => setZoomedRxUrl(request.prescriptionUrl!)}
                            className="px-3 py-1.5 rounded-lg bg-[#1E3A8A] hover:bg-[#172554] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Zoom Rx</span>
                          </button>
                        )}
                      </div>

                      {request.prescriptionUrl && (
                        <button
                          type="button"
                          onClick={() => setZoomedRxUrl(request.prescriptionUrl!)}
                          className="w-full overflow-hidden rounded-lg border border-amber-200 bg-white block cursor-zoom-in"
                        >
                          <img
                            src={request.prescriptionUrl}
                            alt={`Prescription uploaded by ${request.patientName}`}
                            className="w-full max-h-48 object-contain bg-slate-900/5"
                          />
                        </button>
                      )}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor={`counter-note-${request.id}`}
                      className="block text-xs font-semibold text-slate-600 mb-1.5"
                    >
                      Optional Counter Note (MRP, closing time, or generic brand)
                    </label>
                    <input
                      id={`counter-note-${request.id}`}
                      type="text"
                      value={notesById[request.id] ?? ''}
                      onChange={(e) =>
                        setNotesById((prev) => ({
                          ...prev,
                          [request.id]: e.target.value,
                        }))
                      }
                      placeholder="e.g., ₹140 · Generic equivalent available · Open till 11 PM"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        const note = notesById[request.id];
                        onAcceptRequest(request.id, user, note);
                      }}
                      className="w-full min-h-[56px] px-6 py-3.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-bold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                      <span>Accept &amp; Hold 15m</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onRejectRequest(request.id, user.id)}
                      className="w-full min-h-[56px] px-6 py-3.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-[#0F172A] font-bold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <XCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      ) : (
        <section
          data-testid="pharmacist-listening"
          className="bg-white border border-slate-200 rounded-2xl p-10 shadow-xs flex flex-col items-center justify-center text-center min-h-[280px]"
        >
          <div className="relative w-28 h-28 flex items-center justify-center mb-5" aria-hidden="true">
            <div className="absolute inset-0 rounded-full border-2 border-[#1E3A8A] bg-[#1E3A8A]/6 radar-ring" />
            <div className="relative z-10 w-14 h-14 rounded-full bg-[#1E3A8A] text-white flex items-center justify-center shadow-sm">
              <Radio className="w-6 h-6" />
            </div>
          </div>

          <h2 className="text-xl font-bold text-[#0F172A]">
            Listening for Emergency Requests...
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 max-w-md">
            Live patient broadcasts within your active Haversine wave radius will appear here automatically.
          </p>
        </section>
      )}

      {acceptedRequests.length > 0 && (
        <section
          aria-label="Accepted Dispatches"
          className="bg-white border border-[#059669]/40 rounded-2xl p-6 shadow-xs flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-[#059669] font-bold text-base">
              <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Active Stock Holds (15-Min Window)</span>
            </div>
          </div>

          <ul className="divide-y divide-slate-100">
            {acceptedRequests.map((req) => {
              const holdStart =
                req.acceptedBy?.acceptedAt ?? req.createdAt;
              const remainingMs = Math.max(
                0,
                holdStart + HOLD_DURATION_MS - nowMs
              );
              const isExpired = remainingMs === 0;

              return (
                <li
                  key={req.id}
                  className="py-4 first:pt-1 last:pb-0 flex flex-col gap-3 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[#0F172A]">
                        {req.patientName}
                      </span>
                      <span className="text-slate-600">· {req.medicine}</span>
                      {req.prescriptionUrl && (
                        <button
                          type="button"
                          onClick={() => setZoomedRxUrl(req.prescriptionUrl!)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#059669]/10 text-[#065F46] text-xs font-semibold hover:bg-[#059669]/20 cursor-pointer"
                        >
                          <FileCheck2 className="w-3 h-3" aria-hidden="true" />
                          <span>View Rx</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums ${
                          isExpired
                            ? 'bg-red-100 text-red-800'
                            : 'bg-emerald-50 text-[#065F46]'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {isExpired
                            ? 'Hold Expired'
                            : `Hold: ${formatHoldCountdown(remainingMs)}`}
                        </span>
                      </span>

                      <a
                        href={`tel:${req.patientPhone}`}
                        className="font-semibold text-[#1E3A8A] underline tabular-nums"
                      >
                        {req.patientPhone}
                      </a>
                    </div>
                  </div>

                  {req.acceptedBy?.counterNote && (
                    <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
                      Note sent: {req.acceptedBy.counterNote}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onCompleteRequest(req.id)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Patient Picked Up</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onReleaseRequest(req.id, user.id)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Stock Sold / Re-Queue</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {zoomedRxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full Prescription View"
          onClick={() => setZoomedRxUrl(null)}
          className="fixed inset-0 z-50 bg-slate-950/85 p-4 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <span className="font-bold text-sm text-[#0F172A]">
                Patient Prescription Photo
              </span>
              <button
                type="button"
                onClick={() => setZoomedRxUrl(null)}
                aria-label="Close prescription preview"
                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 bg-slate-900 flex items-center justify-center max-h-[80vh] overflow-auto">
              <img
                src={zoomedRxUrl}
                alt="Full size patient prescription"
                className="max-h-[74vh] w-auto object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}