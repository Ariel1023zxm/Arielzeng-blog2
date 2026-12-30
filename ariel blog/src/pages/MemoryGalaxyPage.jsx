import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, BookOpen, Orbit, X, ZoomIn, ZoomOut } from 'lucide-react';
import * as THREE from 'three';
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

// 真实天体原型：太阳、地球、月球、火星、木星、土星（带环）、海王星/天王星
const ARCHETYPES = [
  { id: 'sun', name: '恒星', chip: '#f4c56a', base: '#ff9d2e', sec: '#fff1b8', rim: '#ffae42', emissive: 1.0, ring: false },
  { id: 'earth', name: '类地星', chip: '#4f93c8', base: '#1e4c85', sec: '#4a7a4f', rim: '#6bb8ff', emissive: 0.0, ring: false },
  { id: 'moon', name: '岩质月', chip: '#aeb4bc', base: '#8d9299', sec: '#52565c', rim: '#c7cdd6', emissive: 0.0, ring: false },
  { id: 'mars', name: '赤铁星', chip: '#c96c49', base: '#b55635', sec: '#6b2e1c', rim: '#e07a52', emissive: 0.0, ring: false },
  { id: 'jupiter', name: '气态巨星', chip: '#cfa172', base: '#c99c6e', sec: '#7d5036', rim: '#e6c39c', emissive: 0.0, ring: false },
  { id: 'saturn', name: '环系星', chip: '#d8be8e', base: '#d6bc8b', sec: '#9e855c', rim: '#f0ddb6', emissive: 0.0, ring: true },
  { id: 'neptune', name: '冰巨星', chip: '#5587d8', base: '#2c5fb8', sec: '#68b0e8', rim: '#7ab8ff', emissive: 0.0, ring: false },
];

const PALETTES = [
  { key: 'bright', label: '明亮', color: '#e5b869', tint: 'rgba(229,184,105,.18)', words: ['开心', '快乐', '高兴', '幸福', '惊喜', '兴奋', '喜欢', '爱', 'bright', 'joy', 'happy'] },
  { key: 'calm', label: '平静', color: '#6ba4c9', tint: 'rgba(107,164,201,.16)', words: ['平静', '安静', '散步', '温柔', '治愈', '生活', '日常', '自然', 'calm', 'quiet'] },
  { key: 'low', label: '低潮', color: '#5c7ec4', tint: 'rgba(92,126,196,.18)', words: ['难过', '失落', '孤独', '忧郁', '遗憾', '疲惫', '焦虑', '伤心', 'sad', 'blue'] },
  { key: 'edge', label: '有棱角', color: '#c8725a', tint: 'rgba(200,114,90,.18)', words: ['生气', '愤怒', '吐槽', '烦', '崩溃', '不满', '反思', '争论', 'angry'] },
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
  const scores = PALETTES.map((p) => ({
    palette: p,
    score: p.words.reduce((acc, w) => acc + (t.includes(w.toLowerCase()) ? 1 : 0), 0),
  }));
  scores.sort((a, b) => b.score - a.score);
  return scores[0]?.score > 0 ? scores[0].palette : PALETYPES[1];
}

function archetypeOf(e, mood, seed) {
  const t = getText(e).toLowerCase();
  if (t.includes('太阳') || t.includes('阳光') || t.includes('日出')) return ARCHETYPES[0];
  if (t.includes('海') || t.includes('森林') || t.includes('地球') || t.includes('雨')) return ARCHETYPES[1];
  if (t.includes('火星') || mood.key === 'edge') return ARCHETYPES[3];
  if (t.includes('海王星') || t.includes('天王星') || mood.key === 'low') return ARCHETYPES[6];
  const r = rand(seed + 53);
  if (r < 0.08) return ARCHETYPES[0];
  if (r < 0.28) return ARCHETYPES[1];
  if (r < 0.44) return ARCHETYPES[2];
  if (r < 0.58) return ARCHETYPES[3];
  if (r < 0.74) return ARCHETYPES[4];
  if (r < 0.88) return ARCHETYPES[5];
  return ARCHETYPES[6];
}

