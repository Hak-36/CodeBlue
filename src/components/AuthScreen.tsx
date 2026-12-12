import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Cross,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  Store,
  User,
} from 'lucide-react';
import {
  GpsCoordinates,
  LocationPermissionStatus,
  queryLocationPermission,
  requestLiveLocation,
} from '../dispatch/location';
import { UserProfile, UserRole } from '../dispatch/types';

interface AuthScreenProps {
  onLogin: (user: UserProfile) => void;
}

export function AuthScreen({ onLogin }: AuthScreenProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [shopName, setShopName] = useState('');
  const [shopAddress, setShopAddress] = useState('');
  const [drugLicenseNumber, setDrugLicenseNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [permissionState, setPermissionState] =
    useState<LocationPermissionStatus>('prompt');
  const [gpsCoords, setGpsCoords] = useState<GpsCoordinates | null>(null);

  useEffect(() => {
    let active = true;
    queryLocationPermission().then((status) => {
      if (!active) return;
      setPermissionState(status);
      if (status === 'granted') {
        requestLiveLocation()
          .then((coords) => {
            if (active) setGpsCoords(coords);
          })
          .catch(() => {
            // User can still explicitly click Enable Location
          });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleEnableLocation = async () => {
    if (locating) return;
    setError(null);
    setLocating(true);
    try {
      const coords = await requestLiveLocation();
      setGpsCoords(coords);
      setPermissionState('granted');
    } catch (err) {
      setPermissionState('denied');
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to enable location access.'
      );
    } finally {
      setLocating(false);
    }
  };

  const handleSelectRole = (role: UserRole) => {
    setSelectedRole(role);
    setError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedRole || locating) return;

    if (!name.trim() || !phone.trim()) {
      setError('Please enter your name and phone number.');
      return;
    }

    if (selectedRole === 'pharmacist') {
      if (!shopName.trim() || !shopAddress.trim()) {
        setError('Please enter your shop name and shop address.');
        return;
      }
      if (drugLicenseNumber.trim().length < 5) {
        setError(
          'Please enter a valid retail Drug License Number (e.g., DL-AP-20B-21B-4821).'
        );
        return;
      }
    }

    setError(null);
    setLocating(true);

    try {
      const coords = gpsCoords ?? (await requestLiveLocation());
      setGpsCoords(coords);
      setPermissionState('granted');

      const user: UserProfile = {
        id: `${selectedRole}-${Date.now()}`,
        role: selectedRole,
        name: name.trim(),
        phone: phone.trim(),
        lat: coords.lat,
        lng: coords.lng,
        ...(selectedRole === 'pharmacist'
          ? {
              shopName: shopName.trim(),
              shopAddress: shopAddress.trim(),
              drugLicenseNumber: drugLicenseNumber.trim().toUpperCase(),
            }
          : {}),
      };

      localStorage.setItem('codeblue_user', JSON.stringify(user));

      // TODO: INSERT INTO SUPABASE HERE (save registered user profile to 'users' table)
      onLogin(user);
    } catch (err) {
      setPermissionState('denied');
      setError(
        err instanceof Error
          ? err.message
          : 'Location permission is required to continue.'
      );
    } finally {
      setLocating(false);
    }
  };

  const renderLocationPromptCard = () => (
    <div
      data-testid="location-prompt-card"
      className={`rounded-xl border p-4 flex flex-col gap-3 ${
        gpsCoords
          ? 'bg-[#059669]/8 border-[#059669]/30'
          : permissionState === 'denied'
            ? 'bg-amber-50 border-amber-300'
            : 'bg-[#F8FAFC] border-slate-200'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {gpsCoords ? (
            <CheckCircle2
              className="w-5 h-5 text-[#059669] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ) : (
            <Navigation
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                permissionState === 'denied'
                  ? 'text-[#D97706]'
                  : 'text-[#1E3A8A]'
              }`}
              aria-hidden="true"
            />
          )}
          <div>
            <div className="text-sm font-semibold text-[#0F172A]">
              {gpsCoords
                ? 'Location Enabled'
                : permissionState === 'denied'
                  ? 'Location Permission Needed'
                  : 'Enable Location Access'}
            </div>
            <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
              {gpsCoords
                ? `Live GPS ready (${gpsCoords.lat.toFixed(4)}, ${gpsCoords.lng.toFixed(4)})`
                : 'CodeBlue needs your GPS location to match nearby pharmacies by real distance.'}
            </p>
          </div>
        </div>
      </div>

      {!gpsCoords && (
        <button
          type="button"
          onClick={handleEnableLocation}
          disabled={locating}
          className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-[#1E3A8A] bg-white hover:bg-[#1E3A8A]/5 disabled:opacity-60 text-[#1E3A8A] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
        >
          {locating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Requesting Location...</span>
            </>
          ) : (
            <>
              <MapPin className="w-4 h-4" aria-hidden="true" />
              <span>
                {permissionState === 'denied'
                  ? 'Retry Enable Location'
                  : 'Enable Location'}
              </span>
            </>
          )}
        </button>
      )}
    </div>
  );

  if (!selectedRole) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col items-center justify-center px-4 py-10">
        <main className="w-full max-w-lg mx-auto">
          <section
            aria-labelledby="auth-landing-title"
            className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs flex flex-col gap-6"
          >
            <div>
              <div className="flex items-center gap-3.5 mb-3">
                <div
                  className="w-11 h-11 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <Cross className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div>
                  <h1
                    id="auth-landing-title"
                    className="text-2xl font-bold tracking-tight text-[#0F172A]"
                  >
                    CodeBlue
                  </h1>
                  <p className="text-sm font-medium text-slate-600">
                    Emergency Medicine Dispatch
                  </p>
                </div>
              </div>

              <p className="text-[15px] text-slate-600 leading-relaxed">
                Select your role to register with live GPS and enter the dispatch network.
              </p>
            </div>

            {renderLocationPromptCard()}

            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => handleSelectRole('patient')}
                className="min-h-[120px] p-5 rounded-2xl bg-[#1E3A8A] hover:bg-[#172554] active:scale-[0.99] text-white text-left flex flex-col justify-between gap-4 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
              >
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                  <User className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-lg font-bold">I am a Patient</div>
                  <div className="text-xs text-blue-100 mt-1">
                    Request emergency medicine nearby
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectRole('pharmacist')}
                className="min-h-[120px] p-5 rounded-2xl border-2 border-[#1E3A8A] bg-white hover:bg-[#1E3A8A]/5 active:scale-[0.99] text-[#1E3A8A] text-left flex flex-col justify-between gap-4 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
              >
                <div className="w-10 h-10 rounded-xl bg-[#1E3A8A]/10 flex items-center justify-center">
                  <Store className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-lg font-bold text-[#0F172A]">
                    I am a Pharmacist
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    Receive alerts &amp; confirm stock
                  </div>
                </div>
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col items-center justify-center px-4 py-10">
      <main className="w-full max-w-md mx-auto">
        <div className="mb-4">
          <button
            type="button"
            onClick={() => setSelectedRole(null)}
            disabled={locating}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back</span>
          </button>
        </div>

        <section
          aria-labelledby="register-title"
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs"
        >
          <div className="mb-5">
            <h1 id="register-title" className="text-xl font-bold text-[#0F172A]">
              {selectedRole === 'patient'
                ? 'Patient Registration'
                : 'Pharmacist Registration'}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Enable location access and complete your details below.
            </p>
          </div>

          <div className="mb-5">{renderLocationPromptCard()}</div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <div>
              <label
                htmlFor="reg-name"
                className="block text-sm font-semibold text-[#0F172A] mb-1.5"
              >
                Name
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="reg-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setError(null);
                    setName(e.target.value);
                  }}
                  placeholder="Enter your full name"
                  className="w-full min-h-[48px] pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-[#0F172A] text-base font-medium focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-phone"
                className="block text-sm font-semibold text-[#0F172A] mb-1.5"
              >
                Phone Number
              </label>
              <div className="relative">
                <Phone
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="reg-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setError(null);
                    setPhone(e.target.value);
                  }}
                  placeholder="Enter your phone number"
                  className="w-full min-h-[48px] pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-[#0F172A] text-base font-medium focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
                  required
                />
              </div>
            </div>

            {selectedRole === 'pharmacist' && (
              <>
                <div>
                  <label
                    htmlFor="reg-shop-name"
                    className="block text-sm font-semibold text-[#0F172A] mb-1.5"
                  >
                    Shop Name
                  </label>
                  <div className="relative">
                    <Store
                      className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-shop-name"
                      type="text"
                      value={shopName}
                      onChange={(e) => {
                        setError(null);
                        setShopName(e.target.value);
                      }}
                      placeholder="Enter pharmacy shop name"
                      className="w-full min-h-[48px] pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-[#0F172A] text-base font-medium focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-shop-address"
                    className="block text-sm font-semibold text-[#0F172A] mb-1.5"
                  >
                    Shop Address
                  </label>
                  <div className="relative">
                    <MapPin
                      className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-shop-address"
                      type="text"
                      value={shopAddress}
                      onChange={(e) => {
                        setError(null);
                        setShopAddress(e.target.value);
                      }}
                      placeholder="Enter full shop address"
                      className="w-full min-h-[48px] pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-[#0F172A] text-base font-medium focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-drug-license"
                    className="block text-sm font-semibold text-[#0F172A] mb-1.5"
                  >
                    Retail Drug License Number (Form 20 / 21)
                  </label>
                  <div className="relative">
                    <ShieldCheck
                      className="w-4 h-4 text-[#059669] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-drug-license"
                      type="text"
                      value={drugLicenseNumber}
                      onChange={(e) => {
                        setError(null);
                        setDrugLicenseNumber(e.target.value);
                      }}
                      placeholder="e.g., DL-AP-20B-21B-4821"
                      className="w-full min-h-[48px] pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-[#0F172A] text-base font-medium uppercase focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
                      required
                    />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Displayed to patients as a Verified Pharmacy badge upon acceptance.
                  </p>
                </div>
              </>
            )}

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
              disabled={locating}
              className="w-full min-h-[56px] mt-2 px-6 py-3.5 rounded-xl bg-[#1E3A8A] hover:bg-[#172554] disabled:opacity-70 text-white font-semibold text-base flex items-center justify-center gap-2.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
            >
              {locating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  <span>Capturing Live GPS...</span>
                </>
              ) : (
                <span>Continue to Dashboard</span>
              )}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}