import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, BookOpen, LocateFixed, Orbit, X, ZoomIn, ZoomOut } from 'lucide-react';
import * as THREE from 'three';
import { entryKey, fetchPublicEntries } from '../lib/data';
import { createInitialSelfStarPosition, generateMemoryPositions } from '../lib/universeLayout';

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
  { id: 'earth', name: '类地星', color: '#4c94d6', rim: '#78c8ff', ring: false, clouds: true, mapUrl: '/textures/earth.jpg', bumpUrl: '/textures/earth_bump.jpg', cloudUrl: '/textures/earth_clouds.png' },
  { id: 'moon', name: '岩质月', color: '#b4bcc6', rim: '#dce4ee', ring: false, mapUrl: '/textures/moon.jpg', bumpUrl: '/textures/moon_bump.jpg' },
  { id: 'mars', name: '赤铁星', color: '#cf714e', rim: '#f2936d', ring: false, mapUrl: '/textures/mars.jpg', bumpUrl: '/textures/mars_bump.jpg' },
  { id: 'jupiter', name: '气态巨星', color: '#d4a678', rim: '#f0d6b4', ring: false, mapUrl: '/textures/jupiter.jpg' },
  { id: 'saturn', name: '环系星', color: '#dcc394', rim: '#f7e8c8', ring: true, mapUrl: '/textures/saturn.jpg', ringUrl: '/textures/saturn_ring.png' },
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
  const objects = objectsOf(e);
  const has = (...words) => words.some((w) => t.includes(w));
  let base;
  if (has('海', '海边', '海洋', '湖', '河', '雨', '雪')) base = ['#276b91', '#79c9d8'];
  else if (has('森林', '树', '花', '草地', '植物')) base = ['#315f50', '#9acb8c'];
  else if (has('山', '岩石', '沙漠', '旅行')) base = ['#80634e', '#d2a77b'];
  else if (has('城市', '建筑', '街道', '房间')) base = ['#555d79', '#b5a8d8'];
  else if (has('音乐', '歌', '梦', '星空')) base = ['#433b83', '#a79be9'];
  else base = ['#385b82', '#91b5d7'];
  const hue = rand(seed + 71) * 0.16 - 0.08;
  const a = new THREE.Color(base[0]);
  const b = new THREE.Color(base[1]);
  a.offsetHSL(hue, (rand(seed + 73) - 0.5) * 0.12, (rand(seed + 79) - 0.5) * 0.08);
  b.offsetHSL(hue, (rand(seed + 83) - 0.5) * 0.16, (rand(seed + 89) - 0.5) * 0.1);
  const color = `#${a.getHexString()}`;
  const rim = `#${b.getHexString()}`;
  return {
    id: `memory-${objects[0]?.name || 'world'}`,
    name: objects.slice(0, 2).map((o) => o.name).join(' · ') || '记忆星球',
    color, rim, ring: rand(seed + 97) > 0.78,
    clouds: has('海', '天空', '云', '雨', '雾', '梦'),
    emissive: mood.key === 'bright',
    mapUrl: null, bumpUrl: null, cloudUrl: null,
  };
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

