import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import piexif from "piexifjs";

import type {
  ImportedTripMediaDraft,
  LocatedImportedTripMediaDraft,
} from "./import-types";

const EXIF_HEADER_LENGTH = 1280 * 1024;
type ExifRecord = Record<string, unknown>;

export async function resolvePickedAsset(
  asset: ImagePicker.ImagePickerAsset,
  selectionIndex: number,
): Promise<ImportedTripMediaDraft> {
  const exif = await readPickedAssetExif(asset);
  const coordinate = getCoordinate(exif);

  return {
    hasGps: coordinate != null,
    latitude: coordinate?.latitude ?? null,
    longitude: coordinate?.longitude ?? null,
    placementStatus: coordinate ? "placed" : "missing_location",
    remoteUrl: asset.uri,
    selectionIndex,
    sourceAssetId: asset.assetId ?? null,
    takenAt: getTakenAtFromExif(exif),
    type: asset.type === "video" ? "video" : "photo",
  };
}

export async function resolvePickedAssetTakenAt(
  asset: ImagePicker.ImagePickerAsset,
) {
  return getTakenAtFromExif(await readPickedAssetExif(asset));
}

export function isLocatedAsset(
  asset: ImportedTripMediaDraft,
): asset is LocatedImportedTripMediaDraft {
  return asset.latitude != null && asset.longitude != null;
}

async function readPickedAssetExif(
  asset: ImagePicker.ImagePickerAsset,
): Promise<ExifRecord | null> {
  const pickerExif =
    typeof asset.exif === "object" && asset.exif
      ? (asset.exif as ExifRecord)
      : null;
  const headerExif = await readHeaderExif(asset.uri);
  console.log("header", headerExif);
  console.log("picker", pickerExif);
  if (pickerExif && headerExif) {
    return {
      ...headerExif,
      ...pickerExif,
    };
  }

  return pickerExif ?? headerExif;
}

async function readHeaderExif(uri: string): Promise<ExifRecord | null> {
  try {
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
      length: EXIF_HEADER_LENGTH,
      position: 0,
    });
    const rawExif = piexif.load(`data:image/jpeg;base64,${base64}`) as {
      "0th"?: Record<number, unknown>;
      Exif?: Record<number, unknown>;
      GPS?: Record<number, unknown>;
    };
    const zeroTh = rawExif["0th"];
    const exif = rawExif.Exif;
    const gps = rawExif.GPS;
    const record: ExifRecord = {};

    assignExifValue(record, "DateTime", zeroTh?.[piexif.ImageIFD.DateTime]);
    assignExifValue(
      record,
      "DateTimeOriginal",
      exif?.[piexif.ExifIFD.DateTimeOriginal],
    );
    assignExifValue(
      record,
      "DateTimeDigitized",
      exif?.[piexif.ExifIFD.DateTimeDigitized],
    );
    assignExifValue(record, "GPSLatitude", gps?.[piexif.GPSIFD.GPSLatitude]);
    assignExifValue(
      record,
      "GPSLatitudeRef",
      gps?.[piexif.GPSIFD.GPSLatitudeRef],
    );
    assignExifValue(record, "GPSLongitude", gps?.[piexif.GPSIFD.GPSLongitude]);
    assignExifValue(
      record,
      "GPSLongitudeRef",
      gps?.[piexif.GPSIFD.GPSLongitudeRef],
    );

    return Object.keys(record).length > 0 ? record : null;
  } catch {
    return null;
  }
}

function assignExifValue(record: ExifRecord, key: string, value: unknown) {
  if (value == null) {
    return;
  }

  if (typeof value === "string" && value.trim().length === 0) {
    return;
  }

  record[key] = value;
}

