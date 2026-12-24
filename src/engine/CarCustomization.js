export const GARAGE_STORAGE_KEY = 'drift_car_garage_v1';

export const PAINT_PRESETS = Object.freeze([
  { id: 'bayside_blue', name: 'Bayside Blue', hex: '#1a53c8' },
  { id: 'midnight_purple', name: 'Midnight Purple', hex: '#4a1c74' },
  { id: 'championship_white', name: 'Championship White', hex: '#f2f0e6' },
  { id: 'sunset_orange', name: 'Sunset Orange', hex: '#ea580c' },
  { id: 'crimson_red', name: 'Crimson Red', hex: '#c81d32' },
  { id: 'gunmetal_gray', name: 'Gunmetal Gray', hex: '#4b5563' },
  { id: 'matte_olive', name: 'Matte Olive', hex: '#4a5332' },
  { id: 'jet_black', name: 'Jet Black', hex: '#14161a' }
]);

export const FINISH_PRESETS = Object.freeze([
  {
    id: 'gloss',
    name: 'Gloss',
    desc: 'Deep wet clearcoat',
    metalness: 0.12,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06
  },
  {
    id: 'metallic',
    name: 'Metallic',
    desc: 'Flake showroom coat',
    metalness: 0.65,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08
  },
  {
    id: 'satin_matte',
    name: 'Satin Matte',
    desc: 'Stealth anodized sheen',
    metalness: 0.35,
    roughness: 0.58,
    clearcoat: 0.0,
    clearcoatRoughness: 0.5
  },
  {
    id: 'chrome',
    name: 'Chrome Mirror',
    desc: 'Liquid mirror wrap',
    metalness: 1.0,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02
  }
]);

export const RIM_STYLE_PRESETS = Object.freeze([
  { id: '6-spoke', name: '6-Spoke Tuner' },
  { id: 'multi-spoke', name: 'Multi-Spoke Mesh' },
  { id: '5-spoke', name: '5-Spoke Deep Dish' },
  { id: 'turbofan', name: 'Aero Turbofan' }
]);

export const RIM_COLOR_PRESETS = Object.freeze([
  { id: 'alloy_silver', name: 'Alloy Silver', hex: '#d8dee9', metalness: 0.92, roughness: 0.16 },
  { id: 'satin_bronze', name: 'Satin Bronze', hex: '#a67c52', metalness: 0.78, roughness: 0.34 },
  { id: 'gloss_black', name: 'Gloss Black', hex: '#181a1f', metalness: 0.55, roughness: 0.14 },
  { id: 'motorsport_gold', name: 'Motorsport Gold', hex: '#d4a024', metalness: 0.88, roughness: 0.2 }
]);

export const SPOILER_PRESETS = Object.freeze([
  { id: 'none', name: 'None / Clean' },
  { id: 'ducktail', name: 'Ducktail Lip' },
  { id: 'street', name: 'Street Wing' },
  { id: 'gt_swan', name: 'GT Carbon Swan-Neck' }
]);

export const DEFAULT_CUSTOMIZATION = Object.freeze({
  paintColor: '#c81d32',
  finish: 'metallic',
  rimStyle: '6-spoke',
  rimColor: 'alloy_silver',
  spoiler: 'gt_swan'
});

const FINISH_MAP = new Map(FINISH_PRESETS.map((p) => [p.id, p]));
const RIM_STYLE_SET = new Set(RIM_STYLE_PRESETS.map((p) => p.id));
const RIM_COLOR_MAP = new Map(RIM_COLOR_PRESETS.map((p) => [p.id, p]));
const SPOILER_SET = new Set(SPOILER_PRESETS.map((p) => p.id));

/**
 * Normalizes a 3- or 6-digit hex color string to lowercase `#rrggbb`.
 * Returns `null` for invalid inputs.
 */
export function normalizeHexColor(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return null;
}

/**
 * Validates and sanitizes an untrusted customization payload, stripping unknown
 * keys and falling back any invalid or missing field to `DEFAULT_CUSTOMIZATION`.
 */
export function sanitizeCustomization(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};

  const paintColor = normalizeHexColor(source.paintColor) ?? DEFAULT_CUSTOMIZATION.paintColor;
  const finish = FINISH_MAP.has(source.finish) ? source.finish : DEFAULT_CUSTOMIZATION.finish;
  const rimStyle = RIM_STYLE_SET.has(source.rimStyle) ? source.rimStyle : DEFAULT_CUSTOMIZATION.rimStyle;
  const rimColor = RIM_COLOR_MAP.has(source.rimColor) ? source.rimColor : DEFAULT_CUSTOMIZATION.rimColor;
  const spoiler = SPOILER_SET.has(source.spoiler) ? source.spoiler : DEFAULT_CUSTOMIZATION.spoiler;

  return { paintColor, finish, rimStyle, rimColor, spoiler };
}

export function getFinishParams(finishId) {
  return FINISH_MAP.get(finishId) ?? FINISH_MAP.get(DEFAULT_CUSTOMIZATION.finish);
}

export function getRimColorParams(rimColorId) {
  return RIM_COLOR_MAP.get(rimColorId) ?? RIM_COLOR_MAP.get(DEFAULT_CUSTOMIZATION.rimColor);
}

export function serializeCustomization(config) {
  return JSON.stringify(sanitizeCustomization(config));
}

export function deserializeCustomization(json) {
  if (typeof json !== 'string' || !json.trim()) {
    return { ...DEFAULT_CUSTOMIZATION };
  }
  try {
    return sanitizeCustomization(JSON.parse(json));
  } catch {
    return { ...DEFAULT_CUSTOMIZATION };
  }
}

function resolveStorage(explicitStorage) {
  if (explicitStorage !== undefined) return explicitStorage;
  try {
    return typeof globalThis !== 'undefined' && globalThis.localStorage ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

export function loadCustomization(storage) {
  const target = resolveStorage(storage);
  if (!target) return { ...DEFAULT_CUSTOMIZATION };
  try {
    const raw = target.getItem(GARAGE_STORAGE_KEY);
    return deserializeCustomization(raw);
  } catch {
    return { ...DEFAULT_CUSTOMIZATION };
  }
}

export function saveCustomization(config, storage) {
  const sanitized = sanitizeCustomization(config);
  const target = resolveStorage(storage);
  if (target) {
    try {
      target.setItem(GARAGE_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore quota / privacy mode errors
    }
  }
  return sanitized;
}

export function resetCustomization(storage) {
  return saveCustomization(DEFAULT_CUSTOMIZATION, storage);
}

export function randomizeCustomization(rng = Math.random) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length) % arr.length];
  return sanitizeCustomization({
    paintColor: pick(PAINT_PRESETS).hex,
    finish: pick(FINISH_PRESETS).id,
    rimStyle: pick(RIM_STYLE_PRESETS).id,
    rimColor: pick(RIM_COLOR_PRESETS).id,
    spoiler: pick(SPOILER_PRESETS).id
  });
}
