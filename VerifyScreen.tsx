import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, Radio, ShieldAlert } from 'lucide-react';
import {
  MedicineDetails,
  OCR_CONFIDENCE_PERCENT,
  validateMedicine,
} from '../dispatch/protocol';

interface VerifyScreenProps {
  medicine: MedicineDetails;
  onChange: (updated: MedicineDetails) => void;
  onBack: () => void;
  onConfirm: () => void;
}

export function VerifyScreen({
  medicine,
  onChange,
  onBack,
  onConfirm,
}: VerifyScreenProps) {
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const result = validateMedicine(medicine);
    if (!result.valid) {
      setError(result.error ?? 'Please enter a valid medicine name.');
      return;
    }
    setError(null);
    onConfirm();
  };

  return (
    <section aria-labelledby="verify-screen-title" className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[56px] px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back</span>
        </button>
        <span className="text-xs font-medium text-slate-500 tabular-nums">
          Step 2 of 3
        </span>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col gap-5"
        noValidate
      >
        <div>
          <div className="flex items-center justify-between gap-3">
            <h1
              id="verify-screen-title"
              className="text-xl font-bold text-[#0F172A]"
            >
              Verify Medicine
            </h1>

            <span
              data-testid="confidence-badge"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#D97706]/12 border border-[#D97706]/40 text-[#92400E] text-xs font-semibold tabular-nums shrink-0"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
              <span>Confidence: {OCR_CONFIDENCE_PERCENT}%</span>
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1.5">
            Review and edit extracted details before broadcasting.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <label
              htmlFor="medicine-name-input"
              className="block text-sm font-semibold text-[#0F172A] mb-1.5"
            >
              Medicine Name &amp; Strength
            </label>
            <input
              id="medicine-name-input"
              type="text"
              value={medicine.name}
              onChange={(e) => {
                setError(null);
                onChange({ ...medicine, name: e.target.value });
              }}
              className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-[#0F172A] text-base font-medium focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A] transition-colors"
              placeholder="e.g., Meropenem 1g Injection"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="medicine-form-input"
                className="block text-sm font-semibold text-[#0F172A] mb-1.5"
              >
                Formulation
              </label>
              <input
                id="medicine-form-input"
                type="text"
                value={medicine.dosageForm}
                onChange={(e) =>
                  onChange({ ...medicine, dosageForm: e.target.value })
                }
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-[#0F172A] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A] transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="medicine-qty-input"
                className="block text-sm font-semibold text-[#0F172A] mb-1.5"
              >
                Quantity
              </label>
              <input
                id="medicine-qty-input"
                type="text"
                value={medicine.quantity}
                onChange={(e) =>
                  onChange({ ...medicine, quantity: e.target.value })
                }
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-[#0F172A] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A] transition-colors"
              />
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          className="w-full min-h-[56px] px-6 py-3.5 rounded-xl bg-[#1E3A8A] hover:bg-[#172554] active:scale-[0.99] text-white font-semibold text-base flex items-center justify-center gap-2.5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
        >
          <Radio className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>Confirm &amp; Dispatch</span>
        </button>
      </form>
    </section>
  );
}
