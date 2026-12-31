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

const ARCHETYPES = [
  { id: 'sun', name: '恒星', color: '#f6be62', rim: '#ffad42', ring: false, emissive: true, mapUrl: '/textures/sun.jpg' },
  { id: 'earth', name: '类地星', color: '#4c94d6', rim: '#78c8ff', ring: false, clouds: true, mapUrl: '/textures/earth.jpg', cloudUrl: '/textures/earth_clouds.jpg' },
  { id: 'moon', name: '岩质月', color: '#b4bcc6', rim: '#dce4ee', ring: false, mapUrl: '/textures/moon.jpg' },
  { id: 'mars', name: '赤铁星', color: '#cf714e', rim: '#f2936d', ring: false, mapUrl: '/textures/mars.jpg' },
  { id: 'jupiter', name: '气态巨星', color: '#d4a678', rim: '#f0d6b4', ring: false, mapUrl: '/textures/jupiter.jpg' },
  { id: 'saturn', name: '环系星', color: '#dcc394', rim: '#f7e8c8', ring: true, mapUrl: '/textures/saturn.jpg', ringUrl: '/textures/saturn_ring_alpha.png' },
  { id: 'neptune', name: '冰巨星', color: '#4f89dc', rim: '#84c9ff', ring: false, mapUrl: '/textures/neptune.jpg' },
];

const PALETTES = [
  { key: 'bright', label: '明亮', color: '#e5b869', words: ['开心', '快乐', '高兴', '幸福', '惊喜', '兴奋', '喜欢', '爱', 'bright', 'joy', 'happy'] },
  { key: 'calm', label: '平静', color: '#6ba4c9', words: ['平静', '安静', '散步', '温柔', '治愈', '生活', '日常', '自然', 'calm', 'quiet'] },
  { key: 'low', label: '低潮', color: '#5c7ec4', words: ['难过', '失落', '孤独', '忧郁', '遗憾', '疲惫', '焦虑', '伤心', 'sad', 'blue'] },
  { key: 'edge', label: '有棱角', color: '#c8725a', words: ['生气', '愤怒', '吐槽', '烦', '崩溃', '不满', '反思', '争论', 'angry'] },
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

const getText = (e) => `${e?.title || ''} ${e?.tag || ''} ${e?.excerpt || ''} ${e?.body || ''}`;

function moodOf(e) {
  const t = getText(e).toLowerCase();
  const scores = PALETTES.map((p) => ({
    palette: p,
    score: p.words.reduce((acc, w) => acc + (t.includes(w.toLowerCase()) ? 1 : 0), 0),
  }));
  scores.sort((a, b) => b.score - a.score);
  return scores[0]?.score > 0 ? scores[0].palette : PALETTES[1];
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
  return found.length ? found.slice(0, 6) : [{ icon: '✦', name: '未命名的风景' }];
}

function dateOf(e) {
  if (e?.date_label) return e.date_label;
  if (e?.created_at) return new Date(e.created_at).toLocaleDateString('zh-CN');
  return '一段记忆';
}

function seedPlanets(entries) {
  return entries.map((e, i) => {
    const h = hash(e?.id ?? e?.slug ?? e?.title ?? i);
    const mood = moodOf(e);
    const archetype = archetypeOf(e, mood, h);
    const orbitRadius = 11 + i * 3.4 + rand(h + 17) * 1.6;
    const angle = i * 2.39996 + rand(h + 29) * 0.5;
    const inclination = (rand(h + 37) - 0.5) * 0.14;
    const size = (archetype.id === 'sun' ? 2.4 : archetype.id === 'jupiter' ? 2.05 : 1.55) + rand(h + 23) * 0.55;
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
      orbitSpeed: 2.1 / Math.pow(orbitRadius, 1.05),
      spinSpeed: 0.22 + rand(h + 43) * 0.35,
      tilt: (rand(h + 59) - 0.5) * 0.45,
      seed: h,
    };
  });
}

