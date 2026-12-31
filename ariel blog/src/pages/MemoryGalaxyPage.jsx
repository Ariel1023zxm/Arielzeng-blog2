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

// 可在 public/textures/ 放入对应高清等距圆柱贴图；缺失时自动回退到程序纹理
const ARCHETYPES = [
  { id: 'sun', name: '恒星', color: '#f6be62', rim: '#ff9d2e', ring: false, emissive: true, mapUrl: '/textures/sun.jpg' },
  { id: 'earth', name: '类地星', color: '#4c94d6', rim: '#6ec4ff', ring: false, clouds: true, mapUrl: '/textures/earth.jpg', bumpUrl: '/textures/earth_bump.jpg', cloudUrl: '/textures/earth_clouds.png' },
  { id: 'moon', name: '岩质月', color: '#b4bcc6', rim: '#d4dce6', ring: false, mapUrl: '/textures/moon.jpg', bumpUrl: '/textures/moon_bump.jpg' },
  { id: 'mars', name: '赤铁星', color: '#cf714e', rim: '#f08a62', ring: false, mapUrl: '/textures/mars.jpg', bumpUrl: '/textures/mars_bump.jpg' },
  { id: 'jupiter', name: '气态巨星', color: '#d4a678', rim: '#edd0ad', ring: false, mapUrl: '/textures/jupiter.jpg' },
  { id: 'saturn', name: '环系星', color: '#dcc394', rim: '#f5e4be', ring: true, mapUrl: '/textures/saturn.jpg', ringUrl: '/textures/saturn_ring.png' },
  { id: 'neptune', name: '冰巨星', color: '#4f89dc', rim: '#7cc2ff', ring: false, mapUrl: '/textures/neptune.jpg' },
];

const PALETTES = [
  { key: 'bright', label: '明亮', color: '#e5b869', tint: 'rgba(229,184,105,.24)', words: ['开心', '快乐', '高兴', '幸福', '惊喜', '兴奋', '喜欢', '爱', 'bright', 'joy', 'happy'] },
  { key: 'calm', label: '平静', color: '#6ba4c9', tint: 'rgba(107,164,201,.22)', words: ['平静', '安静', '散步', '温柔', '治愈', '生活', '日常', '自然', 'calm', 'quiet'] },
  { key: 'low', label: '低潮', color: '#5c7ec4', tint: 'rgba(92,126,196,.24)', words: ['难过', '失落', '孤独', '忧郁', '遗憾', '疲惫', '焦虑', '伤心', 'sad', 'blue'] },
  { key: 'edge', label: '有棱角', color: '#c8725a', tint: 'rgba(200,114,90,.24)', words: ['生气', '愤怒', '吐槽', '烦', '崩溃', '不满', '反思', '争论', 'angry'] },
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

// 贴图回退生成器（外部贴图未放齐时保证不黑屏）
function fallbackTexture(arch, seed) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = arch.color;
  ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 180; i += 1) {
    const x = rand(seed + i * 3.1) * c.width;
    const y = rand(seed + i * 7.7) * c.height;
    const r = 6 + rand(seed + i * 11.3) * 28;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(8,14,26,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.6, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function loadTextureSafe(loader, url, fallback) {
  if (!url || typeof window === 'undefined') return fallback;
  return new Promise((resolve) => {
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        resolve(tex);
      },
      undefined,
      () => resolve(fallback),
    );
  });
}

