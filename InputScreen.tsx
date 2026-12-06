import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, Type, Upload } from 'lucide-react';
import { InputMode } from '../dispatch/protocol';

interface InputScreenProps {
  onBack: () => void;
  onExtracted: (mode: InputMode) => void;
}

const INPUT_OPTIONS: Array<{
  mode: InputMode;
  label: string;
  description: string;
  Icon: typeof Camera;
}> = [
  {
    mode: 'scan',
    label: 'Scan',
    description: 'Capture prescription or strip label with camera',
    Icon: Camera,
  },
  {
    mode: 'upload',
    label: 'Upload',
    description: 'Select prescription photo or PDF from device',
    Icon: Upload,
  },
  {
    mode: 'type',
    label: 'Type',
    description: 'Enter medication name and dosage manually',
    Icon: Type,
  },
];

export function InputScreen({ onBack, onExtracted }: InputScreenProps) {
  const [selectedMode, setSelectedMode] = useState<InputMode | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleSelect = (mode: InputMode) => {
    if (selectedMode !== null) {
      return;
    }
    setSelectedMode(mode);
    timerRef.current = window.setTimeout(() => {
      onExtracted(mode);
    }, 2000);
  };

  return (
    <section aria-labelledby="input-screen-title" className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          disabled={selectedMode !== null}
          className="min-h-[56px] px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back</span>
        </button>
        <span className="text-xs font-medium text-slate-500 tabular-nums">
          Step 1 of 3
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <h1
          id="input-screen-title"
          className="text-xl font-bold text-[#0F172A] mb-1.5"
        >
          Submit Prescription
        </h1>
        <p className="text-sm text-slate-600 mb-6">
          Choose an input method to identify the emergency medicine.
        </p>

        {selectedMode !== null ? (
          <div
            role="status"
            aria-live="polite"
            data-testid="ocr-loading"
            className="py-10 px-4 flex flex-col items-center justify-center text-center border border-slate-100 rounded-xl bg-[#F8FAFC]"
          >
            <div
              className="w-11 h-11 rounded-full border-[3.5px] border-slate-200 border-t-[#1E3A8A] clinical-spinner mb-4"
              aria-hidden="true"
            />
            <p className="text-base font-semibold text-[#0F172A]">
              Extracting Medicine Details...
            </p>
            <p className="text-sm text-slate-600 mt-1">
              Parsing prescription via Gemini OCR ({selectedMode})
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {INPUT_OPTIONS.map(({ mode, label, description, Icon }) => (
              <button
                key={mode}
                type="button"
                onClick={() => handleSelect(mode)}
                className="w-full min-h-[56px] px-4 py-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-white hover:border-[#1E3A8A] active:scale-[0.99] text-left flex items-center gap-4 transition-all cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
              >
                <div
                  className="w-11 h-11 rounded-lg bg-[#1E3A8A]/10 text-[#1E3A8A] group-hover:bg-[#1E3A8A] group-hover:text-white flex items-center justify-center shrink-0 transition-colors"
                  aria-hidden="true"
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-base font-semibold text-[#0F172A]">
                    {label}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {description}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
