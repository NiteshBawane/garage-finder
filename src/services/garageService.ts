import type { LocationState } from '../types/garage';

/**
 * Wraps the browser Geolocation API with accessible, plain-language error messages.
 */
export function requestBrowserLocation(): Promise<LocationState> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      resolve({
        status: 'unavailable',
        message:
          'Location services are not available in this browser. Please enter a Chandrapur area manually.',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        resolve({
          status: 'success',
          message: `Current location captured (${latitude.toFixed(4)}° N, ${longitude.toFixed(4)}° E).`,
          coordinates: {
            latitude,
            longitude,
            accuracyMeters: Math.round(accuracy),
          },
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          resolve({
            status: 'denied',
            message:
              'Location permission was denied. You can still search by typing Chandrapur or any local area below.',
          });
          return;
        }
        if (error.code === error.POSITION_UNAVAILABLE) {
          resolve({
            status: 'unavailable',
            message:
              'Your current position could not be determined. Please enter your Chandrapur locality manually.',
          });
          return;
        }
        if (error.code === error.TIMEOUT) {
          resolve({
            status: 'timeout',
            message: 'Location request timed out. Please retry or type your area manually.',
          });
          return;
        }
        resolve({
          status: 'error',
          message:
            'Unable to fetch your location right now. Please search manually using a locality name.',
        });
      },
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 60000,
      }
    );
  });
}
