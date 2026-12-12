export type UserRole = 'patient' | 'pharmacist';

export type RequestStatus = 'SEARCHING' | 'ACCEPTED' | 'NO_MATCH';

export type WaveNumber = 1 | 2 | 3;

export interface UserProfile {
  id: string;
  role: UserRole;
  name: string;
  phone: string;
  lat: number;
  lng: number;
  shopName?: string;
  shopAddress?: string;
  drugLicenseNumber?: string;
}

export interface EmergencyRequest {
  id: string;
  patientName: string;
  patientPhone: string;
  userLat: number;
  userLng: number;
  medicine: string;
  status: RequestStatus;
  wave: WaveNumber;
  currentWaveRadius: number;
  createdAt: number;
  rejectedByIds: string[];
  acceptedBy?: {
    pharmacistId: string;
    pharmacistName: string;
    shopName: string;
    phone: string;
    lat: number;
    lng: number;
    acceptedAt?: number;
    counterNote?: string;
    drugLicenseNumber?: string;
  };
  requiresPrescription: boolean;
  prescriptionUrl?: string;
}