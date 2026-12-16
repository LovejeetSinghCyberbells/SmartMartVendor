import { PermissionsAndroid, Platform } from 'react-native';

export interface DeviceCoords {
  lat: number;
  lng: number;
}

export async function requestLocationPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  try {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

export async function getCurrentDeviceLocation(
  timeoutMs = 6000,
): Promise<DeviceCoords | null> {
  try {
    const allowed = await requestLocationPermission();
    if (!allowed) {
      return null;
    }
    const geo = (
      globalThis as {
        navigator?: {
          geolocation?: { getCurrentPosition?: Function };
        };
      }
    )?.navigator?.geolocation;
    const getCurrentPosition = geo?.getCurrentPosition;
    if (!getCurrentPosition) {
      return null;
    }
    return await new Promise<DeviceCoords | null>((resolve) => {
      getCurrentPosition.call(
        geo,
        (pos: { coords?: { latitude?: number; longitude?: number } }) => {
          const lat = pos?.coords?.latitude;
          const lng = pos?.coords?.longitude;
          if (typeof lat === 'number' && typeof lng === 'number') {
            resolve({ lat, lng });
          } else {
            resolve(null);
          }
        },
        () => resolve(null),
        { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 10000 },
      );
    });
  } catch {
    return null;
  }
}
