import * as Location from 'expo-location';

import type {
  ImportedTripDayDraft,
  ImportedTripMediaDraft,
  ImportedTripNodeDraft,
  LocatedImportedTripMediaDraft,
  MutableNodeCluster,
  ResolvedLocationLabel,
} from './import-types';
import {
  compareImportedMediaByTime,
  formatCoordinateLabel,
  getDayKey,
  haversineKm,
  pickEarlierIso,
  pickLaterIso,
  toTimeMs,
} from './import-utils';

const NODE_DISTANCE_THRESHOLD_KM = 0.5;
const NODE_TIME_GAP_MS = 2 * 60 * 60 * 1000;
const MISSING_GPS_ATTACH_WINDOW_MS = 3 * 60 * 60 * 1000;

export function buildInitialNodeClusters(
  locatedAssets: LocatedImportedTripMediaDraft[],
) {
  const clusters: MutableNodeCluster[] = [];

  for (const asset of locatedAssets) {
    const cluster = clusters.at(-1);

    if (!cluster || shouldStartNewNodeCluster(cluster, asset)) {
      clusters.push(createNodeCluster(asset, clusters.length));
      continue;
    }

    addMediaToCluster(cluster, asset);
  }

  return clusters;
}

export function attachMissingGpsMedia(
  clusters: MutableNodeCluster[],
  asset: ImportedTripMediaDraft,
) {
  const assetTakenAtMs = toTimeMs(asset.takenAt);
  const assetDayKey = getDayKey(asset.takenAt);

  if (assetTakenAtMs == null || !assetDayKey) {
    return false;
  }

  let bestCluster: MutableNodeCluster | null = null;
  let bestGap = Number.POSITIVE_INFINITY;

  for (const cluster of clusters) {
    if (cluster.dayKey !== assetDayKey) {
      continue;
    }

    const gap = getClusterTimeGapMs(cluster, assetTakenAtMs);

    if (gap <= MISSING_GPS_ATTACH_WINDOW_MS && gap < bestGap) {
      bestCluster = cluster;
      bestGap = gap;
    }
  }

  if (!bestCluster) {
    return false;
  }

  addMediaToCluster(bestCluster, { ...asset, placementStatus: 'placed' });

  return true;
}

export async function finalizeDayDrafts(clusters: MutableNodeCluster[]) {
  const dayDrafts: ImportedTripDayDraft[] = [];
  let activeDayKey: string | null | undefined;
  let activeDay: ImportedTripDayDraft | null = null;

  for (const cluster of clusters) {
    if (!activeDay || activeDayKey !== cluster.dayKey) {
      activeDay = createDayDraft(cluster.dayKey, dayDrafts.length);
      activeDayKey = cluster.dayKey;
      dayDrafts.push(activeDay);
    }

    const nodeDraft = await createNodeDraft(cluster, activeDay.sortOrder);

    activeDay.nodes.push(nodeDraft);

    if (!activeDay.dominantLocation) {
      activeDay.dominantLocation = nodeDraft.locationName;
    }
  }

  return dayDrafts;
}

function createDayDraft(dayKey: string | null, sortOrder: number): ImportedTripDayDraft {
  return {
    dayDate: dayKey,
    dominantLocation: '',
    label: `Day ${sortOrder + 1}`,
    nodes: [],
    sortOrder,
  };
}

async function createNodeDraft(
  cluster: MutableNodeCluster,
  daySortOrder: number,
): Promise<ImportedTripNodeDraft> {
  const latitude = cluster.latitudeSum / cluster.gpsCount;
  const longitude = cluster.longitudeSum / cluster.gpsCount;
  const labels = await resolveLocationLabel(latitude, longitude, cluster.sortOrder);

  return {
    countryName: labels.countryName,
    daySortOrder,
    endsAt: cluster.endsAt,
    latitude,
    locationName: labels.locationName,
    longitude,
    media: [...cluster.media].sort(compareImportedMediaByTime),
    sortOrder: cluster.sortOrder,
    startsAt: cluster.startsAt,
    title: labels.title,
  };
}

