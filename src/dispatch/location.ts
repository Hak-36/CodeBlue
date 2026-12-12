export type LocationPermissionStatus =
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'unsupported';

export interface GpsCoordinates {
  lat: number;
  lng: number;
}

export function formatGeolocationError(code?: number): string {
  if (code === 1) {
    return 'Location permission is blocked. Allow location access in your browser settings or address bar, then click Enable Location again.';
  }
  if (code === 3) {
    return 'Location request timed out. Make sure GPS/location services are turned on and try again.';
  }
  return 'Unable to detect your location. Please enable device location services and try again.';
}

export async function queryLocationPermission(): Promise<LocationPermissionStatus> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return 'unsupported';
  }
  if (!navigator.permissions?.query) {
    return 'prompt';
  }
  try {
    const status = await navigator.permissions.query({
      name: 'geolocation' as PermissionName,
    });
    if (
      status.state === 'granted' ||
      status.state === 'prompt' ||
      status.state === 'denied'
    ) {
      return status.state;
    }
    return 'prompt';
  } catch {
    return 'prompt';
  }
}

export function requestLiveLocation(): Promise<GpsCoordinates> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error(formatGeolocationError()));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      (error) => {
        reject(new Error(formatGeolocationError(error.code)));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  });
}