function seedPlanets(entries, positions) {
  return entries.map((e, i) => {
    const h = hash(e?.id ?? e?.slug ?? e?.title ?? i);
    const mood = moodOf(e);
    const archetype = archetypeOf(e, mood, h);
    const key = String(e?.id ?? e?.slug ?? e?.title ?? i);
    const position = positions.get(key) || { x: (rand(h + 17) - 0.5) * 80, y: (rand(h + 19) - 0.5) * 45, z: (rand(h + 23) - 0.5) * 80 };
    const size = (archetype.id === 'sun' ? 2.4 : archetype.id === 'jupiter' ? 2.05 : 1.55) + rand(h + 23) * 0.55;
    return {
      ...e, key, mood, archetype, objects: objectsOf(e),
      position: { x: position.x, y: position.y, z: position.z },
      size, spinSpeed: 0.22 + rand(h + 43) * 0.35,
      tilt: (rand(h + 59) - 0.5) * 0.45, seed: h,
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

// 有机地表程序化纹理：多尺度噪声 + 内容主题色，避免规则横带和油彩涂抹感
function makeNoiseGrid(cols, rows, seed) {
  const values = new Float32Array((cols + 1) * (rows + 1));
  for (let y = 0; y <= rows; y += 1) {
    for (let x = 0; x <= cols; x += 1) {
      values[y * (cols + 1) + x] = rand(x * 127.1 + y * 311.7 + seed);
    }
  }
  return { cols, rows, values };
}

function sampleNoise(grid, u, v) {
  const x = clamp(u, 0, 0.999999) * grid.cols;
  const y = clamp(v, 0, 0.999999) * grid.rows;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx0 = x - ix;
  const fy0 = y - iy;
  const fade = (n) => n * n * (3 - 2 * n);
  const fx = fade(fx0);
  const fy = fade(fy0);
  const stride = grid.cols + 1;
  const a = grid.values[iy * stride + ix];
  const b = grid.values[iy * stride + ix + 1];
  const c = grid.values[(iy + 1) * stride + ix];
  const d = grid.values[(iy + 1) * stride + ix + 1];
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(a, b, fx),
    THREE.MathUtils.lerp(c, d, fx),
    fy,
  );
}
function fallbackTexture(arch, seed) {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const image = ctx.createImageData(width, height);
  const bumpImage = ctx.createImageData(width, height);
  const base = new THREE.Color(arch.color);
  const highlight = new THREE.Color(arch.rim);
  const deep = base.clone().multiplyScalar(0.42);
  const baseSrgb = base.clone().convertLinearToSRGB();
  const highSrgb = highlight.clone().convertLinearToSRGB();
  const deepSrgb = deep.clone().convertLinearToSRGB();

  // 先计算低频地形，再叠加细节；避免每颗星球都出现相同的横向条纹
  const phaseX = rand(seed + 301) * 20;
  const phaseY = rand(seed + 307) * 20;
  const terrainScale = 5.2 + rand(seed + 313) * 3.4;
  const detailScale = 17 + rand(seed + 317) * 8;
  const landThreshold = 0.47 + rand(seed + 331) * 0.08;
  const isWaterWorld = /海|水域|湖|河/.test(arch.name || '');
  const isForestWorld = /树木|草地|花朵/.test(arch.name || '');
  const isRockWorld = /山峦|岩石/.test(arch.name || '');
  const warpGridX = makeNoiseGrid(48, 24, seed + 11);
  const warpGridY = makeNoiseGrid(48, 24, seed + 29);
  const terrainGrid = makeNoiseGrid(96, 48, seed + 47);
  const detailGrid = makeNoiseGrid(192, 96, seed + 71);
  const microGrid = makeNoiseGrid(256, 128, seed + 97);

  for (let y = 0; y < height; y += 1) {
    const v = y / height;
    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const warpX = sampleNoise(warpGridX, u, v) - 0.5;
      const warpY = sampleNoise(warpGridY, u, v) - 0.5;
      const nx = u * (terrainScale / 5.2) + warpX * 0.12 + phaseX * 0.002;
      const ny = v * (terrainScale / 5.2) + warpY * 0.1 + phaseY * 0.002;
      const broad = sampleNoise(terrainGrid, nx, ny);
      const detail = sampleNoise(detailGrid, u + warpX * 0.08, v + warpY * 0.08);
      const micro = sampleNoise(microGrid, u, v);
      const heightValue = broad * 0.72 + detail * 0.22 + micro * 0.06;
      const ridge = Math.max(0, 1 - Math.abs(heightValue - landThreshold) * 15);
      const continent = THREE.MathUtils.smoothstep(heightValue, landThreshold - 0.055, landThreshold + 0.075);

      let low = deepSrgb;
      let high = baseSrgb;
      if (isWaterWorld) {
        low = new THREE.Color('#092b49').convertLinearToSRGB();
        high = new THREE.Color('#3c9bb0').convertLinearToSRGB();
      } else if (isForestWorld) {
        low = new THREE.Color('#173c35').convertLinearToSRGB();
        high = new THREE.Color('#82a96b').convertLinearToSRGB();
      } else if (isRockWorld) {
        low = new THREE.Color('#493d38').convertLinearToSRGB();
        high = new THREE.Color('#c49a73').convertLinearToSRGB();
      }

      const blend = isWaterWorld ? continent * 0.34 : continent;
      const tint = new THREE.Color().copy(low).lerp(high, THREE.MathUtils.clamp(blend * 0.82 + detail * 0.18, 0, 1));
      const shade = 0.78 + broad * 0.34 + detail * 0.12 + ridge * 0.08;
      const grain = (micro - 0.5) * 0.045;
      const idx = (y * width + x) * 4;
      image.data[idx] = Math.round(THREE.MathUtils.clamp(tint.r * shade + grain, 0, 1) * 255);
      image.data[idx + 1] = Math.round(THREE.MathUtils.clamp(tint.g * shade + grain, 0, 1) * 255);
      image.data[idx + 2] = Math.round(THREE.MathUtils.clamp(tint.b * shade + grain, 0, 1) * 255);
      image.data[idx + 3] = 255;
      const bump = Math.round(THREE.MathUtils.clamp((heightValue - 0.28) * 1.8, 0, 1) * 255);
      bumpImage.data[idx] = bump;
      bumpImage.data[idx + 1] = bump;
      bumpImage.data[idx + 2] = bump;
      bumpImage.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  // 少量细小云雾/地表纹理，不使用大块笔刷状色斑
  const haze = ctx.createLinearGradient(0, 0, width, height);
  haze.addColorStop(0, 'rgba(255,255,255,0.025)');
  haze.addColorStop(0.5, 'rgba(255,255,255,0)');
  haze.addColorStop(1, 'rgba(8,18,34,0.07)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpContext = bumpCanvas.getContext('2d');
  bumpContext.putImageData(bumpImage, 0, 0);
  const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
  bumpTexture.wrapS = THREE.RepeatWrapping;
  bumpTexture.wrapT = THREE.ClampToEdgeWrapping;
  bumpTexture.anisotropy = 8;
  bumpTexture.minFilter = THREE.LinearMipmapLinearFilter;
  bumpTexture.magFilter = THREE.LinearFilter;
  tex.userData.bumpMap = bumpTexture;
  return tex;
}
function loadTextureSafe(loader, url, fallback) {
  if (!url || typeof window === 'undefined') return Promise.resolve(fallback);
  return new Promise((resolve) => {
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        resolve(tex);
      },
      undefined,
      () => resolve(fallback),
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


function makeSelfStarTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 1024, 512);
  bg.addColorStop(0, '#07134f'); bg.addColorStop(.35, '#202078');
  bg.addColorStop(.68, '#075b83'); bg.addColorStop(1, '#24105b');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1024, 512);
  const bands = [
    ['rgba(60,190,255,.62)', 120, 90, 1.7], ['rgba(153,104,255,.52)', 340, 150, -1.1],
    ['rgba(105,244,231,.42)', 570, 80, 2.4], ['rgba(255,164,218,.28)', 810, 160, -1.8],
  ];
  bands.forEach(([color, x, y, phase], i) => {
    ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = 24 - i * 3;
    ctx.shadowColor = color; ctx.shadowBlur = 30;
    for (let px = -80; px <= 1100; px += 8) {
      const py = y + Math.sin(px * .009 + phase) * (38 + i * 8) + Math.sin(px * .021 + phase * 2) * 14;
      if (px === -80) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  });
  ctx.shadowBlur = 0;
  for (let i = 0; i < 180; i += 1) {
    const x = rand(i * 17 + 4) * 1024, y = rand(i * 19 + 9) * 512;
    ctx.fillStyle = `rgba(210,240,255,${.08 + rand(i * 23) * .28})`;
    ctx.beginPath(); ctx.arc(x, y, .5 + rand(i * 29) * 1.6, 0, Math.PI * 2); ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createSelfStar(segments = 56) {
  const group = new THREE.Group();
  const texture = makeSelfStarTexture();
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(5.2, segments, Math.max(24, Math.floor(segments * .7))),
    new THREE.MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: new THREE.Color('#627cff'), emissiveIntensity: .62, roughness: .58, metalness: .12 }),
  );
  core.rotation.z = -.22;
  group.add(core);
  const rim = new THREE.Mesh(new THREE.SphereGeometry(5.34, segments, 40), createRimGlowMaterial('#6edcff'));
  group.add(rim);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(7.1, 48, 32), new THREE.MeshBasicMaterial({ color: '#355dff', transparent: true, opacity: .075, side: THREE.BackSide, depthWrite: false }));
  group.add(halo);
  const ribbons = [];
  const ribbonColors = ['#75eaff', '#9a7cff', '#c0f5ff', '#e6a6ff', '#4db8ff', '#b6fff0'];
  ribbonColors.forEach((color, i) => {
    const points = [];
    const phase = i * 1.07 + .35;
    const tilt = (i - 2.5) * .29;
    for (let j = 0; j <= 100; j += 1) {
      const t = j / 100 * Math.PI * 2;
      const radius = 6.5 + Math.sin(t * (1.4 + i * .08) + phase) * (.65 + (i % 3) * .25);
      const x = Math.cos(t + phase) * radius * (1.05 + (i % 2) * .12);
      const y = Math.sin(t * (1.1 + i * .04) + phase) * (4.8 + (i % 3) * .7);
      const z = Math.sin(t + phase * .7) * (3.5 + (i % 2) * 1.4);
      points.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, i % 2 ? .055 : .085, 5, false), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .72, blending: THREE.AdditiveBlending, depthWrite: false }));
    line.rotation.set(tilt, phase * .24, phase * .13);
    group.add(line); ribbons.push(line);
  });
  const crystals = [];
  ['#8cecff', '#b99aff', '#f1b9e8', '#8dfff0', '#d8eaff'].forEach((color, i) => {
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(.32 + (i % 3) * .1, 0), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .65, metalness: .2, roughness: .3 }));
    const a = i * 2.37 + .4;
    mesh.position.set(Math.cos(a) * (7.2 + (i % 2)), Math.sin(a * 1.3) * 6.3, Math.sin(a) * 5.4);
    mesh.userData.floatPhase = a;
    mesh.userData.baseY = mesh.position.y;
    group.add(mesh); crystals.push(mesh);
  });
  return { group, core, ribbons, halo, crystals, texture };
}