function getTakenAtFromExif(exif: ExifRecord | null) {
  const exifDateTime =
    (typeof exif?.DateTimeOriginal === "string" && exif.DateTimeOriginal) ||
    (typeof exif?.DateTimeDigitized === "string" && exif.DateTimeDigitized) ||
    (typeof exif?.DateTime === "string" && exif.DateTime) ||
    null;

  if (!exifDateTime) {
    return null;
  }

  const normalized = exifDateTime.replace(
    /^([0-9]{4}):([0-9]{2}):([0-9]{2})/,
    "$1-$2-$3",
  );
  const parsed = new Date(normalized);

  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function getCoordinate(exif: ExifRecord | null) {
  const exifCoordinate = getCoordinateFromExif(exif);

  if (exifCoordinate && !isZeroCoordinatePair(exifCoordinate)) {
    return exifCoordinate;
  }

  return null;
}

function getCoordinateFromExif(exif: ExifRecord | null) {
  if (!exif) {
    return null;
  }

  const gpsPosition = parseExifPosition(
    exif.GPSPosition ?? exif.gpsPosition ?? exif.position,
  );

  if (gpsPosition) {
    return gpsPosition;
  }

  const latitude = pickExifCoordinateCandidate([
    { value: exif.GPSLatitude, ref: exif.GPSLatitudeRef },
    { value: exif.latitude, ref: exif.latitudeRef },
  ]);
  const longitude = pickExifCoordinateCandidate([
    { value: exif.GPSLongitude, ref: exif.GPSLongitudeRef },
    { value: exif.longitude, ref: exif.longitudeRef },
  ]);

  return latitude != null && longitude != null ? { latitude, longitude } : null;
}

function parseExifPosition(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const parts = value.split(",");

  if (parts.length < 2) {
    return null;
  }

  const latitude = parseExifCoordinate(parts[0], null);
  const longitude = parseExifCoordinate(parts.slice(1).join(",").trim(), null);

  return latitude != null && longitude != null ? { latitude, longitude } : null;
}

function pickExifCoordinateCandidate(
  candidates: Array<{ value: unknown; ref: unknown }>,
) {
  let zeroCandidate: number | null = null;

  for (const candidate of candidates) {
    const parsed = parseExifCoordinate(candidate.value, candidate.ref);

    if (parsed == null) {
      continue;
    }

    if (Math.abs(parsed) > 0.000001) {
      return parsed;
    }

    zeroCandidate = parsed;
  }

  return zeroCandidate;
}

function isZeroCoordinatePair(coordinate: {
  latitude: number;
  longitude: number;
}) {
  return (
    Math.abs(coordinate.latitude) <= 0.000001 &&
    Math.abs(coordinate.longitude) <= 0.000001
  );
}

function parseExifCoordinate(value: unknown, ref: unknown) {
  const decimal = normalizeCoordinateValue(value);

  if (decimal == null) {
    return null;
  }

  const normalizedRef =
    typeof ref === "string" ? ref.trim().toUpperCase() : null;

  if (normalizedRef?.startsWith("S") || normalizedRef?.startsWith("W")) {
    return -Math.abs(decimal);
  }

  if (normalizedRef?.startsWith("N") || normalizedRef?.startsWith("E")) {
    return Math.abs(decimal);
  }

  if (typeof value === "string") {
    const normalizedValue = value.trim().toUpperCase();

    if (/\b(S|SOUTH|W|WEST)\b/.test(normalizedValue)) {
      return -Math.abs(decimal);
    }

    if (/\b(N|NORTH|E|EAST)\b/.test(normalizedValue)) {
      return Math.abs(decimal);
    }
  }

  return decimal;
}

function normalizeCoordinateValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const directValue = Number(value);

    if (Number.isFinite(directValue)) {
      return directValue;
    }

    const parts = value
      .split(/[^0-9.\-]+/)
      .map((part) => Number(part))
      .filter((part) => Number.isFinite(part));

    return decimalFromCoordinateParts(parts);
  }

  if (Array.isArray(value)) {
    const parts = value
      .map(normalizeCoordinatePart)
      .filter((part) => Number.isFinite(part));

    return decimalFromCoordinateParts(parts);
  }

  return null;
}

function normalizeCoordinatePart(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value);

    return Number.isFinite(parsed) ? parsed : Number.NaN;
  }

  if (Array.isArray(value) && value.length >= 2) {
    const numerator = Number(value[0]);
    const denominator = Number(value[1]);

    if (
      Number.isFinite(numerator) &&
      Number.isFinite(denominator) &&
      denominator !== 0
    ) {
      return numerator / denominator;
    }
  }

  return Number.NaN;
}

function decimalFromCoordinateParts(parts: number[]) {
  if (parts.length === 0) {
    return null;
  }

  if (parts.length === 1) {
    return parts[0] ?? null;
  }

  const degrees = parts[0] ?? 0;
  const minutes = parts[1] ?? 0;
  const seconds = parts[2] ?? 0;
  const sign = degrees < 0 ? -1 : 1;

  return sign * (Math.abs(degrees) + minutes / 60 + seconds / 3600);
}
