import { useEffect, useState } from 'react';
import { CheckCircle2, Lock, Radio, X } from 'lucide-react';
import {
  ConcurrencyLogEntry,
  MedicineDetails,
  PHARMACIES,
  WAVE_1_STATUS,
  WAVE_2_STATUS,
  buildDispatchConcurrencyLogs,
} from '../dispatch/protocol';

interface DispatchScreenProps {
  medicine: MedicineDetails;
  onCancel: () => void;
  onComplete: () => void;
}

export function DispatchScreen({
  medicine,
  onCancel,
  onComplete,
}: DispatchScreenProps) {
  const [wave, setWave] = useState<1 | 2>(1);
  const [statusText, setStatusText] = useState<string>(WAVE_1_STATUS);
  const [logs, setLogs] = useState<ConcurrencyLogEntry[]>([]);
  const [lockAcquired, setLockAcquired] = useState<boolean>(false);

  useEffect(() => {
    const wave2Timer = window.setTimeout(() => {
      setWave(2);
      setStatusText(WAVE_2_STATUS);
    }, 2000);

    const concurrencyTimer = window.setTimeout(() => {
      setLogs(buildDispatchConcurrencyLogs());
      setLockAcquired(true);
    }, 4000);

    const completeTimer = window.setTimeout(() => {
      onComplete();
    }, 5500);

    return () => {
      window.clearTimeout(wave2Timer);
      window.clearTimeout(concurrencyTimer);
      window.clearTimeout(completeTimer);
    };
  }, [onComplete]);

  return (
    <section aria-labelledby="dispatch-screen-title" className="flex flex-col gap-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col items-center text-center">
        <div className="text-xs font-semibold text-slate-500 mb-1">
          Broadcasting Emergency Request
        </div>
        <h1
          id="dispatch-screen-title"
          className="text-xl font-bold text-[#0F172A] mb-6"
        >
          {medicine.name}
        </h1>

        <div
          className="relative w-48 h-48 flex items-center justify-center mb-6"
          aria-hidden="true"
          data-testid="dispatch-radar"
        >
          <div className="absolute inset-0 rounded-full border border-slate-200/90" />
          <div className="absolute inset-6 rounded-full border border-slate-200/90" />
          <div
            className={`absolute inset-0 rounded-full border-2 radar-ring ${
              lockAcquired
                ? 'border-[#059669] bg-[#059669]/6'
                : 'border-[#1E3A8A] bg-[#1E3A8A]/6'
            }`}
          />
          <div
            className={`absolute inset-0 rounded-full border-2 radar-ring radar-ring-delay-1 ${
              lockAcquired
                ? 'border-[#059669] bg-[#059669]/6'
                : 'border-[#1E3A8A] bg-[#1E3A8A]/6'
            }`}
          />
          <div
            className={`absolute inset-0 rounded-full border-2 radar-ring radar-ring-delay-2 ${
              lockAcquired
                ? 'border-[#059669] bg-[#059669]/6'
                : 'border-[#1E3A8A] bg-[#1E3A8A]/6'
            }`}
          />
          <div
            className={`relative z-10 w-14 h-14 rounded-full flex items-center justify-center text-white shadow-sm transition-colors duration-300 ${
              lockAcquired ? 'bg-[#059669]' : 'bg-[#1E3A8A]'
            }`}
          >
            {lockAcquired ? (
              <Lock className="w-6 h-6" />
            ) : (
              <Radio className="w-6 h-6" />
            )}
          </div>
        </div>

        <p
          role="status"
          aria-live="polite"
          data-testid="dispatch-status"
          className="text-base font-semibold text-[#1E3A8A] min-h-[24px]"
        >
          {statusText}
        </p>

        <div className="w-full mt-5 pt-4 border-t border-slate-100 flex flex-col gap-2 text-left">
          {PHARMACIES.map((pharmacy) => {
            const isPinged = wave === 2 || pharmacy.wave === 1;
            const isWinner = lockAcquired && pharmacy.id === 'balaji';
            const isRejected = lockAcquired && pharmacy.id === 'gayatri';

            return (
              <div
                key={pharmacy.id}
                className="flex items-center justify-between text-sm py-1.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    data-testid={`pharmacy-dot-${pharmacy.id}`}
                    aria-hidden="true"
                    className={`w-2.5 h-2.5 rounded-full shrink-0 transition-colors ${
                      isWinner
                        ? 'bg-[#059669]'
                        : isRejected
                          ? 'bg-red-600'
                          : isPinged
                            ? 'bg-[#1E3A8A]'
                            : 'bg-slate-300'
                    }`}
                  />
                  <span className="font-medium text-[#0F172A] truncate">
                    {pharmacy.name}
                  </span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    ({pharmacy.distanceLabel})
                  </span>
                </div>
                <span
                  className={`text-xs font-semibold tabular-nums shrink-0 ${
                    isWinner
                      ? 'text-[#059669]'
                      : isRejected
                        ? 'text-red-700'
                        : isPinged
                          ? 'text-[#1E3A8A]'
                          : 'text-slate-400'
                  }`}
                >
                  {isWinner
                    ? 'LOCK ACQUIRED'
                    : isRejected
                      ? 'REJECTED'
                      : isPinged
                        ? 'Pinging...'
                        : 'Standby'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {logs.length > 0 && (
        <div
          role="log"
          aria-live="polite"
          data-testid="concurrency-log-box"
          className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs"
        >
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-xs font-semibold text-slate-700">
              Atomic Lock Log
            </h2>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669]">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Atomic Lock
            </span>
          </div>
          <div className="flex flex-col gap-2 font-mono text-xs tabular-nums">
            {logs.map((entry) => (
              <div
                key={entry.id}
                className={`px-3 py-2 rounded-lg border leading-relaxed ${
                  entry.tone === 'accepted'
                    ? 'bg-[#059669]/10 border-[#059669]/30 text-[#065F46]'
                    : entry.tone === 'rejected'
                      ? 'bg-red-50 border-red-200 text-red-800'
                      : 'bg-slate-50 border-slate-200 text-[#0F172A]'
                }`}
              >
                {entry.text}
              </div>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={onCancel}
        className="w-full min-h-[56px] px-5 py-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0F172A] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
      >
        <X className="w-4 h-4" aria-hidden="true" />
        <span>Cancel Dispatch</span>
      </button>
    </section>
  );
}