function objectsOf(e) {
  const t = getText(e).toLowerCase();
  const found = OBJECTS.filter((o) => o.words.some((w) => t.includes(w.toLowerCase())));
  return found.length ? found.slice(0, 7) : [{ icon: '✦', name: '未命名的风景' }];
}

function dateOf(e) {
  if (e?.date_label) return e.date_label;
  if (e?.created_at) return new Date(e.created_at).toLocaleDateString('zh-CN');
  return '一段记忆';
}

// 为每颗 3D 球体生成高分辨率无缝程序贴图
function makePlanetTexture(arch, seed) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = arch.base;
  ctx.fillRect(0, 0, w, h);

  if (arch.id === 'sun') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#ff8f1f');
    g.addColorStop(0.5, '#ffd46e');
    g.addColorStop(1, '#ff7b00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i += 1) {
      const x = rand(seed + i * 3.1) * w;
      const y = rand(seed + i * 7.3) * h;
      const r = 4 + rand(seed + i * 11.7) * 24;
      ctx.fillStyle = i % 6 === 0 ? 'rgba(180,60,10,0.28)' : 'rgba(255,248,200,0.22)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (arch.id === 'jupiter' || arch.id === 'saturn' || arch.id === 'neptune') {
    for (let y = 0; y < h; y += 2) {
      const lat = y / h;
      const wave = Math.sin(lat * Math.PI * (arch.id === 'neptune' ? 7 : 14) + rand(seed + y) * 0.4) * 0.5 + 0.5;
      ctx.fillStyle = wave > 0.5 ? arch.base : arch.sec;
      ctx.globalAlpha = 0.25 + wave * 0.55;
      ctx.fillRect(0, y, w, 3);
    }
    ctx.globalAlpha = 1;
    // 大风暴斑
    if (arch.id === 'jupiter') {
      ctx.fillStyle = 'rgba(176, 82, 54, 0.72)';
      ctx.beginPath();
      ctx.ellipse(w * 0.38, h * 0.62, 26, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (arch.id === 'earth') {
    // 海洋底 + 大陆块 + 极冠 + 白云
    for (let i = 0; i < 90; i += 1) {
      const x = rand(seed + i * 5.7) * w;
      const y = 30 + rand(seed + i * 9.1) * (h - 60);
      const rx = 14 + rand(seed + i * 13.3) * 42;
      const ry = 8 + rand(seed + i * 17.9) * 26;
      ctx.fillStyle = i % 3 === 0 ? '#6e8c58' : '#3d6e47';
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rand(seed + i) * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.45;
    for (let i = 0; i < 120; i += 1) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(rand(seed + 900 + i) * w, rand(seed + 1100 + i) * h, 18 + rand(i) * 32, 4 + rand(i * 2) * 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#eaf2f8';
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, h - 16, w, 16);
  } else {
    // 月球 / 火星环形山
    for (let i = 0; i < 240; i += 1) {
      const x = rand(seed + i * 4.3) * w;
      const y = rand(seed + i * 8.9) * h;
      const r = 3 + rand(seed + i * 15.1) * 18;
      ctx.fillStyle = i % 2 === 0 ? arch.sec : 'rgba(255,255,255,0.09)';
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeGlowSpriteTexture(hexColor = '#ffffff') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, hexColor);
  g.addColorStop(0.28, `${hexColor}88`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRingTexture() {
  const w = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  for (let x = 0; x < w; x += 1) {
    const t = x / w;
    // 卡西尼缝
    const cassini = Math.abs(t - 0.62) < 0.04 ? 0.08 : 1.0;
    const band = (0.45 + 0.55 * Math.sin(t * 48)) * Math.sin(t * Math.PI);
    ctx.fillStyle = `rgba(226, 206, 172, ${(band * cassini * 0.85).toFixed(3)})`;
    ctx.fillRect(x, 0, 1, 16);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function seedPlanets(entries) {
  const total = entries.length;
  return entries.map((e, i) => {
    const h = hash(e?.id ?? e?.slug ?? e?.title ?? i);
    const mood = moodOf(e);
    const archetype = archetypeOf(e, mood, h);
    // 分配到不同引力轨道半径上，杜绝重叠成串珠
    const orbitRadius = 9.5 + i * 2.85 + rand(h + 17) * 1.4;
    const angle = (i * 2.39996) + rand(h + 29) * 0.6; // 黄金角分布，永远分散
    const inclination = (rand(h + 37) - 0.5) * 0.14;
    const bodyLen = String(e?.body || e?.excerpt || '').length;
    const size = (archetype.id === 'sun' ? 1.55 : archetype.id === 'jupiter' ? 1.35 : 0.85) + rand(h + 23) * 0.45 + clamp(Math.sqrt(bodyLen) * 0.025, 0, 0.45);
    // 开普勒第三定律近似：内圈公转快，外圈公转慢
    const orbitSpeed = 2.4 / Math.pow(orbitRadius, 1.05);
    const spinSpeed = 0.25 + rand(h + 43) * 0.45;
    return {
      ...e,
      key: String(e?.id ?? e?.slug ?? e?.title ?? i),
      mood,
      archetype,
      objects: objectsOf(e),
      orbitRadius,
      angle,
      inclination,
      size,
      orbitSpeed,
      spinSpeed,
      tilt: (rand(h + 59) - 0.5) * 0.55,
      seed: h,
      index: i,
    };
  });
}

const CSS = `
.universe{position:relative;z-index:1;height:100svh;min-height:620px;overflow:hidden;background:#020409;color:#e8eef7;font-family:var(--sans,Arial,sans-serif)}
.u-mount{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}
.u-mount:active{cursor:grabbing}
.u-head{position:absolute;z-index:3;top:0;left:0;right:0;padding:24px clamp(20px,4vw,54px);display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;pointer-events:none}.u-head>*{pointer-events:auto}.u-kicker{font:10px monospace;letter-spacing:.2em;color:#8ba0b8}.u-title{font:400 clamp(26px,3vw,38px)/1.2 Georgia,serif;margin:8px 0 5px;color:#f2f5f9}.u-sub{font-size:12px;color:#8d9fb3;margin:0}
.u-switch{display:inline-flex;border:1px solid #263547;background:#080e18d9;border-radius:999px;padding:3px}
.u-switch button{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;color:#93a6bc;padding:7px 12px;border-radius:999px;font-size:12px;cursor:pointer}
.u-switch button.is-active{background:#192738;color:#f2f5f9;font-weight:600}
.u-filters{position:absolute;z-index:3;left:clamp(20px,4vw,54px);bottom:54px;display:flex;gap:6px;flex-wrap:wrap}
.u-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;border:1px solid #243345;background:#080e18c9;color:#c5d1df;font-size:11px;cursor:pointer}
.u-chip.is-active{border-color:#93b0cf;color:#fff;background:#162231}
.u-chip i{width:7px;height:7px;border-radius:50%}
.u-count{position:absolute;z-index:3;left:clamp(20px,4vw,54px);bottom:24px;color:#73869c;font:11px monospace;letter-spacing:.1em}
.u-zoom{position:absolute;z-index:3;right:24px;bottom:24px;display:flex;gap:6px;align-items:center}.u-zoom button{width:38px;height:38px;display:grid;place-items:center;background:#080e18d9;border:1px solid #263547;color:#e2e9f2;cursor:pointer}.u-zoom span{font:10px monospace;color:#8d9fb3;min-width:44px;text-align:center}
.u-panel-wrap{position:absolute;z-index:6;inset:0;display:flex;background:#02040988;backdrop-filter:blur(6px)}.u-panel{width:min(430px,100%);height:100%;overflow:auto;padding:30px clamp(22px,4vw,42px);background:linear-gradient(155deg,#0d1522f7,#050911fa);border-right:1px solid #253447;box-shadow:20px 0 80px #000a}.u-panel-top{display:flex;justify-content:space-between;align-items:center;color:#879bb2;font:10px monospace;letter-spacing:.16em}.u-panel-top button{background:transparent;border:1px solid #253447;color:#e2e9f2;width:36px;height:36px;cursor:pointer}.u-planet-preview{height:205px;display:grid;place-items:center;margin:20px 0 14px;position:relative}.u-planet-preview:before{content:'';position:absolute;width:180px;height:180px;border-radius:50%;background:var(--mood-glow);filter:blur(34px)}.u-planet-preview div{position:relative;width:190px;height:190px}.u-mood{font:10px monospace;letter-spacing:.16em;color:var(--mood)}.u-panel h2{font:400 28px/1.35 Georgia,serif;color:#f2f5f9;margin:12px 0}.u-date{font:11px monospace;color:#73869c}.u-excerpt{font:16px/1.9 Georgia,serif;color:#bcc8d6;white-space:pre-wrap;margin:24px 0}.u-objects{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 24px}.u-object{padding:7px 10px;border:1px solid #253447;border-radius:20px;color:#c5d1df;font-size:12px}.u-read{display:inline-flex;gap:9px;align-items:center;background:#e4ebf3;color:#08101b;padding:12px 16px;text-decoration:none;font-size:13px}.u-empty{position:absolute;z-index:2;inset:0;display:grid;place-items:center;text-align:center;color:#95a8be;pointer-events:none}.u-empty strong{display:block;font:26px Georgia,serif;color:#e5ecf4;margin-bottom:10px}.u-empty p{font-size:12px;line-height:1.8;max-width:300px}
.u-crash{min-height:100svh;background:#090d16;color:#f3d2d2;padding:32px;font-family:monospace;white-space:pre-wrap}
@media(max-width:640px){.universe{min-height:560px}.u-head{padding:18px}.u-sub{max-width:220px;line-height:1.6}.u-filters{bottom:48px;left:18px}.u-count{left:18px;bottom:18px}.u-zoom{right:16px;bottom:16px}.u-panel{width:100%;border-right:0}.u-planet-preview{height:180px}}
`;

function PlanetPreview3D({ planet }) {
  const mountRef = useRef(null);
  useEffect(() => {
    const el = mountRef.current;
    if (!el || !planet) return undefined;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(190, 190);
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0, 0.4, 4.4);

    scene.add(new THREE.AmbientLight(0x334466, 0.45));
    const keyLight = new THREE.PointLight(0xfff1d6, 3.2, 50);
    keyLight.position.set(4, 2.5, 4);
    scene.add(keyLight);

    const tex = makePlanetTexture(planet.archetype, planet.seed);
    const geo = new THREE.SphereGeometry(1.15, 48, 36);
    const mat = planet.archetype.id === 'sun'
      ? new THREE.MeshBasicMaterial({ map: tex })
      : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0.06 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.z = planet.tilt;
    scene.add(mesh);

    if (planet.archetype.ring) {
      const rGeo = new THREE.RingGeometry(1.48, 2.18, 64);
      const rMat = new THREE.MeshBasicMaterial({ map: makeRingTexture(), side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
      const ring = new THREE.Mesh(rGeo, rMat);
      ring.rotation.x = Math.PI / 2 - 0.25;
      mesh.add(ring);
    }

    let raf = 0;
    const animate = () => {
      mesh.rotation.y += 0.008;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      geo.dispose();
      mat.dispose();
      tex.dispose();
      renderer.dispose();
    };
  }, [planet]);

  return <div ref={mountRef} />;
}

function MemoryGalaxyInner({ onExitToHome }) {
  const navigate = useNavigate();
  const mountRef = useRef(null);
  const viewRef = useRef({ theta: 0.65, phi: 0.92, radius: 52, targetRadius: 52 });

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [moodFilter, setMoodFilter] = useState('all');
  const [zoomPct, setZoomPct] = useState(100);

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
    return () => { alive = false; };
  }, []);

  const planets = useMemo(() => seedPlanets(entries), [entries]);
  const selectedPlanet = selected ? planets.find((p) => p.key === selected) : null;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return undefined;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x020409, 0.0042);

    const camera = new THREE.PerspectiveCamera(48, (el.clientWidth || window.innerWidth) / (el.clientHeight || window.innerHeight), 0.1, 800);

    // 中心引力恒星 + 点光源
    const coreGeo = new THREE.SphereGeometry(2.8, 48, 36);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffe4ad });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    scene.add(coreMesh);

    const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowSpriteTexture('#ffca7a'),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }));
    coreGlow.scale.set(22, 22, 1);
    scene.add(coreGlow);

    const sunLight = new THREE.PointLight(0xfff0d1, 240, 260, 1.35);
    scene.add(sunLight);
    scene.add(new THREE.AmbientLight(0x283854, 0.65));

    // 旋臂 3D 星云粒子（4500 颗带色温 + 差异公转）
    const starCount = 4500;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const innerColor = new THREE.Color('#ffdca8');
    const outerColor = new THREE.Color('#5a8ee6');
    const nebulaPurple = new THREE.Color('#8a68c8');

    for (let i = 0; i < starCount; i += 1) {
      const i3 = i * 3;
      const frac = Math.pow(rand(i * 1.37), 0.72);
      const r = 3.2 + frac * 72;
      const arm = i % 3;
      const branch = (arm * Math.PI * 2) / 3;
      const spin = r * 0.115;
      const spread = (1.2 + r * 0.085);
      const rx = (rand(i * 2.13) - 0.5) * spread * 2.1;
      const ry = (rand(i * 3.17) - 0.5) * (0.8 + (1 - frac) * 3.6);
      const rz = (rand(i * 4.71) - 0.5) * spread * 2.1;

      starPos[i3] = Math.cos(branch + spin) * r + rx;
      starPos[i3 + 1] = ry;
      starPos[i3 + 2] = Math.sin(branch + spin) * r + rz;

      const mixCol = innerColor.clone().lerp(i % 5 === 0 ? nebulaPurple : outerColor, frac);
      starCol[i3] = mixCol.r;
      starCol[i3 + 1] = mixCol.g;
      starCol[i3 + 2] = mixCol.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.62,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      map: makeGlowSpriteTexture('#ffffff'),
    });
    const galaxyParticles = new THREE.Points(starGeo, starMat);
    scene.add(galaxyParticles);

    // 创建每颗记忆星球 + 引力轨道线
    const planetNodes = [];
    const ringTex = makeRingTexture();

    planets.forEach((p) => {
      // 极细轨道线
      const orbitCurve = new THREE.EllipseCurve(0, 0, p.orbitRadius, p.orbitRadius, 0, Math.PI * 2, false, 0);
      const orbitPts = orbitCurve.getPoints(96).map((pt) => new THREE.Vector3(pt.x, 0, pt.y));
      const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPts);
      const orbitMat = new THREE.LineBasicMaterial({ color: 0x3b4e6b, transparent: true, opacity: 0.16 });
      const orbitLine = new THREE.Line(orbitGeo, orbitMat);
      orbitLine.rotation.x = p.inclination;
      scene.add(orbitLine);

      const pivot = new THREE.Group();
      pivot.rotation.x = p.inclination;
      scene.add(pivot);

      const tex = makePlanetTexture(p.archetype, p.seed);
      const geo = new THREE.SphereGeometry(p.size, 36, 28);
      const mat = p.archetype.id === 'sun'
        ? new THREE.MeshBasicMaterial({ map: tex })
        : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, metalness: 0.05 });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.z = p.tilt;
      mesh.userData = { planetKey: p.key };
      pivot.add(mesh);

      // 微光晕 Sprite
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: makeGlowSpriteTexture(p.archetype.rim),
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: p.archetype.id === 'sun' ? 0.85 : 0.34,
        depthWrite: false,
      }));
      glow.scale.set(p.size * 4.4, p.size * 4.4, 1);
      mesh.add(glow);

      if (p.archetype.ring) {
        const rGeo = new THREE.RingGeometry(p.size * 1.38, p.size * 2.15, 64);
        const rMat = new THREE.MeshBasicMaterial({ map: ringTex, side: THREE.DoubleSide, transparent: true, opacity: 0.82 });
        const ring = new THREE.Mesh(rGeo, rMat);
        ring.rotation.x = Math.PI / 2 - 0.25;
        mesh.add(ring);
      }

      planetNodes.push({ data: p, mesh, mat, glow, orbitMat });
    });

    // 交互：拖拽旋转视角、滚轮缩放、点击 Raycaster 选中星球
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragging = false;
    let moved = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e) => {
      dragging = true;
      moved = false;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.hypot(dx, dy) > 4) moved = true;
      viewRef.current.theta -= dx * 0.0055;
      viewRef.current.phi = clamp(viewRef.current.phi - dy * 0.0055, 0.22, Math.PI - 0.22);
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = (e) => {
      if (!dragging) return;
      dragging = false;
      if (moved) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(planetNodes.map((n) => n.mesh), false);
      if (hits.length > 0) {
        const key = hits[0].object.userData?.planetKey;
        if (key) setSelected(key);
      }
    };
    const onWheel = (e) => {
      e.preventDefault();
      viewRef.current.targetRadius = clamp(viewRef.current.targetRadius * (e.deltaY > 0 ? 1.1 : 0.9), 14, 125);
      setZoomPct(Math.round((52 / viewRef.current.targetRadius) * 100));
    };
    const onResize = () => {
      const nw = el.clientWidth || window.innerWidth;
      const nh = el.clientHeight || window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);

    let raf = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const animate = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      elapsed += dt;

      const v = viewRef.current;
      v.radius += (v.targetRadius - v.radius) * 0.08;
      // 极缓慢的自动巡航感（拖拽时不抢控制权）
      if (!dragging) v.theta += dt * 0.035;

      camera.position.set(
        v.radius * Math.sin(v.phi) * Math.sin(v.theta),
        v.radius * Math.cos(v.phi),
        v.radius * Math.sin(v.phi) * Math.cos(v.theta),
      );
      camera.lookAt(0, 0, 0);

      // 旋臂粒子整体缓慢旋转
      galaxyParticles.rotation.y += dt * 0.025;
      coreMesh.rotation.y += dt * 0.12;

      // 每颗星球按各自轨道速度公转 + 自转
      planetNodes.forEach(({ data, mesh, mat, glow, orbitMat }) => {
        const ang = data.angle + elapsed * data.orbitSpeed;
        mesh.position.set(Math.cos(ang) * data.orbitRadius, 0, Math.sin(ang) * data.orbitRadius);
        mesh.rotation.y += dt * data.spinSpeed;

        const dimmed = moodFilter !== 'all' && data.mood.key !== moodFilter;
        mat.transparent = dimmed;
        mat.opacity = dimmed ? 0.22 : 1;
        glow.material.opacity = dimmed ? 0.06 : (data.archetype.id === 'sun' ? 0.85 : 0.34);
        orbitMat.opacity = dimmed ? 0.04 : 0.16;
      });

      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [planets, moodFilter]);

  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') setSelected(null); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const goList = () => {
    try { sessionStorage.setItem('memory_galaxy_dismissed', '1'); } catch {}
    if (onExitToHome) onExitToHome();
    else navigate('/');
  };

  return (
    <>
      <style>{CSS}</style>
      <main className="universe">
        <div ref={mountRef} className="u-mount" aria-label="可拖拽旋转的 3D 记忆星系" />

        <header className="u-head">
          <div>
            <div className="u-kicker">THE UNIVERSE WITHIN · 3D</div>
            <h1 className="u-title">内心宇宙</h1>
            <p className="u-sub">拖拽旋转视角，滚轮缩放，点击星球阅读记忆。</p>
          </div>
          <div className="u-switch" role="group" aria-label="视图切换">
            <button type="button" className="is-active"><Orbit size={14} /> 内心宇宙</button>
            <button type="button" onClick={goList}><ArrowLeft size={14} /> 返回 Blog</button>
          </div>
        </header>

        <div className="u-filters">
          <button type="button" className={`u-chip ${moodFilter === 'all' ? 'is-active' : ''}`} onClick={() => setMoodFilter('all')}>全部</button>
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

        <div className="u-count">{planets.length} ORBITING PLANETS · KEPLER 3D</div>

        <div className="u-zoom">
          <button
            aria-label="缩小"
            onClick={() => {
              viewRef.current.targetRadius = clamp(viewRef.current.targetRadius * 1.2, 14, 125);
              setZoomPct(Math.round((52 / viewRef.current.targetRadius) * 100));
            }}
          >
            <ZoomOut size={16} />
          </button>
          <span>{zoomPct}%</span>
          <button
            aria-label="放大"
            onClick={() => {
              viewRef.current.targetRadius = clamp(viewRef.current.targetRadius * 0.82, 14, 125);
              setZoomPct(Math.round((52 / viewRef.current.targetRadius) * 100));
            }}
          >
            <ZoomIn size={16} />
          </button>
        </div>

        {planets.length === 0 && !loading && !error && (
          <div className="u-empty">
            <div>
              <strong>你的第一颗记忆星球，正在等待诞生。</strong>
              <p>当你发布公开文章，它就会来到这里。</p>
            </div>
          </div>
        )}
        {loading && <div className="u-empty"><div><strong>正在初始化 3D 星系……</strong></div></div>}
        {error && <div className="u-empty"><div><strong>暂时无法读取记忆</strong><p>{error}</p></div></div>}

        {selectedPlanet && (
          <div className="u-panel-wrap" onClick={() => setSelected(null)}>
            <aside className="u-panel" onClick={(e) => e.stopPropagation()}>
              <div className="u-panel-top">
                <span>{selectedPlanet.archetype.name} / {selectedPlanet.mood.label}</span>
                <button onClick={() => setSelected(null)} aria-label="关闭"><X size={17} /></button>
              </div>
              <div className="u-planet-preview" style={{ '--mood-glow': selectedPlanet.mood.tint }}>
                <PlanetPreview3D planet={selectedPlanet} />
              </div>
              <div className="u-mood" style={{ '--mood': selectedPlanet.mood.color, color: selectedPlanet.mood.color }}>
                ● {selectedPlanet.archetype.name} · {selectedPlanet.mood.label}情绪
              </div>
              <h2>{selectedPlanet.title || '未命名的记忆'}</h2>
              <div className="u-date">{dateOf(selectedPlanet)}</div>
              <div className="u-excerpt">
                {selectedPlanet.excerpt || String(selectedPlanet.body || '').replace(/<[^>]*>/g, ' ').slice(0, 520) || '这颗星球来自一段尚未写下摘要的记忆。'}
              </div>
              <div className="u-date">这颗星球上的元素</div>
              <div className="u-objects">
                {selectedPlanet.objects.map((o) => (
                  <span className="u-object" key={o.name}>{o.icon} {o.name}</span>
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
      return <div className="u-crash">MemoryGalaxyPage 3D 渲染报错：\n{String(this.state.error?.stack || this.state.error?.message || this.state.error)}</div>;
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