// 圆形柔光粒子贴图（彻底消灭 PointsMaterial 方块马赛克）
function makeStarSpriteTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.72)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 高分辨率程序化回退贴图：只在本地高清资源尚未下载/加载失败时使用
function fallbackTexture(arch, seed) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(c.width, c.height);
  const base = new THREE.Color(arch.color);
  const rim = new THREE.Color(arch.rim);
  const seedA = seed * 0.00017;
  for (let y = 0; y < c.height; y += 1) {
    const v = y / c.height;
    for (let x = 0; x < c.width; x += 1) {
      const u = x / c.width;
      const wave1 = Math.sin(u * 18.0 + Math.sin(v * 11.0 + seedA) * 2.2);
      const wave2 = Math.cos(v * 25.0 + Math.sin(u * 13.0 + seedA) * 1.7);
      const wave3 = Math.sin((u + v) * 58.0 + Math.cos(u * 31.0 - v * 19.0));
      const fine = Math.sin(u * 173.0 + Math.cos(v * 131.0 + seedA)) *
        Math.cos(v * 157.0 - Math.sin(u * 97.0));
      const broad = wave1 * 0.28 + wave2 * 0.22 + wave3 * 0.11 + fine * 0.055;
      const cloud = Math.pow(clamp((broad + 0.7) / 1.4, 0, 1), 1.25);
      const grain = (rand(x * 13 + y * 97 + seed) - 0.5) * 0.025;
      const t = clamp(0.18 + cloud * 0.78 + grain, 0, 1);
      const idx = (y * c.width + x) * 4;
      img.data[idx] = Math.round(THREE.MathUtils.lerp(base.r * 255, rim.r * 255, t));
      img.data[idx + 1] = Math.round(THREE.MathUtils.lerp(base.g * 255, rim.g * 255, t));
      img.data[idx + 2] = Math.round(THREE.MathUtils.lerp(base.b * 255, rim.b * 255, t));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function loadTextureSafe(loader, url, fallback, isColor = true, maxAnisotropy = 4) {
  if (!url || typeof window === 'undefined') return Promise.resolve(fallback);
  return new Promise((resolve) => {
    loader.load(
      url,
      (tex) => {
        if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = Math.min(8, maxAnisotropy);
        resolve(tex);
      },
      undefined,
      (error) => {
        console.warn(`[MemoryGalaxy] 贴图加载失败：${url}`, error);
        resolve(fallback);
      },
    );
  });
}

// 干净的外缘菲涅尔光晕（FrontSide 叠加，不套黑/灰壳）
function createRimGlowMaterial(hexColor) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float ndotv = clamp(dot(vNormal, vViewDir), 0.0, 1.0);
        float rim = pow(1.0 - ndotv, 3.6);
        gl_FragColor = vec4(uColor, rim * 0.42);
      }
    `,
  });
}


// 真正参与 3D 场景深度的程序化体积星云：多尺度噪声 + 沿视线积分
function createVolumetricNebula() {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uTintA: { value: new THREE.Color('#334fbd') },
      uTintB: { value: new THREE.Color('#9a65c8') },
      uTintC: { value: new THREE.Color('#55a9c9') },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorldPosition = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uTintA;
      uniform vec3 uTintB;
      uniform vec3 uTintC;
      varying vec3 vWorldPosition;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
              mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
              mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }
      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += noise3(p) * a;
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }
      void main() {
        vec3 rayOrigin = cameraPosition;
        vec3 rayDir = normalize(vWorldPosition - cameraPosition);
        float rayLength = length(vWorldPosition - cameraPosition);
        vec3 sum = vec3(0.0);
        float opacity = 0.0;
        const int STEPS = 38;
        float stepLength = rayLength / float(STEPS);
        for (int i = 0; i < STEPS; i++) {
          float t = (float(i) + 0.5) * stepLength;
          vec3 p = (rayOrigin + rayDir * t) * 0.024;
          vec3 warp = vec3(
            fbm(p + vec3(2.1, 0.0, uTime * 0.012)),
            fbm(p + vec3(0.0, 4.7, uTime * 0.009)),
            fbm(p + vec3(7.3, 1.4, 0.0))
          );
          float n = fbm(p * 1.18 + (warp - 0.5) * 1.35);
          float filament = smoothstep(0.48, 0.78, n);
          float broad = smoothstep(0.18, 0.68, fbm(p * 0.42 + warp));
          float verticalFade = exp(-abs((rayOrigin + rayDir * t).y) * 0.009);
          float density = filament * broad * verticalFade * 0.095;
          vec3 tint = mix(uTintA, uTintB, smoothstep(0.34, 0.72, n));
          tint = mix(tint, uTintC, smoothstep(0.68, 0.9, warp.z) * 0.45);
          sum += tint * density * (1.0 - opacity);
          opacity += density * (1.0 - opacity);
          if (opacity > 0.78) break;
        }
        float alpha = clamp(opacity * 1.35, 0.0, 0.34);
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(sum * 1.7, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(180, 48, 32), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}

const CSS = `
.universe{position:relative;height:100svh;min-height:620px;overflow:hidden;background:#02040a;color:#e8eef7;font-family:var(--sans,Arial,sans-serif)}
.u-mount{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}
.u-mount:active{cursor:grabbing}
.u-head{position:absolute;z-index:3;top:0;left:0;right:0;padding:24px clamp(20px,4vw,54px);display:flex;justify-content:space-between;align-items:flex-start;gap:12px;pointer-events:none}.u-head>*{pointer-events:auto}
.u-kicker{font:10px monospace;letter-spacing:.2em;color:#8ba0b8}.u-title{font:400 clamp(26px,3vw,38px)/1.2 Georgia,serif;margin:8px 0 5px;color:#f2f5f9}.u-sub{font-size:12px;color:#8d9fb3;margin:0}
.u-switch{display:inline-flex;border:1px solid #263547;background:#080e18d9;border-radius:999px;padding:3px}
.u-switch button{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;color:#93a6bc;padding:7px 12px;border-radius:999px;font-size:12px;cursor:pointer}
.u-switch button.is-active{background:#192738;color:#f2f5f9;font-weight:600}
.u-hover{position:fixed;z-index:5;pointer-events:none;transform:translate(14px,-50%);padding:5px 10px;border-radius:999px;background:rgba(8,14,26,.82);border:1px solid rgba(155,186,224,.28);color:#eef4fb;font-size:11px;white-space:nowrap;backdrop-filter:blur(8px)}
.u-filters{position:absolute;z-index:3;left:clamp(20px,4vw,54px);bottom:54px;display:flex;gap:6px;flex-wrap:wrap}
.u-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;border:1px solid #243345;background:#080e18c9;color:#c5d1df;font-size:11px;cursor:pointer}
.u-chip.is-active{border-color:#93b0cf;color:#fff;background:#162231}
.u-chip i{width:7px;height:7px;border-radius:50%}
.u-count{position:absolute;z-index:3;left:clamp(20px,4vw,54px);bottom:24px;color:#73869c;font:11px monospace;letter-spacing:.1em}
.u-zoom{position:absolute;z-index:3;right:24px;bottom:24px;display:flex;gap:6px;align-items:center}
.u-zoom button{width:38px;height:38px;display:grid;place-items:center;background:#080e18d9;border:1px solid #263547;color:#e2e9f2;cursor:pointer}
.u-zoom span{font:10px monospace;color:#8d9fb3;min-width:52px;text-align:center}
.u-overlay{position:absolute;z-index:6;inset:0;pointer-events:none;display:flex;justify-content:flex-end}
.u-panel{pointer-events:auto;width:min(520px,46vw);height:100%;overflow:auto;padding:52px clamp(28px,4vw,56px);display:flex;flex-direction:column;justify-content:center;background:linear-gradient(90deg,rgba(4,8,16,0) 0%,rgba(7,12,24,.72) 22%,rgba(8,14,28,.9) 100%);backdrop-filter:blur(10px);position:relative}
.u-close{position:absolute;top:28px;right:28px;background:rgba(14,22,36,.72);border:1px solid rgba(140,170,210,.28);color:#e2e9f2;width:40px;height:40px;border-radius:50%;cursor:pointer;display:grid;place-items:center}
.u-mood{font:11px monospace;letter-spacing:.18em;margin-bottom:10px}
.u-panel h2{font:400 clamp(28px,3vw,40px)/1.25 Georgia,serif;color:#f4f7fb;margin:0 0 10px}
.u-date{font:11px monospace;color:#8499b2}
.u-excerpt{font:16px/1.9 Georgia,serif;color:#cbd6e4;white-space:pre-wrap;margin:24px 0}
.u-objects{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 28px}
.u-object{padding:6px 12px;border:1px solid rgba(140,170,210,.25);border-radius:999px;background:rgba(14,22,38,.5);color:#d0dae6;font-size:12px}
.u-read{display:inline-flex;width:fit-content;gap:10px;align-items:center;background:#eaf0f7;color:#08101b;padding:12px 22px;border-radius:999px;text-decoration:none;font-size:13px;font-weight:600}
@media(max-width:860px){.u-panel{width:100%;height:56%;align-self:flex-end;justify-content:flex-start;background:linear-gradient(180deg,rgba(4,8,16,0),rgba(8,14,28,.92) 22%)}}
`;

export default function MemoryGalaxyPage({ onExitToHome }) {
  const navigate = useNavigate();
  const mountRef = useRef(null);

  const cameraStateRef = useRef({
    theta: 0.65,
    phi: 0.92,
    radius: 46,
    targetRadius: 46,
    target: new THREE.Vector3(0, 0, 0),
    desiredTarget: new THREE.Vector3(0, 0, 0),
    cursorAnchor: new THREE.Vector3(0, 0, 0),
    hoveredKey: null,
    selectedKey: null,
    moodFilter: 'all',
  });

  const [entries, setEntries] = useState([]);
  const [selected, setSelected] = useState(null);
  const [hoverInfo, setHoverInfo] = useState(null);
  const [moodFilter, setMoodFilter] = useState('all');
  const [zoomPct, setZoomPct] = useState(100);

  useEffect(() => {
    let alive = true;
    fetchPublicEntries()
      .then((data) => { if (alive) setEntries(Array.isArray(data) ? data : []); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const planets = useMemo(() => seedPlanets(entries), [entries]);
  const selectedPlanet = selected ? planets.find((p) => p.key === selected) : null;

  useEffect(() => {
    cameraStateRef.current.moodFilter = moodFilter;
  }, [moodFilter]);

  useEffect(() => {
    const st = cameraStateRef.current;
    if (!selectedPlanet) {
      st.selectedKey = null;
      st.desiredTarget.set(0, 0, 0);
      st.targetRadius = 46;
      return;
    }
    st.selectedKey = selectedPlanet.key;
    st.targetRadius = Math.max(selectedPlanet.size * 3.3, 5.5);
    setZoomPct(Math.round((46 / st.targetRadius) * 100));
  }, [selectedPlanet]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return undefined;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x02040a, 1);
    renderer.setSize(el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, (el.clientWidth || window.innerWidth) / Math.max(el.clientHeight || window.innerHeight, 1), 0.1, 900);

    const sunLight = new THREE.PointLight(0xc9dcff, 300, 340, 1.35);
    scene.add(sunLight);
    scene.add(new THREE.AmbientLight(0x263b60, 0.62));
    const nebula = createVolumetricNebula();
    scene.add(nebula);

    const starSprite = makeStarSpriteTexture();
    const starCount = 6000;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const cCore = new THREE.Color('#ffdca8');
    const cArm = new THREE.Color('#6ca2f0');
    const cDust = new THREE.Color('#b084e8');
    for (let i = 0; i < starCount; i += 1) {
      const i3 = i * 3;
      const frac = Math.pow(rand(i * 1.37), 0.65);
      const r = 3 + frac * 98;
      const branch = ((i % 2) * Math.PI) + r * 0.095;
      const spread = 2.6 + r * 0.16;
      positions[i3] = Math.cos(branch) * r + (rand(i * 2.13) - 0.5) * spread;
      positions[i3 + 1] = (rand(i * 3.17) - 0.5) * (1.8 + (1 - frac) * 5.2);
      positions[i3 + 2] = Math.sin(branch) * r + (rand(i * 4.71) - 0.5) * spread;
      const mixed = cCore.clone().lerp(i % 6 === 0 ? cDust : cArm, frac);
      colors[i3] = mixed.r; colors[i3 + 1] = mixed.g; colors[i3 + 2] = mixed.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 1.45,
      map: starSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(3.1, 64, 48), new THREE.MeshBasicMaterial({ color: 0xffe4ad }));
    scene.add(coreMesh);

    const loader = new THREE.TextureLoader();
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const nodes = [];

    planets.forEach((p) => {
      const group = new THREE.Group();
      group.rotation.x = p.inclination;
      scene.add(group);

      const fallback = fallbackTexture(p.archetype, p.seed);
      const mat = p.archetype.emissive
        ? new THREE.MeshBasicMaterial({ map: fallback })
        : new THREE.MeshStandardMaterial({ map: fallback, roughness: 0.78, metalness: 0.05 });

      const mesh = new THREE.Mesh(new THREE.SphereGeometry(p.size, 96, 64), mat);
      mesh.rotation.z = p.tilt;
      mesh.userData = { key: p.key, title: p.title || '未命名的记忆', archetype: p.archetype.name };
      group.add(mesh);

      let cloudMesh = null;
      if (p.archetype.clouds) {
        cloudMesh = new THREE.Mesh(
          new THREE.SphereGeometry(p.size * 1.018, 72, 48),
          new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.34, depthWrite: false, roughness: 1, blending: THREE.NormalBlending }),
        );
        mesh.add(cloudMesh);
      }

      if (!p.archetype.emissive) {
        const rim = new THREE.Mesh(new THREE.SphereGeometry(p.size * 1.035, 48, 36), createRimGlowMaterial(p.archetype.rim));
        mesh.add(rim);
      }

      if (p.archetype.ring) {
        const ringGeo = new THREE.RingGeometry(p.size * 1.38, p.size * 2.25, 96);
        const ringMat = new THREE.MeshBasicMaterial({ color: 0xd8c7a6, side: THREE.DoubleSide, transparent: true, opacity: 0.68, depthWrite: false });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2 - 0.25;
        mesh.add(ring);
        if (p.archetype.ringUrl) {
          loadTextureSafe(loader, p.archetype.ringUrl, null, false, maxAnisotropy).then((ringTex) => {
            if (ringTex) {
              ringMat.map = ringTex;
              ringMat.alphaMap = ringTex;
              ringMat.needsUpdate = true;
            }
          });
        }
      }

      loadTextureSafe(loader, p.archetype.mapUrl, fallback, true, maxAnisotropy).then((tex) => {
        if (tex !== fallback) { mat.map = tex; mat.needsUpdate = true; }
      });
      if (p.archetype.bumpUrl && !p.archetype.emissive) {
        loadTextureSafe(loader, p.archetype.bumpUrl, null, false, maxAnisotropy).then((bump) => {
          if (bump) { mat.bumpMap = bump; mat.bumpScale = 0.08; mat.needsUpdate = true; }
        });
      }
      if (cloudMesh && p.archetype.cloudUrl) {
        loadTextureSafe(loader, p.archetype.cloudUrl, null, false, maxAnisotropy).then((cTex) => {
          if (cTex) { cloudMesh.material.alphaMap = cTex; cloudMesh.material.needsUpdate = true; }
        });
      }

      nodes.push({ data: p, mesh, cloudMesh, mat });
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPoint = new THREE.Vector3();

    let dragging = false;
    let moved = false;
    let lx = 0;
    let ly = 0;

    const pickPlanet = (clientX, clientY) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(nodes.map((n) => n.mesh), false);
      return hits[0]?.object || null;
    };

    const onDown = (e) => {
      dragging = true;
      moved = false;
      lx = e.clientX;
      ly = e.clientY;
    };

    const onMove = (e) => {
      const st = cameraStateRef.current;
      if (!dragging) {
        const hit = pickPlanet(e.clientX, e.clientY);
        if (hit) {
          st.hoveredKey = hit.userData.key;
          setHoverInfo({ x: e.clientX, y: e.clientY, title: hit.userData.title, archetype: hit.userData.archetype });
        } else {
          st.hoveredKey = null;
          setHoverInfo(null);
        }
        return;
      }
      const dx = e.clientX - lx;
      const dy = e.clientY - ly;
      if (Math.hypot(dx, dy) > 4) moved = true;
      st.theta -= dx * 0.0052;
      st.phi = clamp(st.phi - dy * 0.0052, 0.18, Math.PI - 0.18);
      lx = e.clientX;
      ly = e.clientY;
    };

    const onUp = (e) => {
      if (!dragging) return;
      dragging = false;
      if (moved) return;
      const hit = pickPlanet(e.clientX, e.clientY);
      if (hit?.userData?.key) setSelected(hit.userData.key);
    };

    // 滚轮缩放以“鼠标指向的星球或光标所在星盘位置”为锚点，不再强拉回中心
    const onWheel = (e) => {
      e.preventDefault();
      const st = cameraStateRef.current;
      const hit = pickPlanet(e.clientX, e.clientY);
      if (hit) {
        st.hoveredKey = hit.userData.key;
        st.desiredTarget.copy(hit.position);
      } else if (!st.selectedKey) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
          st.cursorAnchor.copy(hitPoint).clampLength(0, 58);
          st.desiredTarget.lerp(st.cursorAnchor, 0.55);
        }
      }
      st.targetRadius = clamp(st.targetRadius * (e.deltaY > 0 ? 1.14 : 0.86), 3.4, 130);
      setZoomPct(Math.round((46 / st.targetRadius) * 100));
    };

    const onResize = () => {
      const nw = el.clientWidth || window.innerWidth;
      const nh = Math.max(el.clientHeight || window.innerHeight, 1);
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
    let last = performance.now();
    let elapsed = 0;

    const animate = (ts) => {
      const dt = Math.min((ts - last) / 1000, 0.05);
      last = ts;
      elapsed += dt;

      stars.rotation.y += dt * 0.018;
      nebula.material.uniforms.uTime.value = elapsed;
      coreMesh.rotation.y += dt * 0.1;

      const st = cameraStateRef.current;
      let trackPos = null;

      nodes.forEach(({ data, mesh, cloudMesh, mat }) => {
        const ang = data.angle + elapsed * data.orbitSpeed;
        mesh.position.set(Math.cos(ang) * data.orbitRadius, 0, Math.sin(ang) * data.orbitRadius);
        mesh.rotation.y += dt * data.spinSpeed;
        if (cloudMesh) cloudMesh.rotation.y += dt * (data.spinSpeed * 1.35);

        const dimmed = st.moodFilter !== 'all' && data.mood.key !== st.moodFilter;
        mat.transparent = dimmed;
        mat.opacity = dimmed ? 0.2 : 1;

        if (st.selectedKey === data.key || (!st.selectedKey && st.hoveredKey === data.key && st.targetRadius < 34)) {
          trackPos = mesh.position;
        }
      });

      if (trackPos) {
        st.desiredTarget.copy(trackPos);
      }

      st.target.lerp(st.desiredTarget, 0.14);
      st.radius += (st.targetRadius - st.radius) * 0.14;
      if (!dragging && !st.selectedKey) st.theta += dt * 0.018;

      const rightOffset = st.selectedKey ? st.radius * 0.24 : 0;
      camera.position.set(
        st.target.x + st.radius * Math.sin(st.phi) * Math.sin(st.theta) + rightOffset,
        st.target.y + st.radius * Math.cos(st.phi),
        st.target.z + st.radius * Math.sin(st.phi) * Math.cos(st.theta),
      );
      camera.lookAt(st.target);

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
      starSprite.dispose();
      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => {
            Object.keys(material).forEach((key) => {
              const value = material[key];
              if (value && value.isTexture) value.dispose();
            });
            material.dispose();
          });
        }
      });
      renderer.dispose();
    };
  }, [planets]);

  const goList = () => {
    try { sessionStorage.setItem('memory_galaxy_dismissed', '1'); } catch {}
    if (onExitToHome) onExitToHome();
    else navigate('/');
  };

  return (
    <>
      <style>{CSS}</style>
      <main className="universe">
        <div ref={mountRef} className="u-mount" />

        {hoverInfo && !selectedPlanet && (
          <div className="u-hover" style={{ left: hoverInfo.x, top: hoverInfo.y }}>
            {hoverInfo.archetype} · {hoverInfo.title}
          </div>
        )}

        <header className="u-head">
          <div>
            <div className="u-kicker">THE UNIVERSE WITHIN · THREE.JS</div>
            <h1 className="u-title">内心宇宙</h1>
            <p className="u-sub">鼠标滑到哪就锁定哪颗星球，滚轮放大，点击飞跃阅读。</p>
          </div>
          <div className="u-switch">
            <button type="button" className="is-active"><Orbit size={14} /> 内心宇宙</button>
            <button type="button" onClick={goList}><ArrowLeft size={14} /> 返回 Blog</button>
          </div>
        </header>

        <div className="u-filters">
          <button type="button" className={`u-chip ${moodFilter === 'all' ? 'is-active' : ''}`} onClick={() => setMoodFilter('all')}>全部</button>
          {PALETTES.map((p) => (
            <button key={p.key} type="button" className={`u-chip ${moodFilter === p.key ? 'is-active' : ''}`} onClick={() => setMoodFilter((prev) => (prev === p.key ? 'all' : p.key))}>
              <i style={{ background: p.color }} />{p.label}
            </button>
          ))}
        </div>

        <div className="u-count">{planets.length} PLANETS · CURSOR ANCHOR 3D</div>

        <div className="u-zoom">
          <button aria-label="缩小" onClick={() => { const st = cameraStateRef.current; st.targetRadius = clamp(st.targetRadius * 1.25, 3.4, 130); setZoomPct(Math.round((46 / st.targetRadius) * 100)); }}><ZoomOut size={16} /></button>
          <span>{zoomPct}%</span>
          <button aria-label="放大" onClick={() => { const st = cameraStateRef.current; st.targetRadius = clamp(st.targetRadius * 0.78, 3.4, 130); setZoomPct(Math.round((46 / st.targetRadius) * 100)); }}><ZoomIn size={16} /></button>
        </div>

        {selectedPlanet && (
          <div className="u-overlay">
            <aside className="u-panel">
              <button className="u-close" onClick={() => setSelected(null)} aria-label="关闭"><X size={18} /></button>
              <div className="u-mood" style={{ color: selectedPlanet.mood.color }}>● {selectedPlanet.archetype.name} · {selectedPlanet.mood.label}情绪</div>
              <h2>{selectedPlanet.title || '未命名的记忆'}</h2>
              <div className="u-date">{dateOf(selectedPlanet)}</div>
              <div className="u-excerpt">{selectedPlanet.excerpt || String(selectedPlanet.body || '').replace(/<[^>]*>/g, ' ').slice(0, 560)}</div>
              <div className="u-objects">
                {selectedPlanet.objects.map((o) => <span className="u-object" key={o.name}>{o.icon} {o.name}</span>)}
              </div>
              <a className="u-read" href={`/post/${entryKey(selectedPlanet)}`} onClick={(e) => { e.preventDefault(); navigate(`/post/${entryKey(selectedPlanet)}`); }}>
                <BookOpen size={15} /> 阅读这段记忆 <ArrowUpRight size={15} />
              </a>
            </aside>
          </div>
        )}
      </main>
    </>
  );
}
