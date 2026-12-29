import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, BookOpen, Orbit, X, ZoomIn, ZoomOut } from 'lucide-react';
import { entryKey, fetchPublicEntries } from '../lib/data';

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const hash = (s = '') => {
  let h = 2166136261;
  const str = String(s ?? '');
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
const rand = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const PALETTES = [
  { key: 'bright', label: '明亮', color: '#d9a35c', light: '#f7e5c4', deep: '#2b190f', cloud: [244, 232, 210], rim: 'rgba(247, 210, 148, 0.34)', tint: 'rgba(217,163,92,.10)', words: ['开心', '快乐', '高兴', '幸福', '惊喜', '兴奋', '喜欢', '爱', 'bright', 'joy', 'happy'] },
  { key: 'calm', label: '平静', color: '#5b8fa3', light: '#c4dce3', deep: '#0c1c26', cloud: [215, 234, 240], rim: 'rgba(148, 202, 216, 0.30)', tint: 'rgba(91,143,163,.09)', words: ['平静', '安静', '散步', '温柔', '治愈', '生活', '日常', '自然', 'calm', 'quiet'] },
  { key: 'low', label: '低潮', color: '#4c689c', light: '#b4c6e3', deep: '#0a1224', cloud: [176, 196, 228], rim: 'rgba(124, 156, 216, 0.32)', tint: 'rgba(76,104,156,.11)', words: ['难过', '失落', '孤独', '忧郁', '遗憾', '疲惫', '焦虑', '伤心', 'sad', 'blue'] },
  { key: 'edge', label: '有棱角', color: '#9c5f68', light: '#dfb5ba', deep: '#220f14', cloud: [228, 196, 198], rim: 'rgba(208, 134, 146, 0.30)', tint: 'rgba(156,95,104,.10)', words: ['生气', '愤怒', '吐槽', '烦', '崩溃', '不满', '反思', '争论', 'angry'] },
];

const OBJECTS = [
  { words: ['花', '花朵', '玫瑰', '樱花', '植物'], icon: '🌸', name: '花朵' },
  { words: ['树', '森林', '树林', '草地', '草原'], icon: '🌳', name: '树木与草地' },
  { words: ['云', '天空', '天气'], icon: '☁️', name: '云朵与天空' },
  { words: ['海', '海边', '海洋', '湖', '河'], icon: '🌊', name: '水域' },
  { words: ['猫', '狗', '小狗', '小猫', '宠物'], icon: '🐈', name: '动物' },
  { words: ['蛋糕', '甜点', '面包', '咖啡', '奶茶', '吃', '美食', '火锅', '饭'], icon: '🍰', name: '食物与日常' },
  { words: ['朋友', '同学', '家人', '妈妈', '爸爸', '人', '我们'], icon: '🧑‍🤝‍🧑', name: '重要的人' },
  { words: ['山', '爬山', '旅行', '远方'], icon: '⛰️', name: '山峦' },
  { words: ['雨', '下雨', '雨天', '雪', '冬天'], icon: '🌧️', name: '天气' },
  { words: ['书', '阅读', '写作', '文字'], icon: '📖', name: '书与文字' },
  { words: ['音乐', '歌', '演唱会'], icon: '🎵', name: '音乐' },
  { words: ['太阳', '阳光', '日出', '日落'], icon: '☀️', name: '阳光' },
];

function getText(e) {
  return `${e?.title || ''} ${e?.tag || ''} ${e?.excerpt || ''} ${e?.body || ''}`;
}

function moodOf(e) {
  const t = getText(e).toLowerCase();
  const list = Array.isArray(PALETTES) ? PALETTES : [];
  if (!list.length) {
    return { key: 'calm', label: '平静', color: '#5b8fa3', light: '#c4dce3', deep: '#0c1c26', cloud: [215, 234, 240], rim: 'rgba(148, 202, 216, 0.30)', tint: 'rgba(91,143,163,.09)', words: [] };
  }
  const scores = list.map((p) => {
    const words = Array.isArray(p?.words) ? p.words : [];
    const score = words.reduce((acc, w) => acc + (t.includes(String(w).toLowerCase()) ? 1 : 0), 0);
    return { palette: p, score };
  });
  scores.sort((a, b) => b.score - a.score);
  return scores[0]?.score > 0 ? scores[0].palette : (list[1] || list[0]);
}

function objectsOf(e) {
  const t = getText(e).toLowerCase();
  const found = OBJECTS.filter((o) => Array.isArray(o?.words) && o.words.some((w) => t.includes(String(w).toLowerCase())));
  return found.length ? found.slice(0, 7) : [{ icon: '✦', name: '未命名的风景' }];
}

function dateOf(e) {
  if (e?.date_label) return e.date_label;
  if (e?.created_at) return new Date(e.created_at).toLocaleDateString('zh-CN');
  return '一段记忆';
}

function hexToRgb(hex) {
  const clean = String(hex || '#5b8fa3').replace('#', '');
  const num = Number.parseInt(clean, 16);
  if (Number.isNaN(num)) return [91, 143, 163];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgb(a, b, t) {
  const k = clamp(t, 0, 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

function seedPlanet(e, i) {
  const h = hash(e?.id ?? e?.slug ?? e?.title ?? i);
  const angle = rand(h + 7) * Math.PI * 2;
  const radius = 65 + Math.sqrt(rand(h + 13)) * 310;
  const clusterPull = 0.75 + rand(h + 19) * 0.5;
  const kindRoll = rand(h + 43);
  const kind = kindRoll > 0.84 ? 'ringed' : kindRoll > 0.44 ? 'gas' : 'rocky';
  return {
    ...(e && typeof e === 'object' ? e : {}),
    mood: moodOf(e),
    objects: objectsOf(e),
    kind,
    x: Math.cos(angle) * radius * clusterPull,
    y: Math.sin(angle) * radius * 0.72 * clusterPull,
    r: 24 + rand(h + 23) * 20,
    spin: rand(h + 29) * Math.PI * 2,
    speed: 0.08 + rand(h + 31) * 0.11,
    tilt: (rand(h + 37) - 0.5) * 0.62,
    phase: rand(h + 41) * Math.PI * 2,
    seed: h,
  };
}

function buildPlanetTexture(planet) {
  if (typeof document === 'undefined') return null;
  const size = 96;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  if (!ctx || typeof ctx.createImageData !== 'function') return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const deepRgb = hexToRgb(planet.mood.deep);
  const midRgb = hexToRgb(planet.mood.color);
  const lightRgb = hexToRgb(planet.mood.light);
  const cloudRgb = planet.mood.cloud || [220, 230, 240];

  const s1 = (planet.seed % 997) * 0.13;
  const s2 = ((planet.seed >> 5) % 991) * 0.17;
  const stormLon = rand(planet.seed + 71) * Math.PI * 2;
  const stormLat = (rand(planet.seed + 73) - 0.5) * 0.9;

  const craters = Array.from({ length: 12 }, (_, k) => ({
    lon: rand(planet.seed + k * 19 + 5) * Math.PI * 2,
    lat: (rand(planet.seed + k * 23 + 9) - 0.5) * 1.35,
    rad: 0.14 + rand(planet.seed + k * 29 + 11) * 0.24,
  }));

  for (let py = 0; py < size; py += 1) {
    const v = py / (size - 1);
    const lat = (v - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    const polarCap = Math.pow(Math.abs(v - 0.5) * 2, 3.2);

    for (let px = 0; px < size; px += 1) {
      const lon = (px / size) * Math.PI * 2;
      const sx = cosLat * Math.cos(lon);
      const sy = Math.sin(lat);
      const sz = cosLat * Math.sin(lon);

      let rgb;
      if (planet.kind === 'gas') {
        const turb =
          Math.sin(sx * 4.2 + s1) * 0.28 +
          Math.cos(sy * 9.5 - sx * 2.4 + s2) * 0.22 +
          Math.sin((sx + sz) * 6.5 + s1 * 1.7) * 0.12;
        const band = 0.5 + 0.5 * Math.sin(sy * 13.5 + turb * 3.4 + s2);
        const fine = 0.5 + 0.5 * Math.cos(sy * 29.0 - turb * 5.0);
        const dLon = Math.atan2(Math.sin(lon - stormLon), Math.cos(lon - stormLon));
        const dLat = lat - stormLat;
        const dist = Math.hypot(dLon * cosLat, dLat);
        const vortex = Math.exp(-dist * dist * 16) * (0.5 + 0.5 * Math.sin(dist * 24 - s1 * 6));

        rgb = mixRgb(deepRgb, midRgb, band * 0.75 + fine * 0.25);
        rgb = mixRgb(rgb, lightRgb, band * 0.42 + vortex * 0.45);
        rgb = mixRgb(rgb, cloudRgb, polarCap * 0.45 + (fine > 0.78 ? 0.18 : 0));
      } else {
        const continent =
          Math.sin(sx * 2.8 + s1) * Math.cos(sy * 2.6 - s2) * 0.45 +
          Math.sin(sz * 3.6 + s2 * 1.4) * 0.32 +
          Math.cos((sx - sz) * 5.8 + s1) * 0.16;
        const hVal = clamp(0.5 + continent, 0, 1);

        let craterShade = 0;
        for (let k = 0; k < craters.length; k += 1) {
          const c = craters[k];
          const dLon = Math.atan2(Math.sin(lon - c.lon), Math.cos(lon - c.lon));
          const dLat = lat - c.lat;
          const dist = Math.hypot(dLon * cosLat, dLat) / c.rad;
          if (dist < 1.15) {
            craterShade += dist < 0.72 ? -(0.72 - dist) * 0.42 : (1 - Math.abs(dist - 0.92) * 4) * 0.22;
          }
        }

        const isLand = hVal > 0.52;
        rgb = isLand
          ? mixRgb(midRgb, lightRgb, (hVal - 0.52) * 2.2 + craterShade)
          : mixRgb(deepRgb, midRgb, hVal * 1.35 + craterShade * 0.5);
        rgb = mixRgb(rgb, cloudRgb, polarCap * 0.62);
      }

      const idx = (py * size + px) * 4;
      data[idx] = clamp(rgb[0], 0, 255);
      data[idx + 1] = clamp(rgb[1], 0, 255);
      data[idx + 2] = clamp(rgb[2], 0, 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return off;
}

function buildNebulaDeposit(planets) {
  if (!planets.length || typeof document === 'undefined') return null;
  const size = 1600;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.globalCompositeOperation = 'lighter';

  planets.forEach((p, idx) => {
    const rad = 26 + p.r * 1.25;
    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, rad);
    g.addColorStop(0, p.mood.tint);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
    ctx.fill();

    if (idx % 3 === 0) {
      const dust = ctx.createRadialGradient(p.x + 18, p.y - 10, 2, p.x + 18, p.y - 10, rad * 1.35);
      dust.addColorStop(0, 'rgba(92, 126, 178, 0.04)');
      dust.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = dust;
      ctx.beginPath();
      ctx.arc(p.x + 18, p.y - 10, rad * 1.35, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  ctx.restore();
  return off;
}

const CSS = `
.universe{position:relative;z-index:1;height:100svh;min-height:620px;overflow:hidden;background:radial-gradient(ellipse at 52% 45%,#101a2b 0%,#060b14 58%,#020409 100%);color:#e8eef7;font-family:var(--sans,Arial,sans-serif)}
.universe canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:default}.universe canvas:active{cursor:grabbing}
.u-head{position:absolute;z-index:2;top:0;left:0;right:0;padding:24px clamp(20px,4vw,54px);display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;pointer-events:none}.u-head>*{pointer-events:auto}.u-kicker{font:10px monospace;letter-spacing:.2em;color:#8ba0b8}.u-title{font:400 clamp(26px,3vw,38px)/1.2 Georgia,serif;margin:8px 0 5px;color:#f2f5f9}.u-sub{font-size:12px;color:#8d9fb3;margin:0}
.u-switch{display:inline-flex;border:1px solid #263547;background:#080e18d9;border-radius:999px;padding:3px}
.u-switch button{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;color:#93a6bc;padding:7px 12px;border-radius:999px;font-size:12px;cursor:pointer}
.u-switch button.is-active{background:#192738;color:#f2f5f9;font-weight:600}
.u-filters{position:absolute;z-index:2;left:clamp(20px,4vw,54px);bottom:54px;display:flex;gap:6px;flex-wrap:wrap}
.u-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;border:1px solid #243345;background:#080e18c9;color:#c5d1df;font-size:11px;cursor:pointer}
.u-chip.is-active{border-color:#93b0cf;color:#fff;background:#162231}
.u-chip i{width:7px;height:7px;border-radius:50%}
.u-count{position:absolute;z-index:2;left:clamp(20px,4vw,54px);bottom:24px;color:#73869c;font:11px monospace;letter-spacing:.1em}
.u-zoom{position:absolute;z-index:2;right:24px;bottom:24px;display:flex;gap:6px;align-items:center}.u-zoom button{width:38px;height:38px;display:grid;place-items:center;background:#080e18d9;border:1px solid #263547;color:#e2e9f2;cursor:pointer}.u-zoom span{font:10px monospace;color:#8d9fb3;min-width:38px;text-align:center}
.u-panel-wrap{position:absolute;z-index:5;inset:0;display:flex;background:#02040988;backdrop-filter:blur(6px)}.u-panel{width:min(430px,100%);height:100%;overflow:auto;padding:30px clamp(22px,4vw,42px);background:linear-gradient(155deg,#0d1522f7,#050911fa);border-right:1px solid #253447;box-shadow:20px 0 80px #000a}.u-panel-top{display:flex;justify-content:space-between;align-items:center;color:#879bb2;font:10px monospace;letter-spacing:.16em}.u-panel-top button{background:transparent;border:1px solid #253447;color:#e2e9f2;width:36px;height:36px;cursor:pointer}.u-planet-preview{height:205px;display:grid;place-items:center;margin:20px 0 14px;position:relative}.u-planet-preview:before{content:'';position:absolute;width:190px;height:190px;border-radius:50%;background:var(--mood-glow);filter:blur(32px)}.u-planet-preview canvas{position:relative;width:190px;height:190px}.u-mood{font:10px monospace;letter-spacing:.16em;color:var(--mood)}.u-panel h2{font:400 28px/1.35 Georgia,serif;color:#f2f5f9;margin:12px 0}.u-date{font:11px monospace;color:#73869c}.u-excerpt{font:16px/1.9 Georgia,serif;color:#bcc8d6;white-space:pre-wrap;margin:24px 0}.u-objects{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 24px}.u-object{padding:7px 10px;border:1px solid #253447;border-radius:20px;color:#c5d1df;font-size:12px}.u-read{display:inline-flex;gap:9px;align-items:center;background:#e4ebf3;color:#08101b;padding:12px 16px;text-decoration:none;font-size:13px}.u-empty{position:absolute;inset:0;display:grid;place-items:center;text-align:center;color:#95a8be;pointer-events:none}.u-empty strong{display:block;font:26px Georgia,serif;color:#e5ecf4;margin-bottom:10px}.u-empty p{font-size:12px;line-height:1.8;max-width:300px}
.u-crash{min-height:100svh;background:#090d16;color:#f3d2d2;padding:32px;font-family:monospace;white-space:pre-wrap}
@media(max-width:640px){.universe{min-height:560px}.u-head{padding:18px}.u-sub{max-width:220px;line-height:1.6}.u-filters{bottom:48px;left:18px}.u-count{left:18px;bottom:18px}.u-zoom{right:16px;bottom:16px}.u-panel{width:100%;border-right:0}.u-planet-preview{height:180px}}
`;

function paintPlanet(ctx, x, y, radius, planet, spin, texture, selected = false, dimmed = false) {
  const { mood, kind, tilt } = planet;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = dimmed ? 0.22 : 1;

  if (kind === 'ringed') {
    ctx.save();
    ctx.rotate(tilt - 0.22);
    const ringGrad = ctx.createLinearGradient(-radius * 2.15, 0, radius * 2.15, 0);
    ringGrad.addColorStop(0, 'rgba(195, 184, 166, 0)');
    ringGrad.addColorStop(0.24, 'rgba(208, 194, 174, 0.26)');
    ringGrad.addColorStop(0.5, 'rgba(110, 126, 148, 0.08)');
    ringGrad.addColorStop(0.76, 'rgba(208, 194, 174, 0.26)');
    ringGrad.addColorStop(1, 'rgba(195, 184, 166, 0)');
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = Math.max(1.8, radius * 0.18);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.98, radius * 0.4, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();

  if (texture) {
    const span = radius * 2.15;
    const offset = ((spin * 0.14) % 1) * span;
    ctx.save();
    ctx.rotate(tilt);
    ctx.drawImage(texture, -span * 0.5 - offset, -radius * 1.06, span, radius * 2.12);
    ctx.drawImage(texture, -span * 0.5 - offset + span, -radius * 1.06, span, radius * 2.12);
    ctx.restore();
  } else {
    const fallback = ctx.createRadialGradient(-radius * 0.35, -radius * 0.35, radius * 0.1, 0, 0, radius * 1.2);
    fallback.addColorStop(0, mood.light);
    fallback.addColorStop(0.5, mood.color);
    fallback.addColorStop(1, mood.deep);
    ctx.fillStyle = fallback;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  }

  const shadow = ctx.createRadialGradient(-radius * 0.58, -radius * 0.34, radius * 0.12, radius * 0.28, radius * 0.22, radius * 1.42);
  shadow.addColorStop(0, 'rgba(255, 248, 236, 0.14)');
  shadow.addColorStop(0.46, 'rgba(10, 16, 26, 0.14)');
  shadow.addColorStop(0.78, 'rgba(3, 6, 12, 0.78)');
  shadow.addColorStop(1, 'rgba(1, 2, 5, 0.97)');
  ctx.fillStyle = shadow;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

  ctx.strokeStyle = mood.rim;
  ctx.lineWidth = Math.max(1.0, radius * 0.055);
  ctx.beginPath();
  ctx.arc(0, 0, radius - 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (kind === 'ringed') {
    ctx.save();
    ctx.rotate(tilt - 0.22);
    const ringGrad = ctx.createLinearGradient(-radius * 2.15, 0, radius * 2.15, 0);
    ringGrad.addColorStop(0, 'rgba(195, 184, 166, 0)');
    ringGrad.addColorStop(0.24, 'rgba(208, 194, 174, 0.32)');
    ringGrad.addColorStop(0.5, 'rgba(110, 126, 148, 0.10)');
    ringGrad.addColorStop(0.76, 'rgba(208, 194, 174, 0.32)');
    ringGrad.addColorStop(1, 'rgba(195, 184, 166, 0)');
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = Math.max(1.8, radius * 0.18);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.98, radius * 0.4, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  if (selected) {
    ctx.strokeStyle = 'rgba(232, 240, 248, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function MemoryGalaxyInner({ onExitToHome }) {
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const previewRef = useRef(null);
  const frameRef = useRef(0);
  const camera = useRef({ x: 0, y: 0, zoom: 1, targetZoom: 1 });
  const drag = useRef(null);

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [moodFilter, setMoodFilter] = useState('all');
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let alive = true;
    fetchPublicEntries()
      .then((data) => {
        if (alive) setEntries(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (alive) setError(err?.message || '读取公开文章失败');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const planets = useMemo(() => entries.map(seedPlanet), [entries]);
  const textures = useMemo(() => {
    const map = new Map();
    planets.forEach((p, i) => {
      const key = String(p.id ?? p.slug ?? p.title ?? i);
      try {
        map.set(key, buildPlanetTexture(p));
      } catch {
        map.set(key, null);
      }
    });
    return map;
  }, [planets]);

  const selectedPlanet = selected
    ? planets.find((p, i) => String(p.id ?? p.slug ?? p.title ?? i) === String(selected))
    : null;

  const drawPreview = useCallback(() => {
    const c = previewRef.current;
    if (!c || !selectedPlanet) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const idx = planets.indexOf(selectedPlanet);
    const key = String(selectedPlanet.id ?? selectedPlanet.slug ?? selectedPlanet.title ?? idx);
    ctx.clearRect(0, 0, 190, 190);
    paintPlanet(ctx, 95, 95, 58, selectedPlanet, performance.now() * 0.00018, textures.get(key), true, false);
  }, [selectedPlanet, planets, textures]);

  useEffect(() => {
    let raf = 0;
    const animate = () => {
      drawPreview();
      raf = requestAnimationFrame(animate);
    };
    if (selectedPlanet) raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [drawPreview, selectedPlanet]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let last = 0;
    let elapsed = 0;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const bgStars = Array.from({ length: 240 }, (_, i) => ({
      nx: rand(i + 501),
      ny: rand(i + 901),
      alpha: 0.08 + rand(i + 1301) * 0.45,
      r: 0.35 + rand(i + 1701) * 1.05,
      phase: rand(i + 2101) * Math.PI * 2,
    }));
    const deposit = buildNebulaDeposit(planets);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
      w = canvas.clientWidth || window.innerWidth;
      h = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const onDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      drag.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, cx: camera.current.x, cy: camera.current.y, moved: false };
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
    };

    const onMove = (e) => {
      const d = drag.current;
      if (!d || d.pointerId !== e.pointerId) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (Math.hypot(dx, dy) > 7) d.moved = true;
      if (d.moved) {
        camera.current.x = d.cx - dx / camera.current.zoom;
        camera.current.y = d.cy - dy / camera.current.zoom;
      }
    };

    const onUp = (e) => {
      const d = drag.current;
      if (!d || d.pointerId !== e.pointerId) return;
      drag.current = null;
      if (d.moved) return;
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const cam = camera.current;
      let best = null;
      let bestKey = '';
      let bestDistance = Infinity;
      planets.forEach((p, i) => {
        if (moodFilter !== 'all' && p.mood.key !== moodFilter) return;
        const px = (p.x - cam.x) * cam.zoom + w / 2;
        const py = (p.y - cam.y) * cam.zoom + h / 2;
        const hitRadius = Math.max(p.r * cam.zoom + 15, 34);
        const distance = Math.hypot(sx - px, sy - py);
        if (distance <= hitRadius && distance < bestDistance) {
          best = p;
          bestKey = String(p.id ?? p.slug ?? p.title ?? i);
          bestDistance = distance;
        }
      });
      if (best) setSelected(bestKey);
    };

    const onCancel = (e) => {
      if (drag.current?.pointerId === e.pointerId) drag.current = null;
    };

    const onWheel = (e) => {
      e.preventDefault();
      camera.current.targetZoom = clamp(camera.current.targetZoom * (e.deltaY > 0 ? 0.9 : 1.1), 0.45, 2.5);
      setZoom(Number(camera.current.targetZoom.toFixed(2)));
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    const render = (ts) => {
      if (!w || !h) {
        resize();
        frameId = requestAnimationFrame(render);
        return;
      }
      if (last) elapsed = Math.min((ts - last) / 1000, 0.04);
      last = ts;
      if (!reduced) frameRef.current += elapsed;
      const t = frameRef.current;

      ctx.fillStyle = '#040812';
      ctx.fillRect(0, 0, w, h);

      const cam = camera.current;
      cam.zoom += (cam.targetZoom - cam.zoom) * 0.12;

      for (const s of bgStars) {
        const tw = 0.72 + Math.sin(t * 0.9 + s.phase) * 0.28;
        ctx.fillStyle = `rgba(205,222,240,${(s.alpha * tw).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.nx * w, s.ny * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (deposit) {
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.scale(cam.zoom, cam.zoom);
        ctx.translate(-cam.x, -cam.y);
        ctx.globalAlpha = clamp(0.18 + planets.length / 40, 0.18, 0.75);
        ctx.drawImage(deposit, -deposit.width / 2, -deposit.height / 2);
        ctx.restore();
      }

      planets.forEach((p, i) => {
        const driftX = Math.sin(t * 0.2 + p.phase) * 2.5;
        const driftY = Math.cos(t * 0.16 + p.phase) * 2.0;
        const x = (p.x + driftX - cam.x) * cam.zoom + w / 2;
        const y = (p.y + driftY - cam.y) * cam.zoom + h / 2;
        const r = p.r * cam.zoom;
        if (x < -r * 3 || x > w + r * 3 || y < -r * 3 || y > h + r * 3) return;
        const key = String(p.id ?? p.slug ?? p.title ?? i);
        const dimmed = moodFilter !== 'all' && p.mood.key !== moodFilter;
        paintPlanet(ctx, x, y, r, p, t * p.speed + p.spin, textures.get(key), key === selected, dimmed);
      });

      frameId = requestAnimationFrame(render);
    };

    let frameId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [planets, textures, selected, moodFilter]);

  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const goList = () => {
    try {
      sessionStorage.setItem('memory_galaxy_dismissed', '1');
    } catch {}
    if (onExitToHome) onExitToHome();
    else navigate('/');
  };

  const visibleDate = selectedPlanet ? dateOf(selectedPlanet) : '';

  return (
    <>
      <style>{CSS}</style>
      <main className="universe">
        <canvas ref={canvasRef} aria-label="可点击探索的记忆星球宇宙" />

        <header className="u-head">
          <div>
            <div className="u-kicker">THE UNIVERSE WITHIN</div>
            <h1 className="u-title">内心宇宙</h1>
            <p className="u-sub">每一段记忆，都有自己的星球。</p>
          </div>
          <div className="u-switch" role="group" aria-label="视图切换">
            <button type="button" className="is-active">
              <Orbit size={14} /> 内心宇宙
            </button>
            <button type="button" onClick={goList}>
              <ArrowLeft size={14} /> 返回 Blog
            </button>
          </div>
        </header>

        <div className="u-filters">
          <button type="button" className={`u-chip ${moodFilter === 'all' ? 'is-active' : ''}`} onClick={() => setMoodFilter('all')}>
            全部
          </button>
          {PALETTES.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`u-chip ${moodFilter === p.key ? 'is-active' : ''}`}
              onClick={() => setMoodFilter((prev) => (prev === p.key ? 'all' : p.key))}
            >
              <i style={{ background: p.color }} />
              {p.label}
            </button>
          ))}
        </div>

        <div className="u-count">{planets.length} MEMORY PLANETS · DRAG TO EXPLORE</div>

        <div className="u-zoom">
          <button
            aria-label="缩小"
            onClick={() => {
              camera.current.targetZoom = clamp(camera.current.targetZoom * 0.82, 0.45, 2.5);
              setZoom(Number(camera.current.targetZoom.toFixed(2)));
            }}
          >
            <ZoomOut size={16} />
          </button>
          <span>{Math.round(zoom * 100)}%</span>
          <button
            aria-label="放大"
            onClick={() => {
              camera.current.targetZoom = clamp(camera.current.targetZoom * 1.2, 0.45, 2.5);
              setZoom(Number(camera.current.targetZoom.toFixed(2)));
            }}
          >
            <ZoomIn size={16} />
          </button>
        </div>

        {planets.length === 0 && !loading && !error && (
          <div className="u-empty">
            <div>
              <strong>你的第一颗记忆星球，正在等待诞生。</strong>
              <p>
                当你发布公开文章，它就会来到这里。
                <br />
                每一颗星球，都来自真实发生过的故事。
              </p>
            </div>
          </div>
        )}
        {loading && <div className="u-empty"><div><strong>正在整理记忆……</strong></div></div>}
        {error && <div className="u-empty"><div><strong>暂时无法读取记忆</strong><p>{error}</p></div></div>}

        {selectedPlanet && (
          <div className="u-panel-wrap" onClick={() => setSelected(null)}>
            <aside className="u-panel" onClick={(e) => e.stopPropagation()}>
              <div className="u-panel-top">
                <span>MEMORY PLANET / {selectedPlanet.mood.label}</span>
                <button onClick={() => setSelected(null)} aria-label="关闭">
                  <X size={17} />
                </button>
              </div>
              <div className="u-planet-preview" style={{ '--mood-glow': selectedPlanet.mood.tint }}>
                <canvas ref={previewRef} width="190" height="190" />
              </div>
              <div className="u-mood" style={{ '--mood': selectedPlanet.mood.color, color: selectedPlanet.mood.color }}>
                ● {selectedPlanet.mood.label} · 情绪星球
              </div>
              <h2>{selectedPlanet.title || '未命名的记忆'}</h2>
              <div className="u-date">{visibleDate}</div>
              <div className="u-excerpt">
                {selectedPlanet.excerpt || String(selectedPlanet.body || '').replace(/<[^>]*>/g, ' ').slice(0, 520) || '这颗星球来自一段尚未写下摘要的记忆。'}
              </div>
              <div className="u-date">这颗星球上的元素</div>
              <div className="u-objects">
                {selectedPlanet.objects.map((o) => (
                  <span className="u-object" key={o.name}>
                    {o.icon} {o.name}
                  </span>
                ))}
              </div>
              <a
                className="u-read"
                href={`/post/${entryKey(selectedPlanet)}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/post/${entryKey(selectedPlanet)}`);
                }}
              >
                <BookOpen size={15} /> 阅读这段记忆 <ArrowUpRight size={14} />
              </a>
            </aside>
          </div>
        )}
      </main>
    </>
  );
}

class GalaxyErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="u-crash">
          MemoryGalaxyPage 渲染报错：
          {'\n'}
          {String(this.state.error?.stack || this.state.error?.message || this.state.error)}
        </div>
      );
    }
    return this.props.children;
  }
}

export default function MemoryGalaxyPage(props) {
  return (
    <GalaxyErrorBoundary>
      <MemoryGalaxyInner {...props} />
    </GalaxyErrorBoundary>
  );
}
