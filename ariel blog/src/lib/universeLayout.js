/**
 * 内心宇宙：稳定的三维空间布局
 *
 * 设计原则：
 * 1. 不使用轨道、旋臂或中心引力结构。
 * 2. 相同文章 ID 在相同数据输入下始终得到相同坐标。
 * 3. 有共同主题的文章可形成局部星群，但不强制所有文章聚集。
 * 4. 自我星体拥有独立坐标，不参与文章星球的聚类计算。
 */

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function hashString(value = '') {
  let hash = 2166136261;
  const text = String(value ?? '');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function random01(seed) {
  let value = seed >>> 0;
  value += 0x6D2B79F5;
  let t = value;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function randomSigned(seed) {
  return random01(seed) * 2 - 1;
}

function normalizeTheme(entry) {
  const tag = String(entry?.tag ?? '').trim().toLowerCase();
  if (tag) return `tag:${tag}`;

  return '';
}

function gaussianLike(seedA, seedB, seedC) {
  return (
    randomSigned(seedA) +
    randomSigned(seedB) +
    randomSigned(seedC)
  ) * 0.58;
}

function makeClusterCenter(themeKey) {
  const seed = hashString(themeKey);
  const azimuth = random01(seed + 11) * Math.PI * 2;
  const vertical = randomSigned(seed + 23) * 0.72;
  const radial = 34 + random01(seed + 37) * 78;
  const horizontal = Math.sqrt(1 - vertical * vertical);

  return {
    x: Math.cos(azimuth) * horizontal * radial,
    y: vertical * radial * 0.72,
    z: Math.sin(azimuth) * horizontal * radial,
  };
}

function makeScatteredPosition(seed) {
  const azimuth = random01(seed + 101) * Math.PI * 2;
  const vertical = randomSigned(seed + 103);
  const radial = 24 + Math.cbrt(random01(seed + 107)) * 132;
  const horizontal = Math.sqrt(Math.max(0, 1 - vertical * vertical));

  return {
    x: Math.cos(azimuth) * horizontal * radial,
    y: vertical * radial * 0.72,
    z: Math.sin(azimuth) * horizontal * radial,
  };
}

/**
 * 为文章生成稳定的三维位置。
 */
export function generateMemoryPositions(entries = []) {
  const centers = new Map();
  const positions = new Map();

  entries.forEach((entry, index) => {
    const identity =
      entry?.id ??
      entry?.slug ??
      entry?.title ??
      `entry-${index}`;

    const key = String(identity);
    const seed = hashString(key);
    const themeKey = normalizeTheme(entry);

    let position;
    let groupKey = null;

    if (themeKey) {
      if (!centers.has(themeKey)) {
        centers.set(themeKey, makeClusterCenter(themeKey));
      }

      const center = centers.get(themeKey);
      const spread = 8 + random01(seed + 41) * 17;

      position = {
        x:
          center.x +
          gaussianLike(seed + 1, seed + 2, seed + 3) * spread,

        y:
          center.y +
          gaussianLike(seed + 5, seed + 6, seed + 7) *
          spread * 0.72,

        z:
          center.z +
          gaussianLike(seed + 9, seed + 10, seed + 12) *
          spread,
      };

      groupKey = themeKey;
    } else {
      position = makeScatteredPosition(seed);
    }

    position.x = clamp(position.x, -190, 190);
    position.y = clamp(position.y, -135, 135);
    position.z = clamp(position.z, -190, 190);

    positions.set(key, {
      ...position,
      groupKey,
    });
  });

  return positions;
}

/**
 * 自我星体的初始坐标。
 *
 * 它是独立实体，不参与文章星群生成，
 * 也不代表宇宙中心。
 *
 * 后续接入 Supabase 后，应优先使用数据库
 * 中保存的真实坐标。
 */
export function createInitialSelfStarPosition() {
  return {
    x: -46,
    y: 21,
    z: 58,
  };
}

/**
 * 计算两个三维坐标之间的距离。
 */
export function distance3D(a, b) {
  const dx = (a?.x ?? 0) - (b?.x ?? 0);
  const dy = (a?.y ?? 0) - (b?.y ?? 0);
  const dz = (a?.z ?? 0) - (b?.z ?? 0);

  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