function createNodeCluster(
  asset: LocatedImportedTripMediaDraft,
  sortOrder: number,
): MutableNodeCluster {
  return {
    dayKey: getDayKey(asset.takenAt),
    gpsCount: 1,
    latitudeSum: asset.latitude,
    lastGpsTakenAtMs: toTimeMs(asset.takenAt),
    longitudeSum: asset.longitude,
    media: [asset],
    sortOrder,
    startsAt: asset.takenAt,
    endsAt: asset.takenAt,
  };
}

function addMediaToCluster(
  cluster: MutableNodeCluster,
  asset: ImportedTripMediaDraft,
) {
  cluster.media.push(asset);

  if (asset.latitude != null && asset.longitude != null) {
    cluster.latitudeSum += asset.latitude;
    cluster.longitudeSum += asset.longitude;
    cluster.gpsCount += 1;

    const assetTakenAtMs = toTimeMs(asset.takenAt);

    if (assetTakenAtMs != null) {
      cluster.lastGpsTakenAtMs = assetTakenAtMs;
    }
  }

  cluster.startsAt = pickEarlierIso(cluster.startsAt, asset.takenAt);
  cluster.endsAt = pickLaterIso(cluster.endsAt, asset.takenAt);
}

function shouldStartNewNodeCluster(
  cluster: MutableNodeCluster,
  asset: LocatedImportedTripMediaDraft,
) {
  const assetDayKey = getDayKey(asset.takenAt);

  if (cluster.dayKey !== assetDayKey) {
    return true;
  }

  const center: [number, number] = [
    cluster.longitudeSum / cluster.gpsCount,
    cluster.latitudeSum / cluster.gpsCount,
  ];
  const distanceKm = haversineKm(center, [asset.longitude, asset.latitude]);

  if (distanceKm > NODE_DISTANCE_THRESHOLD_KM) {
    return true;
  }

  const previousTakenAtMs = cluster.lastGpsTakenAtMs;
  const nextTakenAtMs = toTimeMs(asset.takenAt);

  return previousTakenAtMs != null && nextTakenAtMs != null
    ? nextTakenAtMs - previousTakenAtMs > NODE_TIME_GAP_MS
    : false;
}

function getClusterTimeGapMs(
  cluster: MutableNodeCluster,
  assetTakenAtMs: number,
) {
  const startMs = toTimeMs(cluster.startsAt);
  const endMs = toTimeMs(cluster.endsAt);

  if (startMs == null && endMs == null) {
    return Number.POSITIVE_INFINITY;
  }

  if (startMs != null && assetTakenAtMs < startMs) {
    return startMs - assetTakenAtMs;
  }

  if (endMs != null && assetTakenAtMs > endMs) {
    return assetTakenAtMs - endMs;
  }

  return 0;
}

async function resolveLocationLabel(
  latitude: number,
  longitude: number,
  sortOrder: number,
): Promise<ResolvedLocationLabel> {
  try {
    const placemarks = await Location.reverseGeocodeAsync({
      latitude,
      longitude,
    });
    const placemark = placemarks[0];
    const locality =
      placemark?.city?.trim() ||
      placemark?.district?.trim() ||
      placemark?.subregion?.trim() ||
      placemark?.region?.trim() ||
      '';
    const countryName = placemark?.country?.trim() || '';
    const locationName = [locality, countryName].filter(Boolean).join(', ');
    const title = locality || countryName || `Stop ${sortOrder + 1}`;

    return {
      countryName,
      locationName: locationName || formatCoordinateLabel(latitude, longitude),
      title,
    };
  } catch {
    const fallback = formatCoordinateLabel(latitude, longitude);

    return {
      countryName: '',
      locationName: fallback,
      title: `Stop ${sortOrder + 1}`,
    };
  }
}
