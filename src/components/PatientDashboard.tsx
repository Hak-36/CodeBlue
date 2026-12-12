import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  Loader2,
  MapPin,
  MessageSquareText,
  Phone,
  PhoneCall,
  Pill,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Store,
  Type,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  buildMapsDirectionsUrl,
  getWaveLabel,
  getWaveRadiusKm,
} from '../dispatch/geo';
import {
  findExactBrandSalt,
  searchMedicines,
  type MedicineSuggestion,
} from '../dispatch/medicineCatalog';
import {
  checkPrescriptionRequired,
  uploadPrescriptionPhoto,
} from '../dispatch/prescriptionCheck';
import { EmergencyRequest, UserProfile, WaveNumber } from '../dispatch/types';

interface PatientDashboardProps {
  user: UserProfile;
  activeRequest: EmergencyRequest | null;
  onCreateRequest: (
    medicine: string,
    options?: { requiresPrescription?: boolean; prescriptionUrl?: string }
  ) => Promise<void> | void;
  onUpdateWave: (requestId: string, wave: WaveNumber, radiusKm: number) => void;
  onExpireRequest: (requestId: string) => void;
  onCancelRequest: (requestId: string) => void;
}

type PatientInputStage = 'idle' | 'options' | 'edit';

const WAVE_2_MS = 15000;
const WAVE_3_MS = 30000;
const EXPIRE_MS = 45000;
const HOLD_DURATION_MS = 15 * 60 * 1000;

function formatHoldCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PatientDashboard({
  user,
  activeRequest,
  onCreateRequest,
  onUpdateWave,
  onExpireRequest,
  onCancelRequest,
}: PatientDashboardProps) {
  const [inputStage, setInputStage] = useState<PatientInputStage>('idle');
  const [medicineName, setMedicineName] = useState('');
  const [selectedSalt, setSelectedSalt] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [prescriptionFile, setPrescriptionFile] = useState<File | null>(null);
  const [prescriptionPreviewUrl, setPrescriptionPreviewUrl] = useState<string | null>(null);
  const [isUploadingRx, setIsUploadingRx] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(45);
  const [holdRemainingMs, setHoldRemainingMs] = useState<number>(HOLD_DURATION_MS);

  // Live Camera Modal state
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [isCameraStarting, setIsCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const searchStatus = activeRequest?.status ?? null;

  const suggestions = useMemo(
    () => searchMedicines(medicineName, 5),
    [medicineName]
  );

  const resolvedSalt = useMemo(() => {
    if (selectedSalt) return selectedSalt;
    const exact = findExactBrandSalt(medicineName);
    return exact ? exact.salt : null;
  }, [medicineName, selectedSalt]);

  const rxCheck = useMemo(
    () => checkPrescriptionRequired(`${medicineName} ${resolvedSalt ?? ''}`),
    [medicineName, resolvedSalt]
  );

  // Open and cleanly release live camera stream
  useEffect(() => {
    if (!isCameraOpen) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    setCameraError(null);
    setIsCameraStarting(true);

    async function openCameraStream() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (!cancelled) {
          setCameraError(
            'Live camera is not supported in this browser. Use Upload Photo instead.'
          );
          setIsCameraStarting(false);
        }
        return;
      }

      try {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facingMode } },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        if (!cancelled) {
          setCameraError(
            'Camera access was blocked or no webcam was found. Allow camera permission in your browser bar or upload a photo.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsCameraStarting(false);
        }
      }
    }

    openCameraStream();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [isCameraOpen, facingMode]);

  // Synced 15-minute hold timer after pharmacist acceptance
  useEffect(() => {
    if (
      !activeRequest ||
      activeRequest.status !== 'ACCEPTED' ||
      !activeRequest.acceptedBy
    ) {
      return;
    }

    const holdStart =
      activeRequest.acceptedBy.acceptedAt ?? activeRequest.createdAt;
    const deadline = holdStart + HOLD_DURATION_MS;

    const updateHold = () => {
      setHoldRemainingMs(Math.max(0, deadline - Date.now()));
    };

    updateHold();
    const timer = window.setInterval(updateHold, 1000);
    return () => window.clearInterval(timer);
  }, [
    activeRequest?.id,
    activeRequest?.status,
    activeRequest?.acceptedBy?.acceptedAt,
    activeRequest?.createdAt,
  ]);

  // Wave timer: 0-15s Wave 1 (3km), 15-30s Wave 2 (10km), 30-45s Wave 3 (20km), 45s -> NO_MATCH
  useEffect(() => {
    if (!activeRequest || activeRequest.status !== 'SEARCHING') {
      return;
    }

    const activeId = activeRequest.id;
    const startedAt = activeRequest.createdAt || Date.now();
    const elapsed = Date.now() - startedAt;

    if (elapsed >= EXPIRE_MS) {
      onExpireRequest(activeId);
      return;
    }

    const wave2Timer =
      elapsed < WAVE_2_MS
        ? window.setTimeout(() => {
            onUpdateWave(activeId, 2, getWaveRadiusKm(2));
          }, WAVE_2_MS - elapsed)
        : undefined;

    const wave3Timer =
      elapsed < WAVE_3_MS
        ? window.setTimeout(() => {
            onUpdateWave(activeId, 3, getWaveRadiusKm(3));
          }, WAVE_3_MS - elapsed)
        : undefined;

    const expireTimer = window.setTimeout(() => {
      onExpireRequest(activeId);
    }, EXPIRE_MS - elapsed);

    const tickInterval = window.setInterval(() => {
      const remaining = Math.max(
        0,
        Math.ceil((startedAt + EXPIRE_MS - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
    }, 500);

    setSecondsLeft(
      Math.max(0, Math.ceil((startedAt + EXPIRE_MS - Date.now()) / 1000))
    );

    return () => {
      if (wave2Timer) window.clearTimeout(wave2Timer);
      if (wave3Timer) window.clearTimeout(wave3Timer);
      window.clearTimeout(expireTimer);
      window.clearInterval(tickInterval);
    };
  }, [
    activeRequest?.id,
    activeRequest?.status,
    activeRequest?.createdAt,
    onUpdateWave,
    onExpireRequest,
  ]);

  useEffect(() => {
    return () => {
      if (prescriptionPreviewUrl) {
        URL.revokeObjectURL(prescriptionPreviewUrl);
      }
    };
  }, [prescriptionPreviewUrl]);

  const attachPrescriptionFile = (file: File) => {
    if (prescriptionPreviewUrl) {
      URL.revokeObjectURL(prescriptionPreviewUrl);
    }
    setPrescriptionFile(file);
    setPrescriptionPreviewUrl(URL.createObjectURL(file));
    setFormError(null);
    setInputStage('edit');
  };

  const clearAttachedPrescription = () => {
    if (prescriptionPreviewUrl) {
      URL.revokeObjectURL(prescriptionPreviewUrl);
    }
    setPrescriptionFile(null);
    setPrescriptionPreviewUrl(null);
  };

  const handleFilePicked = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      attachPrescriptionFile(file);
    }
    event.target.value = '';
  };

  const handleSelectSuggestion = (item: MedicineSuggestion) => {
    setMedicineName(item.brand);
    setSelectedSalt(item.salt);
    setShowSuggestions(false);
    setFormError(null);
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('Camera frame is not ready yet. Wait a moment and try again.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCameraError('Unable to capture image in this browser.');
      return;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError('Failed to capture photo. Please try again.');
          return;
        }
        const capturedFile = new File(
          [blob],
          `prescription-scan-${Date.now()}.jpg`,
          { type: 'image/jpeg' }
        );
        setIsCameraOpen(false);
        attachPrescriptionFile(capturedFile);
      },
      'image/jpeg',
      0.9
    );
  };

  const handleSearchSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = medicineName.trim();
    if (!trimmed) {
      setFormError('Please type the medicine name and strength before searching.');
      return;
    }

    setFormError(null);

    const formattedMedicine =
      resolvedSalt &&
      !trimmed.toLowerCase().includes(resolvedSalt.toLowerCase())
        ? `${trimmed} (Salt: ${resolvedSalt})`
        : trimmed;

    try {
      let uploadedUrl: string | undefined;
      if (prescriptionFile) {
        setIsUploadingRx(true);
        uploadedUrl = await uploadPrescriptionPhoto(prescriptionFile);
      }

      await onCreateRequest(formattedMedicine, {
        requiresPrescription: rxCheck.requiresPrescription,
        ...(uploadedUrl ? { prescriptionUrl: uploadedUrl } : {}),
      });

      clearAttachedPrescription();
      setMedicineName('');
      setSelectedSalt(null);
      setShowSuggestions(false);
      setInputStage('idle');
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to upload prescription photo. Please try again.';
      setFormError(message);
    } finally {
      setIsUploadingRx(false);
    }
  };

  // 1. ACCEPTED SCREEN
  if (
    searchStatus === 'ACCEPTED' &&
    activeRequest &&
    activeRequest.acceptedBy
  ) {
    const {
      pharmacistName,
      shopName,
      phone,
      lat,
      lng,
      counterNote,
      drugLicenseNumber,
    } = activeRequest.acceptedBy;
    const mapsHref = buildMapsDirectionsUrl(user.lat, user.lng, lat, lng);
    const isHoldExpired = holdRemainingMs === 0;
    const isHoldLow = holdRemainingMs > 0 && holdRemainingMs < 3 * 60 * 1000;

    return (
      <main className="w-full max-w-md mx-auto px-4 py-8">
        <section
          aria-labelledby="patient-accepted-title"
          className="flex flex-col gap-5"
        >
          <div
            role="status"
            data-testid="patient-success-banner"
            className="rounded-2xl bg-[#059669] text-white p-6 shadow-xs flex items-start gap-3.5"
          >
            <CheckCircle2 className="w-7 h-7 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h1
                id="patient-accepted-title"
                className="text-lg font-bold leading-snug"
              >
                Store Accepted! Go to the store and save the life.
              </h1>
              <p className="text-sm text-emerald-50 mt-1">
                Stock confirmed for {activeRequest.medicine}.
              </p>
            </div>
          </div>

          <div
            className={`rounded-2xl border px-5 py-3.5 flex items-center justify-between gap-3 ${
              isHoldExpired
                ? 'bg-red-50 border-red-300 text-red-900'
                : isHoldLow
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-white border-slate-200 text-[#0F172A]'
            }`}
          >
            <div className="flex items-center gap-2.5 text-sm font-semibold">
              <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isHoldExpired
                  ? '15-min counter hold expired — call shop first'
                  : 'Counter Stock Hold'}
              </span>
            </div>
            <span className="text-base font-bold tabular-nums px-2.5 py-0.5 rounded-lg bg-slate-900/5">
              {formatHoldCountdown(holdRemainingMs)}
            </span>
          </div>

          {counterNote && (
            <div className="rounded-2xl border border-[#1E3A8A]/25 bg-[#1E3A8A]/6 p-4 flex items-start gap-3">
              <MessageSquareText
                className="w-5 h-5 text-[#1E3A8A] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-[#1E3A8A]">
                  Note from Pharmacist
                </div>
                <p className="text-sm font-semibold text-[#0F172A] mt-0.5">
                  {counterNote}
                </p>
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#059669]/12 text-[#059669] flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500">
                  Accepting Pharmacy
                </div>
                <h2 className="text-xl font-bold text-[#0F172A]">{shopName}</h2>
                {drugLicenseNumber && (
                  <div className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#059669]/10 text-[#065F46] text-xs font-bold">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Verified Pharmacy · DL {drugLicenseNumber}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2.5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-600 flex items-center gap-2">
                  <User className="w-4 h-4 text-[#1E3A8A]" aria-hidden="true" />
                  Pharmacist Name
                </span>
                <span className="font-semibold text-[#0F172A] text-right">
                  {pharmacistName}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-600 flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#1E3A8A]" aria-hidden="true" />
                  Phone Number
                </span>
                <a
                  href={`tel:${phone}`}
                  className="font-bold text-[#1E3A8A] underline tabular-nums text-right"
                >
                  {phone}
                </a>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <a
              href={mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[56px] px-6 py-3.5 rounded-xl bg-[#1E3A8A] hover:bg-[#172554] text-white font-semibold text-base flex items-center justify-center gap-2.5 transition-colors"
            >
              <MapPin className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Open in Google Maps</span>
              <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={() => onCancelRequest(activeRequest.id)}
              className="w-full min-h-[56px] px-6 py-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#0F172A] font-semibold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Start New Search</span>
            </button>
          </div>
        </section>
      </main>
    );
  }

  // 2. NO_MATCH TERMINAL FALLBACK SCREEN
  if (searchStatus === 'NO_MATCH' && activeRequest) {
    const nearby24x7MapsUrl = `https://www.google.com/maps/search/24+hour+pharmacy+medical+store/@${user.lat},${user.lng},14z`;

    return (
      <main className="w-full max-w-md mx-auto px-4 py-8">
        <section
          aria-labelledby="patient-nomatch-title"
          data-testid="patient-nomatch-screen"
          className="flex flex-col gap-5"
        >
          <div
            role="alert"
            className="rounded-2xl bg-amber-600 text-white p-6 shadow-xs flex items-start gap-3.5"
          >
            <AlertTriangle className="w-7 h-7 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h1
                id="patient-nomatch-title"
                className="text-lg font-bold leading-snug"
              >
                No Pharmacy Accepted Within 20 km
              </h1>
              <p className="text-sm text-amber-50 mt-1">
                All 3 dispatch waves finished for{' '}
                <span className="font-bold">{activeRequest.medicine}</span>. Use an immediate option below:
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col gap-3">
            <button
              type="button"
              onClick={() => {
                const previousMedicine = activeRequest.medicine;
                onCancelRequest(activeRequest.id);
                setMedicineName(previousMedicine);
                setSelectedSalt(null);
                setFormError(null);
                setInputStage('edit');
              }}
              className="w-full min-h-[56px] px-5 py-3.5 rounded-xl bg-[#1E3A8A] hover:bg-[#172554] text-white font-semibold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Retry / Try Generic Salt Name</span>
            </button>

            <a
              href={nearby24x7MapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[56px] px-5 py-3.5 rounded-xl border border-slate-300 bg-[#F8FAFC] hover:bg-white hover:border-[#1E3A8A] text-[#0F172A] font-semibold text-base flex items-center justify-center gap-2 transition-colors"
            >
              <MapPin className="w-5 h-5 text-[#1E3A8A] shrink-0" aria-hidden="true" />
              <span>Open 24×7 Pharmacies on Maps</span>
              <ExternalLink className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            </a>
          </div>

          <div className="bg-red-50 border border-red-200 rounded-2xl p-5 flex flex-col gap-3">
            <div className="text-xs font-bold uppercase tracking-wide text-red-800">
              Life-Threatening Medical Emergency?
            </div>
            <div className="grid grid-cols-2 gap-3">
              <a
                href="tel:108"
                className="min-h-[52px] px-4 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Call 108 Ambulance</span>
              </a>
              <a
                href="tel:112"
                className="min-h-[52px] px-4 py-3 rounded-xl border border-red-300 bg-white hover:bg-red-100 text-red-900 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Call 112 Emergency</span>
              </a>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onCancelRequest(activeRequest.id)}
            className="w-full min-h-[48px] px-5 py-2.5 rounded-xl text-slate-600 hover:text-[#0F172A] font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Dismiss Request</span>
          </button>
        </section>
      </main>
    );
  }

  // 3. SEARCHING RADAR SCREEN
  if (searchStatus === 'SEARCHING' && activeRequest) {
    const waveText = getWaveLabel(activeRequest.wave);

    return (
      <main className="w-full max-w-md mx-auto px-4 py-8">
        <section
          aria-labelledby="patient-radar-title"
          className="flex flex-col gap-5"
        >
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col items-center text-center">
            <div className="text-xs font-semibold text-slate-500 mb-1">
              Broadcasting Emergency Request
            </div>
            <h1
              id="patient-radar-title"
              className="text-xl font-bold text-[#0F172A] mb-2"
            >
              {activeRequest.medicine}
            </h1>

            {activeRequest.prescriptionUrl && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#059669]/10 text-[#065F46] text-xs font-semibold mb-3">
                <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                Prescription Attached
              </span>
            )}

            <div
              className="relative w-48 h-48 flex items-center justify-center mb-6 mt-2"
              aria-hidden="true"
              data-testid="patient-radar"
            >
              <div className="absolute inset-0 rounded-full border border-slate-200" />
              <div className="absolute inset-6 rounded-full border border-slate-200" />
              <div className="absolute inset-0 rounded-full border-2 border-[#1E3A8A] bg-[#1E3A8A]/6 radar-ring" />
              <div className="absolute inset-0 rounded-full border-2 border-[#1E3A8A] bg-[#1E3A8A]/6 radar-ring radar-ring-delay-1" />
              <div className="absolute inset-0 rounded-full border-2 border-[#1E3A8A] bg-[#1E3A8A]/6 radar-ring radar-ring-delay-2" />
              <div className="relative z-10 w-14 h-14 rounded-full bg-[#1E3A8A] text-white flex items-center justify-center shadow-sm">
                <Radio className="w-6 h-6" />
              </div>
            </div>

            <p
              role="status"
              aria-live="polite"
              data-testid="wave-status-text"
              className="text-base font-bold text-[#1E3A8A]"
            >
              {waveText}
            </p>
            <p className="text-xs text-slate-600 mt-1.5 inline-flex items-center gap-1.5 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Wave cycle ends in {secondsLeft}s</span>
            </p>

            <div className="w-full mt-5 pt-4 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs tabular-nums">
              {[1, 2, 3].map((w) => {
                const isActive = activeRequest.wave === w;
                const radius = w === 1 ? '3km' : w === 2 ? '10km' : '20km';
                return (
                  <div
                    key={w}
                    className={`py-2 px-2 rounded-lg border font-semibold ${
                      isActive
                        ? 'bg-[#1E3A8A]/10 border-[#1E3A8A]/40 text-[#1E3A8A]'
                        : 'bg-[#F8FAFC] border-slate-200 text-slate-500'
                    }`}
                  >
                    Wave {w} ({radius})
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onCancelRequest(activeRequest.id)}
            className="w-full min-h-[56px] px-5 py-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0F172A] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Cancel Request</span>
          </button>
        </section>
      </main>
    );
  }

  // 4. INPUT STAGES
  return (
    <main className="w-full max-w-md mx-auto px-4 py-8">
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        onChange={handleFilePicked}
        className="sr-only"
        aria-label="Upload Prescription Photo"
      />

      {inputStage === 'idle' && (
        <section
          aria-labelledby="patient-idle-title"
          className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs"
        >
          <h1
            id="patient-idle-title"
            className="text-xl font-bold text-[#0F172A] mb-2"
          >
            Emergency Medicine Dispatch
          </h1>
          <p className="text-sm text-slate-600 mb-6 leading-relaxed">
            Start an emergency request to notify pharmacies near your live GPS location.
          </p>
          <button
            type="button"
            onClick={() => {
              setMedicineName('');
              setSelectedSalt(null);
              setFormError(null);
              clearAttachedPrescription();
              setInputStage('options');
            }}
            className="w-full min-h-[56px] px-6 py-3.5 rounded-xl bg-[#1E3A8A] hover:bg-[#172554] text-white font-semibold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Radio className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Find Emergency Medicine</span>
          </button>
        </section>
      )}

      {inputStage === 'options' && (
        <section
          aria-labelledby="patient-options-title"
          className="flex flex-col gap-4"
        >
          <button
            type="button"
            onClick={() => setInputStage('idle')}
            className="self-start min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back</span>
          </button>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col gap-3">
            <h1
              id="patient-options-title"
              className="text-xl font-bold text-[#0F172A] mb-1"
            >
              Provide Medicine Details
            </h1>
            <p className="text-sm text-slate-600 mb-3">
              Type the medicine name directly or open your camera to scan a prescription.
            </p>

            <button
              type="button"
              onClick={() => {
                clearAttachedPrescription();
                setMedicineName('');
                setSelectedSalt(null);
                setFormError(null);
                setInputStage('edit');
              }}
              className="w-full min-h-[56px] px-4 py-3.5 rounded-xl border-2 border-[#1E3A8A]/30 bg-[#F8FAFC] hover:bg-white hover:border-[#1E3A8A] text-left flex items-center gap-4 transition-all cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-[#1E3A8A] text-white flex items-center justify-center shrink-0">
                <Type className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-base font-semibold text-[#0F172A]">
                  Type Medicine Name
                </div>
                <div className="text-xs text-slate-600">
                  Instant autocomplete with brand-to-salt matching
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setIsCameraOpen(true)}
              className="w-full min-h-[56px] px-4 py-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-white hover:border-[#1E3A8A] text-left flex items-center gap-4 transition-all cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-[#1E3A8A]/10 text-[#1E3A8A] flex items-center justify-center shrink-0">
                <Camera className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-base font-semibold text-[#0F172A]">
                  Scan Prescription (Live Camera)
                </div>
                <div className="text-xs text-slate-600">
                  Open webcam or phone camera to snap photo
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              className="w-full min-h-[56px] px-4 py-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-white hover:border-[#1E3A8A] text-left flex items-center gap-4 transition-all cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-[#1E3A8A]/10 text-[#1E3A8A] flex items-center justify-center shrink-0">
                <Upload className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-base font-semibold text-[#0F172A]">
                  Upload Photo (Optional)
                </div>
                <div className="text-xs text-slate-600">
                  Select existing image from files or gallery
                </div>
              </div>
            </button>
          </div>
        </section>
      )}

      {inputStage === 'edit' && (
        <section
          aria-labelledby="patient-edit-title"
          className="flex flex-col gap-4"
        >
          <button
            type="button"
            onClick={() => setInputStage('options')}
            className="self-start min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back</span>
          </button>

          <form
            onSubmit={handleSearchSubmit}
            className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col gap-4"
            noValidate
          >
            <div>
              <h1
                id="patient-edit-title"
                className="text-xl font-bold text-[#0F172A]"
              >
                Enter Medicine Details
              </h1>
              <p className="text-xs text-slate-600 mt-1">
                Start typing a brand or salt name — generic equivalents attach automatically.
              </p>
            </div>

            <div className="relative">
              <label
                htmlFor="medicine-name-field"
                className="block text-sm font-semibold text-[#0F172A] mb-1.5"
              >
                Medicine Name &amp; Strength
              </label>
              <input
                id="medicine-name-field"
                type="text"
                autoComplete="off"
                value={medicineName}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => {
                  window.setTimeout(() => setShowSuggestions(false), 150);
                }}
                onChange={(e) => {
                  setFormError(null);
                  setSelectedSalt(null);
                  setMedicineName(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="e.g., Dolo 650, Augmentin 625, or Paracetamol"
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-[#0F172A] text-base font-medium focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
                required
              />

              {showSuggestions && suggestions.length > 0 && (
                <ul
                  role="listbox"
                  aria-label="Matching Medicines"
                  className="mt-1.5 rounded-xl border border-slate-200 bg-white shadow-lg divide-y divide-slate-100 overflow-hidden"
                >
                  {suggestions.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectSuggestion(item);
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-[#F8FAFC] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#0F172A] truncate">
                            {item.brand}
                          </div>
                          <div className="text-xs text-[#1E3A8A] font-medium truncate">
                            Salt: {item.salt}
                          </div>
                        </div>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 shrink-0">
                          {item.category}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {resolvedSalt && (
              <div className="rounded-xl border border-[#1E3A8A]/20 bg-[#1E3A8A]/5 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#1E3A8A] min-w-0">
                  <Pill className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    <span className="font-bold">Generic Salt Included:</span>{' '}
                    {resolvedSalt}
                  </span>
                </div>
                {selectedSalt && (
                  <button
                    type="button"
                    onClick={() => setSelectedSalt(null)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 shrink-0 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}

            {rxCheck.requiresPrescription && (
              <div
                role="status"
                className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5"
              >
                <ShieldAlert
                  className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="text-xs text-amber-950 leading-relaxed">
                  <span className="font-bold">Counter Note:</span> This falls under{' '}
                  {rxCheck.category}. The pharmacist may ask to inspect a doctor’s prescription at pickup.
                </div>
              </div>
            )}

            {prescriptionFile && prescriptionPreviewUrl ? (
              <div className="rounded-xl border border-[#059669]/40 bg-[#059669]/5 p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={prescriptionPreviewUrl}
                    alt="Attached prescription preview"
                    className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#065F46] flex items-center gap-1">
                      <FileCheck2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Photo Attached</span>
                    </div>
                    <p className="text-xs text-slate-600 truncate mt-0.5">
                      {prescriptionFile.name}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearAttachedPrescription}
                  aria-label="Remove prescription photo"
                  className="p-2 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 pt-1">
                <span>Need to attach a photo?</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsCameraOpen(true)}
                    className="font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
                  >
                    Open Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    className="font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
                  >
                    Upload File
                  </button>
                </div>
              </div>
            )}

            {formError && (
              <div
                role="alert"
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isUploadingRx}
              className="w-full min-h-[56px] px-6 py-3.5 rounded-xl bg-[#1E3A8A] hover:bg-[#172554] disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed text-white font-semibold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isUploadingRx ? (
                <>
                  <Loader2 className="w-5 h-5 shrink-0 animate-spin" aria-hidden="true" />
                  <span>Uploading Photo...</span>
                </>
              ) : (
                <>
                  <Radio className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Search Nearby</span>
                </>
              )}
            </button>
          </form>
        </section>
      )}

      {/* LIVE CAMERA SCANNER MODAL */}
      {isCameraOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Live Prescription Camera"
          className="fixed inset-0 z-50 bg-slate-950/90 p-4 flex items-center justify-center"
        >
          <div className="w-full max-w-md bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm text-[#0F172A]">
                <Camera className="w-4 h-4 text-[#1E3A8A]" aria-hidden="true" />
                <span>Scan Prescription</span>
              </div>
              <button
                type="button"
                onClick={() => setIsCameraOpen(false)}
                aria-label="Close camera"
                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative bg-slate-900 aspect-[4/3] w-full flex items-center justify-center overflow-hidden">
              {cameraError ? (
                <div className="p-6 text-center text-white flex flex-col items-center gap-3">
                  <AlertCircle className="w-8 h-8 text-amber-400" aria-hidden="true" />
                  <p className="text-sm leading-relaxed">{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCameraOpen(false);
                      uploadInputRef.current?.click();
                    }}
                    className="mt-1 px-4 py-2 rounded-xl bg-white text-[#0F172A] text-xs font-bold cursor-pointer"
                  >
                    Choose File from Device Instead
                  </button>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {isCameraStarting && (
                    <div className="absolute inset-0 bg-slate-900/80 text-white flex flex-col items-center justify-center gap-2 text-xs font-semibold">
                      <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
                      <span>Starting Camera...</span>
                    </div>
                  )}
                </>
              )}
            </div>

            {!cameraError && (
              <div className="p-4 bg-white flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setFacingMode((prev) =>
                      prev === 'environment' ? 'user' : 'environment'
                    )
                  }
                  title="Switch front or rear camera"
                  className="min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[#0F172A] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Flip</span>
                </button>

                <button
                  type="button"
                  disabled={isCameraStarting}
                  onClick={handleCapturePhoto}
                  className="flex-1 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-[#172554] disabled:bg-slate-300 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Capture Photo</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}