// 菲涅尔大气层材质（无方形画布裁边）
function createAtmosphereMaterial(hexColor) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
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
        float rim = pow(clamp(1.0 + dot(vNormal, vViewDir), 0.0, 1.0), 3.2);
        gl_FragColor = vec4(uColor, rim * 0.65);
      }
    `,
  });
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
    lockedKey: null,
  });

  const [entries, setEntries] = useState([]);
  const [selected, setSelected] = useState(null);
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

  // 选中星球时，把相机目标切到该星球并拉近到半屏体量
  useEffect(() => {
    const st = cameraStateRef.current;
    if (!selectedPlanet) {
      st.lockedKey = null;
      st.desiredTarget.set(0, 0, 0);
      st.targetRadius = 46;
      return;
    }
    st.lockedKey = selectedPlanet.key;
    st.targetRadius = selectedPlanet.size * 3.1;
    setZoomPct(Math.round((46 / st.targetRadius) * 100));
  }, [selectedPlanet]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return undefined;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, (el.clientWidth || window.innerWidth) / Math.max(el.clientHeight || window.innerHeight, 1), 0.1, 900);

    // 主光源 + 补光
    const sunLight = new THREE.PointLight(0xfff1d4, 420, 320, 1.2);
    scene.add(sunLight);
    scene.add(new THREE.AmbientLight(0x304260, 0.75));

    // 深空星尘粒子（更柔和的旋臂分布）
    const starCount = 5500;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const cCore = new THREE.Color('#ffdca8');
    const cArm = new THREE.Color('#6ca2f0');
    const cDust = new THREE.Color('#9e74d4');
    for (let i = 0; i < starCount; i += 1) {
      const i3 = i * 3;
      const frac = Math.pow(rand(i * 1.37), 0.65);
      const r = 3 + frac * 95;
      const branch = ((i % 2) * Math.PI) + r * 0.095;
      const spread = 2.4 + r * 0.16;
      positions[i3] = Math.cos(branch) * r + (rand(i * 2.13) - 0.5) * spread;
      positions[i3 + 1] = (rand(i * 3.17) - 0.5) * (1.6 + (1 - frac) * 5.0);
      positions[i3 + 2] = Math.sin(branch) * r + (rand(i * 4.71) - 0.5) * spread;
      const mixed = cCore.clone().lerp(i % 6 === 0 ? cDust : cArm, frac);
      colors[i3] = mixed.r; colors[i3 + 1] = mixed.g; colors[i3 + 2] = mixed.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({ size: 0.75, vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // 中心恒星
    const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(3.2, 64, 48), new THREE.MeshBasicMaterial({ color: 0xffe4ad }));
    scene.add(coreMesh);

    const loader = new THREE.TextureLoader();
    const nodes = [];

    planets.forEach((p) => {
      const group = new THREE.Group();
      group.rotation.x = p.inclination;
      scene.add(group);

      const fallback = fallbackTexture(p.archetype, p.seed);
      const mat = p.archetype.emissive
        ? new THREE.MeshBasicMaterial({ map: fallback })
        : new THREE.MeshStandardMaterial({ map: fallback, roughness: 0.78, metalness: 0.05 });

      const mesh = new THREE.Mesh(new THREE.SphereGeometry(p.size, 64, 48), mat);
      mesh.rotation.z = p.tilt;
      mesh.userData = { key: p.key };
      group.add(mesh);

      let cloudMesh = null;
      if (p.archetype.clouds) {
        cloudMesh = new THREE.Mesh(
          new THREE.SphereGeometry(p.size * 1.022, 48, 36),
          new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.55, depthWrite: false }),
        );
        mesh.add(cloudMesh);
      }

      if (!p.archetype.emissive) {
        const atmo = new THREE.Mesh(new THREE.SphereGeometry(p.size * 1.08, 48, 36), createAtmosphereMaterial(p.archetype.rim));
        mesh.add(atmo);
      }

      if (p.archetype.ring) {
        const ringGeo = new THREE.RingGeometry(p.size * 1.38, p.size * 2.25, 96);
        const ringMat = new THREE.MeshBasicMaterial({ color: p.archetype.rim, side: THREE.DoubleSide, transparent: true, opacity: 0.55 });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2 - 0.25;
        mesh.add(ring);
      }

      // 异步替换高清贴图（若 public/textures/ 存在）
      loadTextureSafe(loader, p.archetype.mapUrl, fallback).then((tex) => {
        if (tex !== fallback) { mat.map = tex; mat.needsUpdate = true; }
      });
      if (p.archetype.bumpUrl && !p.archetype.emissive) {
        loadTextureSafe(loader, p.archetype.bumpUrl, null).then((bump) => {
          if (bump) { mat.bumpMap = bump; mat.bumpScale = 0.08; mat.needsUpdate = true; }
        });
      }
      if (cloudMesh && p.archetype.cloudUrl) {
        loadTextureSafe(loader, p.archetype.cloudUrl, null).then((cTex) => {
          if (cTex) { cloudMesh.material.map = cTex; cloudMesh.material.needsUpdate = true; }
        });
      }

      nodes.push({ data: p, mesh, cloudMesh, mat });
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragging = false;
    let moved = false;
    let lx = 0;
    let ly = 0;

    const onDown = (e) => { dragging = true; moved = false; lx = e.clientX; ly = e.clientY; };
    const onMove = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      if (!dragging) {
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(nodes.map((n) => n.mesh), false);
        cameraStateRef.current.lockedKey = hits[0]?.object?.userData?.key || null;
        return;
      }
      const dx = e.clientX - lx; const dy = e.clientY - ly;
      if (Math.hypot(dx, dy) > 4) moved = true;
      cameraStateRef.current.theta -= dx * 0.0055;
      cameraStateRef.current.phi = clamp(cameraStateRef.current.phi - dy * 0.0055, 0.18, Math.PI - 0.18);
      lx = e.clientX; ly = e.clientY;
    };
    const onUp = (e) => {
      if (!dragging) return;
      dragging = false;
      if (moved) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(nodes.map((n) => n.mesh), false);
      if (hits[0]?.object?.userData?.key) setSelected(hits[0].object.userData.key);
    };
    const onWheel = (e) => {
      e.preventDefault();
      const st = cameraStateRef.current;
      st.targetRadius = clamp(st.targetRadius * (e.deltaY > 0 ? 1.15 : 0.85), 3.2, 130);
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

      stars.rotation.y += dt * 0.02;
      coreMesh.rotation.y += dt * 0.1;

      let lockedPos = null;
      nodes.forEach(({ data, mesh, cloudMesh, mat }) => {
        const ang = data.angle + elapsed * data.orbitSpeed;
        mesh.position.set(Math.cos(ang) * data.orbitRadius, 0, Math.sin(ang) * data.orbitRadius);
        mesh.rotation.y += dt * data.spinSpeed;
        if (cloudMesh) cloudMesh.rotation.y += dt * (data.spinSpeed * 1.35);

        const dimmed = moodFilter !== 'all' && data.mood.key !== moodFilter;
        mat.transparent = dimmed;
        mat.opacity = dimmed ? 0.2 : 1;

        if (cameraStateRef.current.lockedKey === data.key) {
          lockedPos = mesh.position.clone();
        }
      });

      const st = cameraStateRef.current;
      if (lockedPos) st.desiredTarget.copy(lockedPos);
      else if (!selected) st.desiredTarget.set(0, 0, 0);

      st.target.lerp(st.desiredTarget, 0.1);
      st.radius += (st.targetRadius - st.radius) * 0.1;
      if (!dragging && !selected) st.theta += dt * 0.025;

      // 打开详情时略微把镜头往左推，给右侧半透明文章留出空间
      const rightOffset = selected ? st.radius * 0.24 : 0;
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
      renderer.dispose();
    };
  }, [planets, moodFilter, selected]);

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

        <header className="u-head">
          <div>
            <div className="u-kicker">THE UNIVERSE WITHIN · THREE.JS</div>
            <h1 className="u-title">内心宇宙</h1>
            <p className="u-sub">悬停锁定星球滚轮放大，点击直接飞跃进入特写。</p>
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

        <div className="u-count">{planets.length} PLANETS · THREE.JS PBR</div>

        <div className="u-zoom">
          <button aria-label="缩小" onClick={() => { const st = cameraStateRef.current; st.targetRadius = clamp(st.targetRadius * 1.25, 3.2, 130); setZoomPct(Math.round((46 / st.targetRadius) * 100)); }}><ZoomOut size={16} /></button>
          <span>{zoomPct}%</span>
          <button aria-label="放大" onClick={() => { const st = cameraStateRef.current; st.targetRadius = clamp(st.targetRadius * 0.78, 3.2, 130); setZoomPct(Math.round((46 / st.targetRadius) * 100)); }}><ZoomIn size={16} /></button>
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
