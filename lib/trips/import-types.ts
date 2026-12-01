export type ImportedTripMediaDraft = {
  hasGps: boolean;
  latitude: number | null;
  longitude: number | null;
  placementStatus: 'placed' | 'missing_location';
  remoteUrl: string;
  selectionIndex: number;
  sourceAssetId: string | null;
  takenAt: string | null;
  type: 'photo' | 'video';
};

export type ImportedTripNodeDraft = {
  countryName: string;
  daySortOrder: number;
  endsAt: string | null;
  latitude: number;
  locationName: string;
  longitude: number;
  media: ImportedTripMediaDraft[];
  sortOrder: number;
  startsAt: string | null;
  title: string;
};

export type ImportedTripDayDraft = {
  dayDate: string | null;
  dominantLocation: string;
  label: string;
  nodes: ImportedTripNodeDraft[];
  sortOrder: number;
};

export type ImportedTripDraft = {
  days: ImportedTripDayDraft[];
  endsOn: string | null;
  locatedAssetCount: number;
  missingGpsMedia: ImportedTripMediaDraft[];
  missingLocationCount: number;
  startsOn: string | null;
  subtitle: string;
  title: string;
  totalAssetCount: number;
};

export type LocatedImportedTripMediaDraft = ImportedTripMediaDraft & {
  latitude: number;
  longitude: number;
};

export type MutableNodeCluster = {
  dayKey: string | null;
  gpsCount: number;
  latitudeSum: number;
  lastGpsTakenAtMs: number | null;
  longitudeSum: number;
  media: ImportedTripMediaDraft[];
  sortOrder: number;
  startsAt: string | null;
  endsAt: string | null;
};

export type ResolvedLocationLabel = {
  countryName: string;
  locationName: string;
  title: string;
};
