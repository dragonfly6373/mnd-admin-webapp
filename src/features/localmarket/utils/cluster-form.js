// Client-side checks that mirror the backend's (TASK-031): `ClusterCreateRequest` and `ClusterUpdateRequest`
// (mnd-store-api, E19-T02). The backend still decides; these only save a round trip.

const CODE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,49}$/;
const COORD = /^-?\d{1,3}(\.\d{1,7})?$/;
const WHOLE = /^\d{1,9}$/;

export const CLUSTER_STATUS = {
  ACTIVE: { tone: 'success', label: 'Active' },
  SUSPENDED: { tone: 'neutral', label: 'Suspended' },
};

const TEXT_FIELDS = [
  ['name', 'Name', 255],
  ['province', 'Province', 100],
  ['district', 'District', 100],
  ['ward', 'Ward', 100],
  ['addressLine', 'Address', 255],
  ['salesChannelId', 'Sales channel ID', 255],
  ['regionId', 'Region ID', 255],
];

export const EMPTY_CLUSTER = Object.freeze({
  code: '', name: '', province: '', district: '', ward: '', addressLine: '', latitude: '', longitude: '',
  coverageRadiusM: '', residentialUnits: '', salesChannelId: '', regionId: '',
});

/** The editable fields as form text. */
export function toClusterDraft(cluster) {
  return {
    code: cluster.code ?? '', name: cluster.name ?? '', province: cluster.province ?? '', district: cluster.district ?? '',
    ward: cluster.ward ?? '', addressLine: cluster.addressLine ?? '',
    latitude: cluster.latitude == null ? '' : String(cluster.latitude), longitude: cluster.longitude == null ? '' : String(cluster.longitude),
    coverageRadiusM: cluster.coverageRadiusM == null ? '' : String(cluster.coverageRadiusM),
    residentialUnits: cluster.residentialUnits == null ? '' : String(cluster.residentialUnits),
    salesChannelId: cluster.salesChannelId ?? '', regionId: cluster.regionId ?? '',
  };
}

/** Problems in a draft, by field. `saved` is the stored cluster when editing (residential units cannot be cleared once set). */
export function validateCluster(draft, { saved = null } = {}) {
  const errors = {};
  if (!CODE.test(draft.code.trim())) errors.code = 'Use 1 to 50 letters, digits, "_" or "-", starting with a letter or digit.';
  for (const [key, label, max] of TEXT_FIELDS) {
    const value = draft[key].trim();
    if (!value) errors[key] = `Enter the ${label.toLowerCase()}.`;
    else if (value.length > max) errors[key] = `Use at most ${max} characters.`;
  }
  const lat = draft.latitude.trim();
  if (!COORD.test(lat) || Math.abs(Number(lat)) > 90) errors.latitude = 'Enter a latitude from -90 to 90 with at most 7 decimals.';
  const lng = draft.longitude.trim();
  if (!COORD.test(lng) || Math.abs(Number(lng)) > 180) errors.longitude = 'Enter a longitude from -180 to 180 with at most 7 decimals.';
  const radius = draft.coverageRadiusM.trim();
  if (radius && (!WHOLE.test(radius) || Number(radius) < 1)) errors.coverageRadiusM = 'Enter a whole number of metres above 0, or leave it empty for 2000.';
  const units = draft.residentialUnits.trim();
  if (units && !WHOLE.test(units)) errors.residentialUnits = 'Enter a whole number, 0 or more.';
  if (!units && saved?.residentialUnits != null) errors.residentialUnits = 'Once set, the number of homes cannot be cleared. Enter a number.';
  return errors;
}

const normalized = (draft) => Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, v.trim()]));
const num = (v) => (v === '' ? undefined : Number(v));

/** The POST body. The code is sent as typed; the backend stores it upper case. Empty optional numbers are left out. */
export function toCreateBody(draft) {
  const d = normalized(draft);
  const body = { ...d, latitude: Number(d.latitude), longitude: Number(d.longitude) };
  body.coverageRadiusM = num(d.coverageRadiusM);
  body.residentialUnits = num(d.residentialUnits);
  for (const key of ['coverageRadiusM', 'residentialUnits']) if (body[key] === undefined) delete body[key];
  return body;
}

/** The PATCH body: only fields that differ from the saved cluster. Null when nothing changed. */
export function diffCluster(cluster, draft) {
  const saved = toClusterDraft(cluster);
  const d = normalized(draft);
  const body = {};
  for (const key of Object.keys(saved)) {
    if (key === 'code' && d.code.toUpperCase() === saved.code.toUpperCase()) continue;
    if (d[key] === saved[key]) continue;
    if (key === 'coverageRadiusM' && d[key] === '') continue; // cannot be cleared: the backend keeps it
    if (['latitude', 'longitude'].includes(key) && Number(d[key]) === Number(saved[key])) continue;
    body[key] = ['latitude', 'longitude', 'coverageRadiusM', 'residentialUnits'].includes(key) ? Number(d[key]) : d[key];
  }
  return Object.keys(body).length ? body : null;
}
