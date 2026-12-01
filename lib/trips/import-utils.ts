import type { ImportedTripMediaDraft } from './import-types';

export function compareImportedMediaByTime(
  left: ImportedTripMediaDraft,
  right: ImportedTripMediaDraft,
) {
  if (left.takenAt && right.takenAt) {
    return left.takenAt.localeCompare(right.takenAt);
  }

  if (left.takenAt) {
    return -1;
  }

  if (right.takenAt) {
    return 1;
  }

  return left.selectionIndex - right.selectionIndex;
}

export function pickEarlierIso(current: string | null, next: string | null) {
  if (!current) {
    return next;
  }

  if (!next) {
    return current;
  }

  return current.localeCompare(next) <= 0 ? current : next;
}

export function pickLaterIso(current: string | null, next: string | null) {
  if (!current) {
    return next;
  }

  if (!next) {
    return current;
  }

  return current.localeCompare(next) >= 0 ? current : next;
}

export function getDayKey(takenAt: string | null) {
  if (!takenAt) {
    return null;
  }

  const date = new Date(takenAt);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function toTimeMs(value: string | null) {
  if (!value) {
    return null;
  }

  const parsed = new Date(value).getTime();

  return Number.isNaN(parsed) ? null : parsed;
}

export function haversineKm(
  [lng1, lat1]: [number, number],
  [lng2, lat2]: [number, number],
) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatCoordinateLabel(latitude: number, longitude: number) {
  return `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`;
}