function calculateUniverseFraming(planets, selfPosition) {
  const points = [new THREE.Vector3(selfPosition.x, selfPosition.y, selfPosition.z), ...planets.map((planet) => new THREE.Vector3(planet.position.x, planet.position.y, planet.position.z))];
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  points.forEach((point) => { min.min(point); max.max(point); });
  const center = min.clone().add(max).multiplyScalar(.5);
  const maxDistance = Math.max(...points.map((point) => point.distanceTo(center)), 8);
  const radius = clamp(maxDistance / Math.sin(THREE.MathUtils.degToRad(24)) * 1.18, 105, 760);
  return { center, radius };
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
.u-empty-filter{position:absolute;z-index:3;left:50%;top:50%;transform:translate(-50%,-50%);padding:12px 18px;border:1px solid #34465e;border-radius:12px;background:#080e18dd;color:#d3deea;font-size:13px;pointer-events:none}
.u-quality{position:absolute;z-index:4;right:24px;top:112px;display:flex;align-items:center;gap:6px;padding:7px 9px;border:1px solid #263547;border-radius:999px;background:#080e18d9;color:#9eb0c5;font-size:11px;backdrop-filter:blur(8px)}.u-quality select{max-width:112px;border:0;outline:0;background:transparent;color:#e6edf6;font-size:11px}.u-quality option{background:#101a29;color:#fff}
.u-count{position:absolute;z-index:3;left:clamp(20px,4vw,54px);bottom:24px;color:#73869c;font:11px monospace;letter-spacing:.1em}
.u-locate{position:absolute;z-index:3;right:24px;bottom:76px;display:inline-flex;align-items:center;gap:8px;min-height:38px;padding:0 13px;border:1px solid rgba(111,177,226,.38);border-radius:999px;background:rgba(8,18,34,.88);color:#dceeff;font-size:12px;cursor:pointer;backdrop-filter:blur(8px)}.u-locate:hover{background:rgba(22,43,70,.96);border-color:rgba(130,205,255,.7)}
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
  const locatingSelfRef = useRef(false);

  const cameraStateRef = useRef({
    theta: 0.65,
    phi: 0.92,
    radius: 180,
    targetRadius: 180,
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
  const [qualityMode, setQualityMode] = useState('auto');
  const [autoQuality, setAutoQuality] = useState('standard');

  useEffect(() => {
    let alive = true;
    fetchPublicEntries()
      .then((data) => { if (alive) setEntries(Array.isArray(data) ? data : []); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const positions = useMemo(() => generateMemoryPositions(entries), [entries]);
  const planets = useMemo(() => seedPlanets(entries, positions), [entries, positions]);
  const selfPosition = useMemo(() => createInitialSelfStarPosition(), []);
  const universeFraming = useMemo(() => calculateUniverseFraming(planets, selfPosition), [planets, selfPosition]);
  const selectedPlanet = selected ? planets.find((p) => p.key === selected) : null;

  useEffect(() => {
    cameraStateRef.current.moodFilter = moodFilter;
  }, [moodFilter]);

  useEffect(() => {
    const st = cameraStateRef.current;
    if (!selectedPlanet) {
      st.selectedKey = null;
      if (locatingSelfRef.current) {
        locatingSelfRef.current = false;
        return;
      }
      st.desiredTarget.copy(universeFraming.center);
      st.targetRadius = universeFraming.radius;
      setZoomPct(100);
      return;
    }
    st.selectedKey = selectedPlanet.key;
    st.targetRadius = Math.max(selectedPlanet.size * 3.3, 5.5);
    setZoomPct(Math.round((universeFraming.radius / st.targetRadius) * 100));
  }, [selectedPlanet, universeFraming]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return undefined;

    const st = cameraStateRef.current;
    if (!st.selectedKey) { st.desiredTarget.copy(universeFraming.center); st.targetRadius = universeFraming.radius; st.radius = universeFraming.radius; st.target.copy(universeFraming.center); }
    const quality = qualityMode === 'auto' ? autoQuality : qualityMode;
    const qualityConfig = { high: { dpr: 1.75, stars: 4200, segments: 64, antialias: true }, standard: { dpr: 1.35, stars: 2400, segments: 56, antialias: true }, light: { dpr: 1.0, stars: 900, segments: 48, antialias: true } }[quality] || { dpr: 1.35, stars: 2400, segments: 56, antialias: true };
    const renderer = new THREE.WebGLRenderer({ antialias: qualityConfig.antialias, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityConfig.dpr));
    renderer.setSize(el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, (el.clientWidth || window.innerWidth) / Math.max(el.clientHeight || window.innerHeight, 1), 0.1, 2200);

    const sunLight = new THREE.PointLight(0xfff1d4, 420, 340, 1.2);
    scene.add(sunLight);
    scene.add(new THREE.AmbientLight(0x829acb, 1.35));
    scene.add(new THREE.HemisphereLight(0xa9c8ff, 0x26304f, 1.05));
    const fillLight = new THREE.DirectionalLight(0x9bcaff, 1.65); fillLight.position.set(-70, 85, 55); scene.add(fillLight);

    const starSprite = makeStarSpriteTexture();
    const starCount = qualityConfig.stars;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const cCore = new THREE.Color('#d8e6ff');
    const cArm = new THREE.Color('#8daed8');
    const cDust = new THREE.Color('#b29acb');
    const clusterCenters = Array.from({ length: 9 }, (_, j) => {
      const a = rand(j * 19.3 + 5) * Math.PI * 2;
      const z = (rand(j * 23.7 + 8) - 0.5) * 72;
      const radius = 18 + rand(j * 31.1 + 2) * 65;
      return new THREE.Vector3(Math.cos(a) * radius, z, Math.sin(a) * radius);
    });
    for (let i = 0; i < starCount; i += 1) {
      const i3 = i * 3;
      const clustered = rand(i * 1.37 + 2) > 0.28;
      let x; let y; let z;
      if (clustered) {
        const center = clusterCenters[Math.floor(rand(i * 2.19 + 4) * clusterCenters.length)];
        const spread = 3.5 + rand(i * 3.11 + 7) * 10;
        x = center.x + (rand(i * 4.13 + 1) - 0.5) * spread * 2;
        y = center.y + (rand(i * 5.17 + 3) - 0.5) * spread * 1.25;
        z = center.z + (rand(i * 6.71 + 9) - 0.5) * spread * 2;
      } else {
        const radius = 18 + Math.cbrt(rand(i * 7.31 + 11)) * 92;
        const azimuth = rand(i * 8.13 + 13) * Math.PI * 2;
        const vertical = rand(i * 9.17 + 17) * 2 - 1;
        const horizontal = Math.sqrt(1 - vertical * vertical);
        x = Math.cos(azimuth) * horizontal * radius;
        y = vertical * radius * 0.55;
        z = Math.sin(azimuth) * horizontal * radius;
      }
      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;
      const distanceMix = clamp(Math.sqrt(x * x + y * y + z * z) / 115, 0, 1);
      const mixed = cCore.clone().lerp(rand(i * 10.3) > 0.84 ? cDust : cArm, distanceMix * 0.72);
      colors[i3] = mixed.r; colors[i3 + 1] = mixed.g; colors[i3 + 2] = mixed.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.92,
      map: starSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    const selfStar = createSelfStar(qualityConfig.segments);
    selfStar.group.position.set(selfPosition.x, selfPosition.y, selfPosition.z);
    scene.add(selfStar.group);
    const selfLight = new THREE.PointLight(0x6b8cff, 85, 42, 1.7);
    selfLight.position.copy(selfStar.group.position); scene.add(selfLight);

    const loader = new THREE.TextureLoader();
    const nodes = [];

    planets.forEach((p) => {
      const group = new THREE.Group();
      group.rotation.x = (rand(p.seed + 101) - 0.5) * 0.22;
      scene.add(group);

      const fallback = fallbackTexture(p.archetype, p.seed);
      const mat = p.archetype.emissive
        ? new THREE.MeshStandardMaterial({ map: fallback, bumpMap: fallback.userData.bumpMap, bumpScale: 0.035, roughness: 0.82, metalness: 0.015, emissive: new THREE.Color(p.archetype.color), emissiveMap: fallback, emissiveIntensity: 0.24 })
        : new THREE.MeshStandardMaterial({ map: fallback, bumpMap: fallback.userData.bumpMap, bumpScale: 0.045, roughness: 0.82, metalness: 0.01, emissive: new THREE.Color(p.archetype.color), emissiveMap: fallback, emissiveIntensity: 0.34 });

      const mesh = new THREE.Mesh(new THREE.SphereGeometry(p.size, qualityConfig.segments, Math.max(16, Math.floor(qualityConfig.segments * 0.75))), mat);
      mesh.rotation.z = p.tilt;
      mesh.userData = { key: p.key, title: p.title || '未命名的记忆', archetype: p.archetype.name };
      group.add(mesh);

      let cloudMesh = null;
      if (p.archetype.clouds) {
        cloudMesh = new THREE.Mesh(
          new THREE.SphereGeometry(p.size * 1.02, Math.max(20, qualityConfig.segments - 8), Math.max(12, Math.floor(qualityConfig.segments * 0.55))),
          new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.52, depthWrite: false }),
        );
        mesh.add(cloudMesh);
      }

      if (!p.archetype.emissive) {
        const rim = new THREE.Mesh(new THREE.SphereGeometry(p.size * 1.035, Math.max(20, qualityConfig.segments - 8), Math.max(12, Math.floor(qualityConfig.segments * 0.55))), createRimGlowMaterial(p.archetype.rim));
        mesh.add(rim);
      }

      if (p.archetype.ring) {
        const ringGeo = new THREE.RingGeometry(p.size * 1.38, p.size * 2.25, 96);
        const ringMat = new THREE.MeshBasicMaterial({ color: p.archetype.rim, side: THREE.DoubleSide, transparent: true, opacity: 0.52 });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2 - 0.25;
        mesh.add(ring);
      }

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
      st.targetRadius = clamp(st.targetRadius * (e.deltaY > 0 ? 1.14 : 0.86), 3.4, 760);
      setZoomPct(Math.round((universeFraming.radius / st.targetRadius) * 100));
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
    let fpsWindowStart = performance.now();
    let fpsFrames = 0;
    let slowWindows = 0;
    let fastWindows = 0;
    let lastAutoChange = 0;

    const animate = (ts) => {
      const dt = Math.min((ts - last) / 1000, 0.05);
      last = ts;
      elapsed += dt;
      fpsFrames += 1;
      if (qualityMode === 'auto' && ts - fpsWindowStart >= 2200) {
        const fps = fpsFrames * 1000 / (ts - fpsWindowStart);
        if (fps < 28) { slowWindows += 1; fastWindows = 0; }
        else if (fps > 48) { fastWindows += 1; slowWindows = 0; }
        else { slowWindows = 0; fastWindows = 0; }
        if (ts - lastAutoChange > 6500 && slowWindows >= 2 && autoQuality !== 'light') {
          const next = autoQuality === 'high' ? 'standard' : 'light';
          setAutoQuality(next); lastAutoChange = ts; slowWindows = 0;
        } else if (ts - lastAutoChange > 9000 && fastWindows >= 4 && autoQuality !== 'high') {
          const next = autoQuality === 'light' ? 'standard' : 'high';
          setAutoQuality(next); lastAutoChange = ts; fastWindows = 0;
        }
        fpsWindowStart = ts; fpsFrames = 0;
      }

      stars.rotation.y += dt * 0.006;
      selfStar.core.rotation.y += dt * 0.075;
      selfStar.core.rotation.x += dt * 0.018;
      selfStar.halo.material.opacity = 0.065 + (Math.sin(elapsed * 1.15) + 1) * 0.018;
      selfStar.ribbons.forEach((ribbon, i) => {
        ribbon.rotation.y += dt * (i % 2 ? 0.035 : -0.028);
        ribbon.rotation.x += dt * (i % 3 === 0 ? 0.018 : -0.012);
      });
      selfStar.crystals.forEach((crystal, i) => {
        const phase = crystal.userData.floatPhase;
        crystal.position.y = crystal.userData.baseY + Math.sin(elapsed * 0.72 + phase) * 0.48;
        crystal.rotation.x += dt * (0.16 + i * 0.012);
        crystal.rotation.y += dt * (0.2 - i * 0.014);
      });

      const st = cameraStateRef.current;
      let trackPos = null;

      nodes.forEach(({ data, mesh, cloudMesh, mat }) => {
        mesh.position.set(data.position.x, data.position.y, data.position.z);
        mesh.rotation.y += dt * data.spinSpeed;
        if (cloudMesh) cloudMesh.rotation.y += dt * (data.spinSpeed * 1.35);

        const dimmed = st.moodFilter !== 'all' && data.mood.key !== st.moodFilter;
        mesh.visible = !dimmed;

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
      starGeo.dispose(); starMat.dispose();
      const disposedTextures = new Set();
      selfStar.group.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
        materials.forEach((material) => {
          ['map', 'emissiveMap', 'roughnessMap', 'normalMap'].forEach((key) => {
            const texture = material[key];
            if (texture && !disposedTextures.has(texture)) { disposedTextures.add(texture); texture.dispose(); }
          });
          material.dispose();
        });
      });
      nodes.forEach(({ mesh, cloudMesh, mat }) => {
        mesh.geometry.dispose();
        mat.map?.dispose();
        mat.bumpMap?.dispose();
        if (mat.emissiveMap && mat.emissiveMap !== mat.map) mat.emissiveMap.dispose();
        mat.dispose();
        mesh.children.forEach((child) => { if (child.geometry) child.geometry.dispose(); if (child.material) child.material.dispose(); });
        if (cloudMesh?.material) cloudMesh.material.dispose();
      });
      renderer.dispose(); renderer.forceContextLoss();
    };
  }, [planets, qualityMode, autoQuality, selfPosition]);

  const locateSelfStar = () => {
    const st = cameraStateRef.current;
    st.selectedKey = null;
    st.hoveredKey = null;
    locatingSelfRef.current = true;
    st.desiredTarget.set(selfPosition.x, selfPosition.y, selfPosition.z);
    st.targetRadius = 24;
    setSelected(null);
    setHoverInfo(null);
    setZoomPct(Math.round((universeFraming.radius / 24) * 100));
  };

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

        <div className="u-quality"><span>画质</span><select value={qualityMode} onChange={(e) => setQualityMode(e.target.value)} aria-label="画质模式"><option value="auto">自动（{autoQuality === 'high' ? '高' : autoQuality === 'standard' ? '标准' : '轻量'}）</option><option value="high">高画质</option><option value="standard">标准画质</option><option value="light">轻量画质</option></select></div>
        <div className="u-count">{moodFilter === 'all' ? planets.length : planets.filter((p) => p.mood.key === moodFilter).length} / {planets.length} MEMORY PLANETS</div>

        {moodFilter !== 'all' && planets.every((p) => p.mood.key !== moodFilter) && <div className="u-empty-filter">暂时没有归入这个情绪的记忆</div>}

        <button type="button" className="u-locate" onClick={locateSelfStar} aria-label="定位自我星球">
          <LocateFixed size={15} /> 定位自我星球
        </button>

        <div className="u-zoom">
          <button aria-label="缩小" onClick={() => { const st = cameraStateRef.current; st.targetRadius = clamp(st.targetRadius * 1.25, 3.4, 760); setZoomPct(Math.round((universeFraming.radius / st.targetRadius) * 100)); }}><ZoomOut size={16} /></button>
          <span>{zoomPct}%</span>
          <button aria-label="放大" onClick={() => { const st = cameraStateRef.current; st.targetRadius = clamp(st.targetRadius * 0.78, 3.4, 760); setZoomPct(Math.round((universeFraming.radius / st.targetRadius) * 100)); }}><ZoomIn size={16} /></button>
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
