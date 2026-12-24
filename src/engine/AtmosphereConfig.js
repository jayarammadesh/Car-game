export const EXTRAS_STORAGE_KEY = 'drift_legends_extras_v1';

export const TRACK_THEMES = Object.freeze([
  {
    id: 'sunset',
    name: 'GOLDEN HOUR',
    skyStops: [
      [0.0, '#182442'],
      [0.28, '#3b4a70'],
      [0.45, '#7c5c78'],
      [0.56, '#c96f55'],
      [0.64, '#f2a25c'],
      [0.72, '#ffd088'],
      [0.84, '#d98a52'],
      [1.0, '#3a2b25']
    ],
    fogColor: '#c97a4b',
    fogDensity: 0.0046,
    bgColor: '#c8764a',
    groundColor: '#342b23',
    sunColor: '#ffe6ad',
    sunOpacity: 0.95,
    hemiSky: '#9ac4f0',
    hemiGround: '#4a3525',
    hemiIntensity: 1.15,
    dirColor: '#ffbe78',
    dirIntensity: 2.6,
    fillColor: '#ffe4c4',
    fillIntensity: 0.65,
    roadRoughness: 0.76,
    roadMetalness: 0.08,
    lampColor: '#ffdfa0',
    gantryAccent: '#f59e0b',
    headlightOpacity: 0.085,
    bloomBase: 0.32,
    hasRain: false
  },
  {
    id: 'midnight',
    name: 'MIDNIGHT NEON',
    skyStops: [
      [0.0, '#04060d'],
      [0.32, '#091024'],
      [0.52, '#131b3a'],
      [0.65, '#1f234d'],
      [0.74, '#37245e'],
      [0.86, '#14172b'],
      [1.0, '#08090f']
    ],
    fogColor: '#0e152b',
    fogDensity: 0.0054,
    bgColor: '#090e1f',
    groundColor: '#0c101b',
    sunColor: '#c7dcff',
    sunOpacity: 0.45,
    hemiSky: '#4a68b8',
    hemiGround: '#1a162e',
    hemiIntensity: 0.85,
    dirColor: '#8ab4ff',
    dirIntensity: 1.45,
    fillColor: '#e879f9',
    fillIntensity: 0.55,
    roadRoughness: 0.46,
    roadMetalness: 0.24,
    lampColor: '#67e8f9',
    gantryAccent: '#00f0ff',
    headlightOpacity: 0.22,
    bloomBase: 0.46,
    hasRain: false
  },
  {
    id: 'rain',
    name: 'CYBER RAIN',
    skyStops: [
      [0.0, '#091118'],
      [0.34, '#13222e'],
      [0.55, '#1c3342'],
      [0.68, '#284556'],
      [0.82, '#162530'],
      [1.0, '#0b1218']
    ],
    fogColor: '#172734',
    fogDensity: 0.0068,
    bgColor: '#13212c',
    groundColor: '#111920',
    sunColor: '#9ec5d6',
    sunOpacity: 0.28,
    hemiSky: '#6b93ab',
    hemiGround: '#18242e',
    hemiIntensity: 0.95,
    dirColor: '#a6d2e8',
    dirIntensity: 1.55,
    fillColor: '#38bdf8',
    fillIntensity: 0.65,
    roadRoughness: 0.16,
    roadMetalness: 0.48,
    lampColor: '#fde68a',
    gantryAccent: '#38bdf8',
    headlightOpacity: 0.2,
    bloomBase: 0.44,
    hasRain: true
  }
]);

export const UNDERGLOW_PRESETS = Object.freeze([
  { id: 'none', name: 'Off', hex: '#000000' },
  { id: 'cyan', name: 'Hyper Cyan', hex: '#00f0ff' },
  { id: 'magenta', name: 'Touge Magenta', hex: '#ff00aa' },
  { id: 'amber', name: 'Sunset Amber', hex: '#f59e0b' },
  { id: 'emerald', name: 'Holo Emerald', hex: '#00ff88' },
  { id: 'crimson', name: 'Redline Crimson', hex: '#ff1e3a' }
]);

export const DEFAULT_EXTRAS = Object.freeze({
  trackTheme: 'sunset',
  underglow: 'cyan'
});

const THEME_MAP = new Map(TRACK_THEMES.map((t) => [t.id, t]));
const UNDERGLOW_MAP = new Map(UNDERGLOW_PRESETS.map((u) => [u.id, u]));

export function getTrackTheme(id) {
  return THEME_MAP.get(id) ?? THEME_MAP.get(DEFAULT_EXTRAS.trackTheme);
}

export function getUnderglowPreset(id) {
  return UNDERGLOW_MAP.get(id) ?? UNDERGLOW_MAP.get(DEFAULT_EXTRAS.underglow);
}

export function sanitizeExtras(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const trackTheme = THEME_MAP.has(src.trackTheme) ? src.trackTheme : DEFAULT_EXTRAS.trackTheme;
  const underglow = UNDERGLOW_MAP.has(src.underglow) ? src.underglow : DEFAULT_EXTRAS.underglow;
  return { trackTheme, underglow };
}

function resolveStorage(explicitStorage) {
  if (explicitStorage !== undefined) return explicitStorage;
  try {
    return typeof globalThis !== 'undefined' && globalThis.localStorage ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

export function loadExtras(storage) {
  const target = resolveStorage(storage);
  if (!target) return { ...DEFAULT_EXTRAS };
  try {
    const raw = target.getItem(EXTRAS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_EXTRAS };
    return sanitizeExtras(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_EXTRAS };
  }
}

export function saveExtras(config, storage) {
  const sanitized = sanitizeExtras(config);
  const target = resolveStorage(storage);
  if (target) {
    try {
      target.setItem(EXTRAS_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore quota / privacy mode errors
    }
  }
  return sanitized;
}
