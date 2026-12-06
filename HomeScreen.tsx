import { ArrowRight, Cross, ShieldCheck } from 'lucide-react';
import { PHARMACIES } from '../dispatch/protocol';

interface HomeScreenProps {
  onStart: () => void;
}

export function HomeScreen({ onStart }: HomeScreenProps) {
  return (
    <section aria-labelledby="codeblue-title" className="flex flex-col gap-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex items-center gap-3 mb-5">
          <div
            className="w-11 h-11 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <Cross className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <h1
              id="codeblue-title"
              className="text-2xl font-bold tracking-tight text-[#0F172A] leading-tight"
            >
              CodeBlue
            </h1>
            <p className="text-sm font-medium text-slate-600">
              Emergency Medicine Dispatch
            </p>
          </div>
        </div>

        <p className="text-[15px] leading-relaxed text-slate-700 mb-6">
          Rapidly locate and lock critical emergency medication across verified nearby pharmacies using automated wave broadcasting.
        </p>

        <button
          type="button"
          onClick={onStart}
          className="w-full min-h-[56px] px-6 py-3.5 rounded-xl bg-[#1E3A8A] hover:bg-[#172554] active:scale-[0.99] text-white font-semibold text-base flex items-center justify-center gap-2.5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
        >
          <span>Find Emergency Medicine</span>
          <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            Active Dispatch Network
          </h2>
          <span className="text-xs font-medium text-[#059669] flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            3 Pharmacies Ready
          </span>
        </div>

        <ul className="divide-y divide-slate-100">
          {PHARMACIES.map((pharmacy) => (
            <li
              key={pharmacy.id}
              className="py-2.5 first:pt-1 last:pb-0 flex items-center justify-between text-sm"
            >
              <span className="font-medium text-[#0F172A]">{pharmacy.name}</span>
              <span className="text-slate-600 tabular-nums font-medium">
                {pharmacy.distanceLabel}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
