import { useCallback, useState } from 'react';
import {
  AppStep,
  DEFAULT_MEDICINE,
  InputMode,
  MedicineDetails,
} from './dispatch/protocol';
import { HomeScreen } from './components/HomeScreen';
import { InputScreen } from './components/InputScreen';
import { VerifyScreen } from './components/VerifyScreen';
import { DispatchScreen } from './components/DispatchScreen';
import { SuccessScreen } from './components/SuccessScreen';

function getInitialStep(): AppStep {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return 'input';
    }
  }
  return 'home';
}

export default function App() {
  const [step, setStep] = useState<AppStep>(getInitialStep);
  const [medicine, setMedicine] = useState<MedicineDetails>(DEFAULT_MEDICINE);

  const handleStart = useCallback(() => {
    setStep('input');
  }, []);

  const handleExtracted = useCallback((_mode: InputMode) => {
    setMedicine(DEFAULT_MEDICINE);
    setStep('verify');
  }, []);

  const handleConfirmDispatch = useCallback(() => {
    setStep('dispatch');
  }, []);

  const handleDispatchComplete = useCallback(() => {
    setStep('success');
  }, []);

  const handleStartOver = useCallback(() => {
    setMedicine(DEFAULT_MEDICINE);
    setStep('home');
  }, []);

  return (
    <div
      data-step={step}
      className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col items-center justify-center px-4 py-8"
    >
      <main className="w-full max-w-md mx-auto">
        <div className="flex justify-center mb-4">
          <span
            data-testid="simulation-mode-pill"
            className="inline-flex items-center px-3 py-1 rounded-full bg-slate-200/80 text-slate-600 text-xs font-medium tracking-tight"
          >
            Simulation mode
          </span>
        </div>
        {step === 'home' && <HomeScreen onStart={handleStart} />}
        {step === 'input' && (
          <InputScreen
            onBack={() => setStep('home')}
            onExtracted={handleExtracted}
          />
        )}
        {step === 'verify' && (
          <VerifyScreen
            medicine={medicine}
            onChange={setMedicine}
            onBack={() => setStep('input')}
            onConfirm={handleConfirmDispatch}
          />
        )}
        {step === 'dispatch' && (
          <DispatchScreen
            medicine={medicine}
            onCancel={() => setStep('verify')}
            onComplete={handleDispatchComplete}
          />
        )}
        {step === 'success' && (
          <SuccessScreen
            medicine={medicine}
            onStartOver={handleStartOver}
          />
        )}
      </main>
    </div>
  );
}
