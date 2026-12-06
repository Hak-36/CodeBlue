export type AppStep = 'home' | 'input' | 'verify' | 'dispatch' | 'success';

export type InputMode = 'scan' | 'upload' | 'type';

export interface MedicineDetails {
  name: string;
  dosageForm: string;
  quantity: string;
}

export interface Pharmacy {
  id: string;
  name: string;
  fullName: string;
  shortLockName: string;
  distanceKm: number;
  distanceLabel: string;
  wave: 1 | 2;
}

export interface ConcurrencyLogEntry {
  id: string;
  timestamp: string;
  pharmacyName: string;
  accepted: boolean;
  tone: 'accepted' | 'neutral' | 'rejected';
  text: string;
}

export const ORIGIN_COORDS = {
  label: 'NEC Nellore (NECN)',
  lat: 14.432222,
  lng: 79.995,
};

export const DESTINATION_COORDS = {
  label: 'Balaji Medical Hall',
  lat: 14.4254131,
  lng: 79.9577721,
};

export const DEFAULT_MEDICINE: MedicineDetails = {
  name: 'Meropenem 1g Injection',
  dosageForm: 'IV Vial',
  quantity: '1 Vial',
};

export const OCR_CONFIDENCE_PERCENT = 96;

export const PHARMACIES: readonly Pharmacy[] = [
  {
    id: 'balaji',
    name: 'Balaji Medical',
    fullName: 'Balaji Medical Hall',
    shortLockName: 'Balaji Medical',
    distanceKm: 2.0,
    distanceLabel: '2.0 km',
    wave: 1,
  },
  {
    id: 'sairam',
    name: 'Sai Ram Pharmacy',
    fullName: 'Sai Ram Pharmacy',
    shortLockName: 'Sai Ram',
    distanceKm: 3.5,
    distanceLabel: '3.5 km',
    wave: 2,
  },
  {
    id: 'gayatri',
    name: 'Gayatri Chemists',
    fullName: 'Gayatri Chemists',
    shortLockName: 'Gayatri',
    distanceKm: 2.1,
    distanceLabel: '2.1 km',
    wave: 2,
  },
];

export const MAPS_URL = `https://www.google.com/maps/dir/?api=1&origin=${ORIGIN_COORDS.lat},${ORIGIN_COORDS.lng}&destination=${DESTINATION_COORDS.lat},${DESTINATION_COORDS.lng}`;

export const WAVE_1_STATUS = 'Wave 1 (2km): Pinging nearby pharmacies...';
export const WAVE_2_STATUS = 'Wave 2 (5km): Expanding search...';

export function getPharmaciesForWave(wave: 1 | 2): Pharmacy[] {
  const maxDistanceKm = wave === 1 ? 2 : 5;
  return PHARMACIES.filter((pharmacy) => pharmacy.distanceKm <= maxDistanceKm);
}

export function acquireDispatchLock(
  existingLockHolder: string | null,
  pharmacy: Pharmacy,
  timestamp: string
): {
  lockHolder: string;
  accepted: boolean;
  logEntry: ConcurrencyLogEntry;
} {
  if (!existingLockHolder) {
    return {
      lockHolder: pharmacy.shortLockName,
      accepted: true,
      logEntry: {
        id: `${pharmacy.id}-accepted`,
        timestamp,
        pharmacyName: pharmacy.name,
        accepted: true,
        tone: 'accepted',
        text: `[${timestamp}] ${pharmacy.name} tapped YES`,
      },
    };
  }

  return {
    lockHolder: existingLockHolder,
    accepted: false,
    logEntry: {
      id: `${pharmacy.id}-rejected`,
      timestamp,
      pharmacyName: pharmacy.name,
      accepted: false,
      tone: 'rejected',
      text: `[${timestamp}] ATOMIC LOCK: ${existingLockHolder} wins. ${pharmacy.shortLockName} rejected ('Already Arranged').`,
    },
  };
}

export function buildDispatchConcurrencyLogs(): ConcurrencyLogEntry[] {
  const balaji = PHARMACIES[0];
  const gayatri = PHARMACIES[2];
  const first = acquireDispatchLock(null, balaji, '02:14:01');
  const secondTap: ConcurrencyLogEntry = {
    id: `${gayatri.id}-tap`,
    timestamp: '02:14:01',
    pharmacyName: gayatri.name,
    accepted: false,
    tone: 'neutral',
    text: `[02:14:01] ${gayatri.name} tapped YES`,
  };
  const lockResolution = acquireDispatchLock(
    first.lockHolder,
    gayatri,
    '02:14:01'
  );
  return [first.logEntry, secondTap, lockResolution.logEntry];
}

export function validateMedicine(details: MedicineDetails): {
  valid: boolean;
  error?: string;
} {
  if (!details.name.trim()) {
    return {
      valid: false,
      error: 'Enter the medicine name before dispatching.',
    };
  }
  return { valid: true };
}
