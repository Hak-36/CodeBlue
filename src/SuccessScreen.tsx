import { CheckCircle2, ExternalLink, MapPin, RotateCcw } from 'lucide-react';
import { MAPS_URL, MedicineDetails } from '../dispatch/protocol';

interface SuccessScreenProps {
  medicine: MedicineDetails;
  onStartOver: () => void;
}

export function SuccessScreen({ medicine, onStartOver }: SuccessScreenProps) {
  return (
    <section aria-labelledby="success-screen-title" className="flex flex-col gap-5">
      <div
        role="status"
        data-testid="success-banner"
        className="rounded-2xl bg-[#059669] text-white p-5 shadow-xs flex items-start gap-3.5"
      >
        <CheckCircle2 className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h1
            id="success-screen-title"
            className="text-base font-semibold leading-snug"
          >
            Pharmacy accepted. Start now and save a life.
          </h1>
          <p className="text-xs text-emerald-50 mt-1">
            Exclusive stock lock confirmed for {medicine.name}.
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="text-xs font-semibold text-slate-500 mb-1">
          Confirmed Pickup Pharmacy
        </div>
        <h2 className="text-xl font-bold text-[#0F172A]">
          Balaji Medical Hall
        </h2>

        <div className="flex items-center gap-2 text-sm font-semibold text-[#059669] mt-2 tabular-nums">
          <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>2.0 km away</span>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col gap-2 text-sm">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-600">Medicine Reserved</span>
            <span className="font-semibold text-[#0F172A] text-right">
              {medicine.name}
            </span>
          </div>
          {medicine.quantity && (
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-600">Quantity</span>
              <span className="font-medium text-[#0F172A] text-right">
                {medicine.quantity}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <a
          href={MAPS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full min-h-[56px] px-6 py-3.5 rounded-xl bg-[#1E3A8A] hover:bg-[#172554] active:scale-[0.99] text-white font-semibold text-base flex items-center justify-center gap-2.5 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
        >
          <span>Open in Google Maps</span>
          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
        </a>

        <button
          type="button"
          onClick={onStartOver}
          className="w-full min-h-[56px] px-6 py-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:scale-[0.99] text-[#0F172A] font-semibold text-base flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
        >
          <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Start Over</span>
        </button>
      </div>
    </section>
  );
}
