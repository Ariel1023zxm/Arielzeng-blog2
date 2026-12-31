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
  const has = (...words) => words.some((w) => t.includes(w));
  let preferred = 'earth';
  if (has('太阳', '阳光', '日出', '日落', '热烈', '燃烧')) preferred = 'sun';
  else if (has('海', '海边', '海洋', '湖', '河', '雨', '雪', '冰')) preferred = 'neptune';
  else if (has('森林', '树', '花', '草地', '植物', '自然')) preferred = 'earth';
  else if (has('山', '岩石', '沙漠', '旅行', '城市', '建筑')) preferred = 'mars';
  else if (has('音乐', '歌', '梦', '星空', '宇宙', '想象')) preferred = 'jupiter';
  else if (has('书', '阅读', '写作', '文字', '思考')) preferred = 'moon';
  else if (has('朋友', '家人', '关系', '成长', '时间')) preferred = 'saturn';
  const archetypePool = ARCHETYPES.filter((item) => item.id !== preferred);
  const chosen = rand(seed + 61) > 0.72
    ? archetypePool[Math.floor(rand(seed + 67) * archetypePool.length)]
    : ARCHETYPES.find((item) => item.id === preferred);
  const base = new THREE.Color(chosen.color);
  const rimColor = new THREE.Color(chosen.rim);
  const hue = rand(seed + 71) * 0.12 - 0.06;
  base.offsetHSL(hue, (rand(seed + 73) - 0.5) * 0.16, (rand(seed + 79) - 0.5) * 0.1);
  rimColor.offsetHSL(hue, (rand(seed + 83) - 0.5) * 0.12, (rand(seed + 89) - 0.5) * 0.08);
  const naturallyRinged = chosen.id === 'saturn';
  const ring = naturallyRinged || rand(seed + 97) > 0.64;
  return {
    ...chosen,
    id: chosen.id,
    name: chosen.name,
    color: `#${base.getHexString()}`,
    rim: `#${rimColor.getHexString()}`,
    ring,
    clouds: Boolean(chosen.clouds) || has('海', '天空', '云', '雨', '雾', '梦'),
    emissive: chosen.emissive || mood.key === 'bright' && chosen.id === 'sun',
    mapUrl: chosen.mapUrl || null,
    bumpUrl: chosen.bumpUrl || null,
    cloudUrl: chosen.cloudUrl || null,
    ringUrl: chosen.ringUrl || null,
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
    const sizeBase = ({ sun: 2.15, jupiter: 2.0, saturn: 1.72, earth: 1.52, mars: 1.42, neptune: 1.62, moon: 1.28 })[archetype.id] || 1.5;
    const size = sizeBase + rand(h + 23) * 0.48;
    return {
      ...e, key, mood, archetype, objects: objectsOf(e),
      position: { x: position.x, y: position.y, z: position.z },
      groupKey: position.groupKey || null,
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
  const craterCenters = Array.from({ length: 34 }, (_, i) => ({
    x: rand(seed + 401 + i * 13.1), y: rand(seed + 407 + i * 17.7),
    r: 0.008 + rand(seed + 419 + i * 19.3) * 0.026,
  }));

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
      let tint = new THREE.Color().copy(low).lerp(high, THREE.MathUtils.clamp(blend * 0.82 + detail * 0.18, 0, 1));
      let shade = 0.76 + broad * 0.34 + detail * 0.12 + ridge * 0.08;
      const grain = (micro - 0.5) * 0.045;
      const idx = (y * width + x) * 4;
      // Give each fallback archetype a genuinely different physical surface language.
      if (arch.id === 'jupiter' || arch.id === 'saturn') {
        const latitude = y / height;
        const bandNoise = sampleNoise(detailGrid, u * 2.2 + phaseX * .01, v * 1.8);
        const bands = Math.sin(latitude * (arch.id === 'jupiter' ? 47 : 34) + bandNoise * 5.2 + phaseY) * .5 + .5;
        const storm = Math.pow(Math.max(0, 1 - Math.hypot((u - (.28 + rand(seed + 501) * .4)) * 5.5, (v - .53) * 12)), 2.0);
        const gasBase = arch.id === 'jupiter' ? new THREE.Color('#9b6749') : new THREE.Color('#a98c65');
        const gasLight = arch.id === 'jupiter' ? new THREE.Color('#e0bd91') : new THREE.Color('#ead8ad');
        tint.copy(gasBase).lerp(gasLight, THREE.MathUtils.clamp(bands * .72 + bandNoise * .28 + storm * .35, 0, 1));
        shade = .78 + bandNoise * .28 + storm * .18;
      } else if (arch.id === 'moon') {
        let crater = 0;
        craterCenters.forEach((c) => {
          const dx = Math.min(Math.abs(u - c.x), 1 - Math.abs(u - c.x));
          const dy = (v - c.y) * .72;
          const dist = Math.hypot(dx, dy);
          const rim = Math.exp(-Math.pow((dist - c.r) / (c.r * .22), 2));
          const bowl = Math.exp(-Math.pow(dist / (c.r * .72), 2));
          crater += rim * .16 - bowl * .19;
        });
        tint.setRGB(.42 + broad * .22 + crater, .44 + broad * .22 + crater, .48 + broad * .23 + crater);
        shade = .72 + detail * .24 + crater;
      } else if (arch.id === 'mars') {
        const dust = sampleNoise(detailGrid, u * 3.1 + phaseX, v * 2.6 + phaseY);
        const iron = new THREE.Color('#a94f35').lerp(new THREE.Color('#e19a68'), THREE.MathUtils.clamp(broad * .72 + dust * .28, 0, 1));
        tint.copy(iron);
        shade = .72 + broad * .32 + ridge * .16;
      } else if (arch.id === 'neptune') {
        const swirl = sampleNoise(warpGridX, u * 2.0 + broad * .16, v * 2.2 - detail * .12);
        tint.set('#123b78').lerp(new THREE.Color('#438fc0'), THREE.MathUtils.clamp(swirl * .72 + broad * .28, 0, 1));
        const storm = Math.pow(Math.max(0, 1 - Math.hypot((u - .67) * 5.0, (v - .43) * 10.0)), 2.0);
        tint.lerp(new THREE.Color('#8ab8d2'), storm * .45);
        shade = .72 + broad * .3 + detail * .12;
      } else if (arch.id === 'sun') {
        const plasma = sampleNoise(terrainGrid, u * 3.0 + phaseX, v * 3.0 + phaseY);
        tint.set('#9b3d19').lerp(new THREE.Color('#ffd36c'), THREE.MathUtils.clamp(plasma * .78 + detail * .22, 0, 1));
        const granulation = Math.sin(u * 95 + broad * 14) * Math.sin(v * 75 + detail * 11) * .05;
        shade = .9 + plasma * .25 + granulation;
      } else if (arch.id === 'earth') {
        const ocean = new THREE.Color('#123f68');
        const land = new THREE.Color('#5f9368').lerp(new THREE.Color('#b3a477'), detail * .5);
        tint.copy(ocean).lerp(land, THREE.MathUtils.smoothstep(heightValue, .48, .62));
        const cloud = Math.pow(sampleNoise(microGrid, u * 1.7 + phaseX, v * 1.4 + phaseY), 5.0);
        tint.lerp(new THREE.Color('#d7e3e7'), cloud * .2);
        shade = .74 + broad * .28 + detail * .1;
      }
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


function createAuroraRibbon(points, color, width, phase = 0) {
  const curve = new THREE.CatmullRomCurve3(points);
  const samples = 96;
  const positions = [];
  const uvs = [];
  const indices = [];
  const base = [];
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const point = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const radial = point.clone().normalize();
    let side = new THREE.Vector3().crossVectors(tangent, radial).normalize();
    if (side.lengthSq() < 0.001) side = new THREE.Vector3(0, 1, 0);
    const half = width * (Math.sin(Math.PI * t) ** 0.55);
    const a = point.clone().addScaledVector(side, half);
    const b = point.clone().addScaledVector(side, -half);
    base.push(a.x,a.y,a.z,b.x,b.y,b.z);
    positions.push(a.x,a.y,a.z,b.x,b.y,b.z);
    uvs.push(t,0,t,1);
    if (i < samples) {
      const k = i * 2;
      indices.push(k,k+1,k+2,k+1,k+3,k+2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.userData.basePositions = new Float32Array(base);
  geometry.userData.flowPhase = phase;
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0.28, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  return mesh;
}

function createSelfStar(segments = 56, growth = { color: '#65b9d4', strength: 0.45 }) {
  const group = new THREE.Group();
  const coreMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBlue: { value: new THREE.Color(growth.palette?.[0] || '#244b86') },
      uDeep: { value: new THREE.Color(growth.palette?.[1] || '#070d28') },
      uViolet: { value: new THREE.Color(growth.palette?.[2] || '#594080') },
      uCyan: { value: new THREE.Color(growth.palette?.[3] || '#48cbd5') },
      uPink: { value: new THREE.Color(growth.palette?.[4] || '#9865a8') },
    },
    vertexShader: `
      varying vec3 vPosition;
      varying vec3 vNormalView;
      varying vec2 vUv;
      void main() {
        vPosition = position;
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uBlue;
      uniform vec3 uDeep;
      uniform vec3 uViolet;
      uniform vec3 uCyan;
      uniform vec3 uPink;
      varying vec3 vPosition;
      varying vec3 vNormalView;
      varying vec2 vUv;
      float hash31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float noise3(vec3 x) {
        vec3 i = floor(x), f = fract(x);
        f = f*f*(3.0-2.0*f);
        return mix(mix(mix(hash31(i), hash31(i+vec3(1,0,0)), f.x), mix(hash31(i+vec3(0,1,0)), hash31(i+vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash31(i+vec3(0,0,1)), hash31(i+vec3(1,0,1)), f.x), mix(hash31(i+vec3(0,1,1)), hash31(i+vec3(1,1,1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) {
        float v = 0.0, a = 0.52;
        for (int i=0; i<5; i++) { v += noise3(p)*a; p = p*2.03 + 7.1; a *= 0.5; }
        return v;
      }
      void main() {
        vec3 p = normalize(vPosition);
        float drift = uTime * 0.012;
        vec3 warped = p*3.1 + vec3(fbm(p*2.0+drift), fbm(p.yzx*2.3-drift), fbm(p.zxy*2.1+drift*.7))*1.45;
        float continent = fbm(warped*2.1);
        float ridges = 1.0-abs(fbm(warped*4.7)-0.5)*2.0;
        float fine = fbm(warped*10.0);
        vec3 color = mix(uDeep, uBlue, smoothstep(.25,.72,continent));
        color = mix(color, uViolet, smoothstep(.49,.78,fbm(warped*1.35+4.0))*.62);
        color = mix(color, vec3(.20,.29,.48), smoothstep(.66,.83,ridges)*.22);
        // Surface-bound aurora: broad, irregular ribbons that drift over the terrain.
        float auroraField = fbm(p*5.0 + vec3(drift*1.8, -drift, drift*.6));
        float auroraWave = sin((p.x*7.0 + p.z*5.0 + auroraField*5.2 + sin(p.y*8.0+drift*2.0))*2.2);
        float aurora = smoothstep(.70,.94,auroraWave*.5+.5) * smoothstep(.36,.72,continent);
        color = mix(color, uCyan, aurora*.48);
        float veil = smoothstep(.74,.91,fbm(p*3.2+vec3(5.0,-drift,2.0)));
        color = mix(color, uPink, veil*.13);
        color += (fine-.5)*.055;
        vec3 N = normalize(vNormalView);
        vec3 L = normalize(vec3(-0.48,0.62,0.62));
        float diffuse = max(dot(N,L),0.0);
        float night = smoothstep(-.12,.38,dot(N,L));
        float terminator = mix(.20,1.0,smoothstep(-.15,.55,dot(N,L)));
        color *= terminator;
        float limb = pow(1.0-max(dot(N,vec3(0.0,0.0,1.0)),0.0),3.0);
        color += uCyan*limb*.10;
        gl_FragColor = vec4(color,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(5.2, segments, Math.max(24, Math.floor(segments*.7))),
    coreMaterial,
  );
  core.rotation.z = -0.12;
  core.userData = { selfStar: true, title: '自我星球', archetype: '意识星体' };
  group.add(core);
  const rim = new THREE.Mesh(new THREE.SphereGeometry(5.31, segments, 40), createRimGlowMaterial('#6b9fd0'));
  group.add(rim);
  // Thin atmospheric scattering: a close-fitting Fresnel shell, not a second visible sphere.
  const haloMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(growth.color) },
      uStrength: { value: growth.strength },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uStrength;
      uniform vec3 uColor;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(1.0 - max(dot(normalize(vNormalView), normalize(vViewDir)), 0.0), 3.1);
        float limb = smoothstep(0.18, 0.92, fresnel);
        float breathing = 0.92 + 0.08 * sin(uTime * 0.24);
        float alpha = limb * uStrength * breathing;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(uColor, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(5.39, segments, 40), haloMaterial);
  group.add(halo);

  // Aurora is rendered on the planet surface; no detached orbital ribbons or floating crystals.
  const ribbons = [];
  const crystals = [];
  return {group,core,ribbons,halo,crystals,texture:null};
}

function createNebulaTexture(colorHex, variant = 0) {
  // High-detail, softly feathered gas banks. Alpha is deliberately moderate:
  // many broad layers build a veil while leaving planets readable through it.
  const width = 1024, height = 768;
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  const color = new THREE.Color(colorHex).convertLinearToSRGB();
  const rgb = [color.r, color.g, color.b].map(v => Math.round(v * 255));
  const grid = (cols, rows, seed) => { const a = new Float32Array(cols * rows); for(let i=0;i<a.length;i++) a[i]=rand(seed+i*19.17); return {cols,rows,a}; };
  const grids = [grid(8,6,variant*31+3),grid(19,13,variant*47+7),grid(43,29,variant*61+11),grid(91,61,variant*79+17)];
  const smooth=t=>t*t*(3-2*t);
  const sample=(g,u,v)=>{const x=u*(g.cols-1),y=v*(g.rows-1),ix=Math.floor(x),iy=Math.floor(y),fx=smooth(x-ix),fy=smooth(y-iy);const at=(a,b)=>g.a[Math.min(g.rows-1,b)*g.cols+Math.min(g.cols-1,a)];return (at(ix,iy)*(1-fx)+at(ix+1,iy)*fx)*(1-fy)+(at(ix,iy+1)*(1-fx)+at(ix+1,iy+1)*fx)*fy;};
  const image=ctx.createImageData(width,height), d=image.data;
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const u=x/(width-1),v=y/(height-1), n0=sample(grids[0],u,v),n1=sample(grids[1],u,v),n2=sample(grids[2],u,v),n3=sample(grids[3],u,v);
    const broad=n0*.42+n1*.30+n2*.19+n3*.09;
    const warpX=(n1-.5)*.18+(n2-.5)*.07, warpY=(n0-.5)*.13+(n3-.5)*.06;
    const dx=(u-.5+warpX)/.66,dy=(v-.5+warpY)/.69,r=Math.sqrt(dx*dx+dy*dy);
    const envelope=1-smooth(clamp((r-.48)/.62,0,1));
    const wisps=clamp((broad-.30)/.58,0,1);
    const filaments=clamp((n2*.65+n3*.35-.39)/.48,0,1);
    const density=Math.pow(wisps,1.18)*(.68+filaments*.32)*envelope;
    const i=(y*width+x)*4, variation=(n2-.5)*20+(n3-.5)*12;
    d[i]=clamp(rgb[0]+variation*.5,0,255); d[i+1]=clamp(rgb[1]+variation*.7,0,255); d[i+2]=clamp(rgb[2]+variation,0,255);
    d[i+3]=Math.round(clamp(density*.30,0,.30)*255);
  }
  ctx.putImageData(image,0,0);
  // Fine dust filaments: very low contrast, broad and irregular, not speckles.
  for(let i=0;i<24;i++) {
    const x=width*(.08+rand(variant*97+i*3.1)*.84), y=height*(.12+rand(variant*113+i*5.7)*.76);
    const rx=70+rand(variant*131+i*7.9)*190, ry=12+rand(variant*149+i*11.3)*55;
    const g=ctx.createRadialGradient(x,y,2,x,y,rx); g.addColorStop(0,`rgba(${rgb.join(',')},0.055)`);g.addColorStop(.55,`rgba(${rgb.join(',')},0.018)`);g.addColorStop(1,`rgba(${rgb.join(',')},0)`);
    ctx.save();ctx.translate(x,y);ctx.rotate((rand(variant*157+i)-.5)*1.1);ctx.scale(1,ry/rx);ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,rx,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace; texture.minFilter=THREE.LinearMipmapLinearFilter; texture.magFilter=THREE.LinearFilter; texture.generateMipmaps=true; return texture;
}

function createMemoryNebulae(planets) {
  if (!planets.length) return [];
  const min=new THREE.Vector3(Infinity,Infinity,Infinity), max=new THREE.Vector3(-Infinity,-Infinity,-Infinity);
  planets.forEach(p=>{const v=new THREE.Vector3(p.position.x,p.position.y,p.position.z);min.min(v);max.max(v);});
  const center=min.clone().add(max).multiplyScalar(.5);
  const span=max.clone().sub(min); const scale=Math.max(span.length(),90);
  const colors=['#526da9','#72539d','#397f9b','#9b668b','#8a765f','#3e6790','#a17b9b','#527e78'];
  const result=[];
  // Broad cloud banks are distributed through the whole memory field, not attached to individual planets.
  const count=Math.max(9,Math.min(16,Math.ceil(planets.length/2)+7));
  for(let i=0;i<count;i++) {
    const a=rand(i*23+5)*Math.PI*2, b=(rand(i*31+9)-.5)*Math.PI*.72;
    const distance=scale*(.10+rand(i*37+13)*.36);
    const pos=center.clone().add(new THREE.Vector3(Math.cos(a)*Math.cos(b)*distance,Math.sin(b)*distance*.72,Math.sin(a)*Math.cos(b)*distance));
    const color=colors[i%colors.length];
    const texture=createNebulaTexture(color,i+1);
    const material=new THREE.SpriteMaterial({map:texture,color:0xffffff,transparent:true,opacity:.58,blending:THREE.NormalBlending,depthWrite:false,depthTest:true,toneMapped:false});
    const sprite=new THREE.Sprite(material); sprite.position.copy(pos);
    const width=scale*(.72+rand(i*41+19)*.62), height=width*(.34+rand(i*43+21)*.28);
    sprite.scale.set(width,height,1); sprite.material.rotation=(rand(i*47+25)-.5)*.9;
    sprite.renderOrder=-1; result.push({sprite,texture,material,phase:rand(i*53+29)*Math.PI*2,baseOpacity:.58});
  }
  return result;
}

function calculateUniverseFraming(planets, selfPosition) {
  const points = [new THREE.Vector3(selfPosition.x, selfPosition.y, selfPosition.z), ...planets.map((planet) => new THREE.Vector3(planet.position.x, planet.position.y, planet.position.z))];
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  points.forEach((point) => { min.min(point); max.max(point); });
  const center = min.clone().add(max).multiplyScalar(.5);
  const maxDistance = Math.max(...points.map((point) => point.distanceTo(center)), 8);
  const radius = clamp(maxDistance / Math.sin(THREE.MathUtils.degToRad(29)) * 1.16, 125, 430);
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
    radius: 260,
    targetRadius: 260,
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
  // Growth stages describe accumulated universe scale only; they never lock the planet to a stage palette.
  // A deterministic palette is derived from the actual published text, so new content can gradually reshape it.
  const selfGrowth = useMemo(() => {
    const count = entries.length;
    const corpus = entries.map((entry) => [entry.title, entry.content, entry.body, entry.summary, entry.category, entry.tags, entry.mood].flat().filter(Boolean).join(' ')).join('|');
    const seed = hash(corpus || 'self-consciousness');
    const hue = (seed % 360) / 360;
    const colorAt = (offset, saturation, lightness) => `#${new THREE.Color().setHSL((hue + offset) % 1, saturation, lightness).getHexString()}`;
    const palette = [
      colorAt(0.00, 0.62, 0.34),
      colorAt(0.94, 0.48, 0.105),
      colorAt(0.16, 0.55, 0.39),
      colorAt(0.48, 0.68, 0.56),
      colorAt(0.78, 0.48, 0.54),
    ];
    let level = 1, name = '初始意识层', description = '自我星球以克制的大气辉光开始记录；颜色会随真实内容逐渐形成自己的组合。';
    if (count >= 1500) { level = 6; name = '持续演化'; description = '宇宙仍在继续生长，没有预设的最终形态；新的记忆持续参与星体的色彩与结构演化。'; }
    else if (count >= 700) { level = 5; name = '星域共鸣'; description = '多种记忆主题持续交织，星体可以形成更复杂的大气、极光与光环结构。'; }
    else if (count >= 300) { level = 4; name = '意识丰盈'; description = '记忆积累与主题联系逐渐丰富，星体的色彩层次与大气结构进一步展开。'; }
    else if (count >= 100) { level = 3; name = '色彩萌生'; description = '不同内容开始共同影响星体色彩，形成不止一种主色的组合。'; }
    else if (count >= 30) { level = 2; name = '微光沉积'; description = '持续记录为星体积累细微的大气辉光与表面变化。'; }
    const strength = [0, 0.40, 0.48, 0.56, 0.64, 0.72, 0.78][level];
    return { level, totalLevels: 6, name, color: palette[3], palette, strength, description };
  }, [entries]);
  const selfPosition = useMemo(() => createInitialSelfStarPosition(), []);
  const universeFraming = useMemo(() => calculateUniverseFraming(planets, selfPosition), [planets, selfPosition]);
  const selectedSelf = selected === '__self_star__';
  const selectedPlanet = selected && !selectedSelf ? planets.find((p) => p.key === selected) : null;

  useEffect(() => {
    cameraStateRef.current.moodFilter = moodFilter;
  }, [moodFilter]);

  useEffect(() => {
    const st = cameraStateRef.current;
    if (selectedSelf) {
      st.selectedKey = null;
      locatingSelfRef.current = true;
      st.desiredTarget.set(selfPosition.x, selfPosition.y, selfPosition.z);
      st.targetRadius = 24;
      return;
    }
    if (!selectedPlanet) {
      st.selectedKey = null;
      if (locatingSelfRef.current) {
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
  }, [selectedPlanet, selectedSelf, selfPosition, universeFraming]);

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

    const sunLight = new THREE.PointLight(0xffe6c4, 115, 300, 1.65);
    scene.add(sunLight);
    scene.add(new THREE.AmbientLight(0x829acb, 0.62));
    scene.add(new THREE.HemisphereLight(0xa9c8ff, 0x26304f, 0.48));
    const fillLight = new THREE.DirectionalLight(0x9bcaff, 0.82); fillLight.position.set(-70, 85, 55); scene.add(fillLight);

    const starSprite = makeStarSpriteTexture();
    const starCount = qualityConfig.stars;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const cCore = new THREE.Color('#d8e6ff');
    const cArm = new THREE.Color('#8daed8');
    const cDust = new THREE.Color('#b29acb');
    const clusterCenters = planets.length
      ? planets.map((planet) => new THREE.Vector3(
          planet.position.x, planet.position.y, planet.position.z,
        ))
      : Array.from({ length: 5 }, (_, j) => {
          const a = rand(j * 19.3 + 5) * Math.PI * 2;
          const radius = 24 + rand(j * 31.1 + 2) * 45;
          return new THREE.Vector3(
            Math.cos(a) * radius,
            (rand(j * 23.7 + 8) - 0.5) * 40,
            Math.sin(a) * radius,
          );
        });
    for (let i = 0; i < starCount; i += 1) {
      const i3 = i * 3;
      const clustered = rand(i * 1.37 + 2) > 0.28;
      let x; let y; let z;
      if (clustered) {
        const center = clusterCenters[Math.floor(rand(i * 2.19 + 4) * clusterCenters.length)];
        const spread = 2.8 + rand(i * 3.11 + 7) * 7;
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
      size: 0.48,
      map: starSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Nebulae grow from the actual article positions and mood colors.
    const memoryNebulae = createMemoryNebulae(planets);
    memoryNebulae.forEach(({ sprite }) => scene.add(sprite));

    const selfStar = createSelfStar(qualityConfig.segments, selfGrowth);
    selfStar.group.position.set(selfPosition.x, selfPosition.y, selfPosition.z);
    const selfBasePosition = new THREE.Vector3(selfPosition.x, selfPosition.y, selfPosition.z);
    scene.add(selfStar.group);
    const selfLight = new THREE.PointLight(0x6b8cff, 24, 34, 1.7);
    selfLight.position.copy(selfStar.group.position); scene.add(selfLight);

    const loader = new THREE.TextureLoader();
    const nodes = [];

    planets.forEach((p) => {
      const group = new THREE.Group();
      group.position.set(p.position.x, p.position.y, p.position.z);
      group.rotation.x = (rand(p.seed + 101) - 0.5) * 0.22;
      scene.add(group);

      const fallback = fallbackTexture(p.archetype, p.seed);
      const mat = p.archetype.emissive
        ? new THREE.MeshStandardMaterial({ map: fallback, bumpMap: fallback.userData.bumpMap, bumpScale: 0.035, roughness: 0.88, metalness: 0.005, emissive: new THREE.Color(p.archetype.color), emissiveMap: fallback, emissiveIntensity: 0.10 })
        : new THREE.MeshStandardMaterial({ map: fallback, bumpMap: fallback.userData.bumpMap, bumpScale: 0.045, roughness: p.archetype.id === 'jupiter' || p.archetype.id === 'neptune' ? 0.72 : 0.9, metalness: 0.005, emissive: new THREE.Color(p.archetype.color), emissiveMap: fallback, emissiveIntensity: 0.08 });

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
        const ringInner = p.size * (1.16 + rand(p.seed + 201) * 0.12);
        const ringOuter = p.size * (1.68 + rand(p.seed + 203) * 0.34);
        const ringGeo = new THREE.RingGeometry(ringInner, ringOuter, 144);
        const ringMat = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide,
          uniforms: { uColor: { value: new THREE.Color(p.archetype.rim) } },
          vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
          fragmentShader: `
            uniform vec3 uColor; varying vec2 vUv;
            void main(){
              float radius=length(vUv-vec2(.5))*2.0;
              float bands=.58+.20*sin(radius*128.0)+.12*sin(radius*51.0)+.06*sin(radius*231.0);
              float edge=smoothstep(0.0,.10,radius)*(1.0-smoothstep(.90,1.0,radius));
              gl_FragColor=vec4(uColor,bands*edge*.34);
            }
          `,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.set(Math.PI / 2.0 - .34 + (rand(p.seed + 207) - .5) * .34, .12 + (rand(p.seed + 209) - .5) * .24, (rand(p.seed + 211) - .5) * .38);
        ring.scale.set(1.0, .76 + rand(p.seed + 213) * .22, 1.0);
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

      nodes.push({ data: p, group, mesh, cloudMesh, mat });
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
      const hits = raycaster.intersectObjects([...nodes.map((n) => n.mesh), selfStar.core], false);
      return hits[0]?.object || null;
    };

    const onDown = (e) => {
      locatingSelfRef.current = false;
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
          st.hoveredKey = hit.userData.key || '__self_star__';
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
      if (hit?.userData?.selfStar) { locatingSelfRef.current = true; setSelected('__self_star__'); cameraStateRef.current.desiredTarget.copy(selfStar.group.position); cameraStateRef.current.targetRadius = 24; }
      else if (hit?.userData?.key) { locatingSelfRef.current = false; setSelected(hit.userData.key); }
    };

    // 滚轮缩放以“鼠标指向的星球或光标所在星盘位置”为锚点，不再强拉回中心
    const onWheel = (e) => {
      locatingSelfRef.current = false;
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
      st.targetRadius = clamp(st.targetRadius * (e.deltaY > 0 ? 1.14 : 0.86), 3.4, 430);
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
      selfStar.core.material.uniforms.uTime.value = elapsed;
      selfStar.core.rotation.y += dt * 0.018;
      selfStar.core.rotation.x = -0.12 + Math.sin(elapsed * 0.12) * 0.012;
      selfStar.halo.material.uniforms.uTime.value = elapsed;
      selfStar.ribbons.forEach((ribbon, i) => {
        const attribute = ribbon.geometry.attributes.position;
        const base = ribbon.geometry.userData.basePositions;
        const phase = ribbon.geometry.userData.flowPhase;
        for (let vertex=0;vertex<attribute.count;vertex+=1) {
          const offset=vertex*3, pointIndex=Math.floor(vertex/2), t=pointIndex/96;
          const wave=Math.sin(t*8+elapsed*(.48+i*.09)+phase)*.16
            +Math.sin(t*15-elapsed*.31+phase)*.07;
          attribute.array[offset]=base[offset]+wave * (i % 2 ? 0.5 : 0.25);
          attribute.array[offset+1]=base[offset+1]+wave;
          attribute.array[offset+2]=base[offset+2]+Math.cos(t*6+elapsed*.42+phase)*.12;
        }
        attribute.needsUpdate=true;
        ribbon.geometry.computeVertexNormals();
      });
      memoryNebulae.forEach(({ sprite, phase, baseOpacity }) => {
        const pulse = 0.94 + Math.sin(elapsed * 0.11 + phase) * 0.06;
        sprite.material.opacity = (planets.length ? baseOpacity : 0) * pulse;
      });
      const driftRange = clamp(universeFraming.radius * 0.055, 1.8, 18);
      selfStar.group.position.set(
        selfBasePosition.x + Math.sin(elapsed * 0.071) * driftRange + Math.sin(elapsed * 0.031 + 1.7) * driftRange * 0.32,
        selfBasePosition.y + Math.sin(elapsed * 0.053 + 0.8) * driftRange * 0.48 + Math.cos(elapsed * 0.027) * driftRange * 0.2,
        selfBasePosition.z + Math.cos(elapsed * 0.061 + 2.1) * driftRange + Math.sin(elapsed * 0.037) * driftRange * 0.28,
      );
      selfLight.position.copy(selfStar.group.position);
      selfStar.crystals.forEach((crystal, i) => {
        const phase = crystal.userData.floatPhase;
        crystal.position.y = crystal.userData.baseY + Math.sin(elapsed * 0.72 + phase) * 0.48;
        crystal.rotation.x += dt * (0.16 + i * 0.012);
        crystal.rotation.y += dt * (0.2 - i * 0.014);
      });

      const st = cameraStateRef.current;
      let trackPos = locatingSelfRef.current ? selfStar.group.position : null;

      nodes.forEach(({ data, group, mesh, cloudMesh }) => {
        group.rotation.y += dt * data.spinSpeed;
        mesh.rotation.y += dt * data.spinSpeed * 0.12;
        if (cloudMesh) cloudMesh.rotation.y += dt * (data.spinSpeed * 1.35);

        const dimmed = st.moodFilter !== 'all' && data.mood.key !== st.moodFilter;
        mesh.visible = !dimmed;

        if (st.selectedKey === data.key || (!st.selectedKey && st.hoveredKey === data.key && st.targetRadius < 34)) {
          trackPos = group.position;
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
      memoryNebulae.forEach(({sprite,texture,material}) => {
        scene.remove(sprite); texture.dispose(); material.dispose();
      });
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
  }, [planets, qualityMode, autoQuality, selfPosition, selfGrowth]);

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
          <button aria-label="缩小" onClick={() => { const st = cameraStateRef.current; st.targetRadius = clamp(st.targetRadius * 1.25, 3.4, 430); setZoomPct(Math.round((universeFraming.radius / st.targetRadius) * 100)); }}><ZoomOut size={16} /></button>
          <span>{zoomPct}%</span>
          <button aria-label="放大" onClick={() => { const st = cameraStateRef.current; st.targetRadius = clamp(st.targetRadius * 0.78, 3.4, 430); setZoomPct(Math.round((universeFraming.radius / st.targetRadius) * 100)); }}><ZoomIn size={16} /></button>
        </div>

        {(selectedPlanet || selectedSelf) && (
          <div className="u-overlay">
            <aside className="u-panel">
              <button className="u-close" onClick={() => setSelected(null)} aria-label="关闭"><X size={18} /></button>
              {selectedSelf ? (<>
                <div className="u-mood" style={{color:'#79c8e8'}}>✦ 自我星体 · 意识坐标</div>
                <h2>自我星球</h2>
                <div className="u-date">你的内心宇宙 · 持续演化的坐标</div>
                <div className="u-growth" style={{ border: '1px solid rgba(125,170,220,.22)', borderRadius: 12, padding: '12px 14px', margin: '14px 0', background: 'rgba(70,105,160,.08)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                    <strong style={{ color: selfGrowth.color }}>意识生长 · {selfGrowth.name}</strong>
                    <span style={{ color: '#8795ad', fontSize: 12 }}>阶段 {selfGrowth.level} / {selfGrowth.totalLevels}</span>
                  </div>
                  <div style={{ height: 3, background: 'rgba(150,170,205,.13)', borderRadius: 4, margin: '9px 0' }}><div style={{ height: '100%', width: `${(selfGrowth.level / selfGrowth.totalLevels) * 100}%`, background: selfGrowth.color, borderRadius: 4 }} /></div>
                  <div style={{ color: '#aab5c9', fontSize: 13, lineHeight: 1.7 }}>{selfGrowth.description}</div>
                  <div style={{ color: '#75839b', fontSize: 11, marginTop: 6 }}>阶段仅表示记录规模，不限定星球配色；主体色彩与大气色系会随真实文章内容变化。当前内容分析为本地程序化映射，未来可进一步接入主题、情绪与自我描述。</div>
                </div>
                <div className="u-excerpt">这里代表的是你在整个记忆宇宙中的“自我”。它不是宇宙中心，也不支配其他星球的运行，而是一个持续存在、可以被定位的意识坐标。

它的作用有三层：

<strong>身份锚点</strong>：提醒你，这片宇宙由你的真实经历、思考与情绪构成；无论文章星球如何增加、星系如何扩张，自我星球始终有自己的位置。

<strong>成长映射</strong>：未来可以根据你持续写下的内容，呈现不同阶段的主题、情绪与关注点变化，让它成为观察自我变化的入口。

<strong>空间参照</strong>：它不固定在宇宙中心，也不沿规则圆轨道运行，而是在不断扩大的空间中缓慢、不规则地漂动；定位功能始终可以将视角带回它当前的位置。

它象征的不是“最重要的一颗星”，而是那个不断经历、记忆、理解并继续成长的你。</div>
                <div className="u-objects"><span className="u-object">✦ 身份锚点</span><span className="u-object">⌁ 自我演化</span><span className="u-object">◎ 空间定位</span></div>
              </>) : (<><div className="u-mood" style={{ color: selectedPlanet.mood.color }}>● {selectedPlanet.archetype.name} · {selectedPlanet.mood.label}情绪</div>
              <h2>{selectedPlanet.title || '未命名的记忆'}</h2>
              <div className="u-date">{dateOf(selectedPlanet)}</div>
              <div className="u-excerpt">{selectedPlanet.excerpt || String(selectedPlanet.body || '').replace(/<[^>]*>/g, ' ').slice(0, 560)}</div>
              <div className="u-objects">{selectedPlanet.objects.map((o) => <span className="u-object" key={o.name}>{o.icon} {o.name}</span>)}</div>
              <a className="u-read" href={`/post/${entryKey(selectedPlanet)}`} onClick={(e) => { e.preventDefault(); navigate(`/post/${entryKey(selectedPlanet)}`); }}><BookOpen size={15} /> 阅读这段记忆 <ArrowUpRight size={15} /></a></>)}
            </aside>
          </div>
        )}
      </main>
    </>
  );
}

