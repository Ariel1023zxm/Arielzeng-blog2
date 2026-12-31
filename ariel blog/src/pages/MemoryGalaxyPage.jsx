import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowUpRight, BookOpen, Orbit, X, ZoomIn, ZoomOut, LocateFixed,
} from 'lucide-react';
import * as THREE from 'three';
import { entryKey, fetchPublicEntries } from '../lib/data';
import {
  generateMemoryPositions,
  createInitialSelfStarPosition,
} from '../lib/universeLayout';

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

const getText = (e) =>
  `${e?.title || ''} ${e?.tag || ''} ${e?.excerpt || ''} ${e?.body || ''}`;

function moodOf(e) {
  const t = getText(e).toLowerCase();
  const scores = PALETTES.map((p) => ({
    palette: p,
    score: p.words.reduce(
      (acc, w) => acc + (t.includes(w.toLowerCase()) ? 1 : 0),
      0,
    ),
  }));
  scores.sort((a, b) => b.score - a.score);
  return scores[0]?.score > 0 ? scores[0].palette : PALETTES[1];
}

function objectsOf(e) {
  const t = getText(e).toLowerCase();
  const found = OBJECTS.filter((o) =>
    o.words.some((w) => t.includes(w.toLowerCase())),
  );
  return found.length
    ? found.slice(0, 6)
    : [{ icon: '✦', name: '未命名的风景' }];
}

function archetypeOf(e, mood, seed) {
  const t = getText(e).toLowerCase();
  const objects = objectsOf(e);
  const has = (...words) => words.some((w) => t.includes(w));

  let base;
  if (has('海', '海边', '海洋', '湖', '河', '雨', '雪')) {
    base = ['#276b91', '#79c9d8'];
  } else if (has('森林', '树', '花', '草地', '植物')) {
    base = ['#315f50', '#9acb8c'];
  } else if (has('山', '岩石', '沙漠', '旅行')) {
    base = ['#80634e', '#d2a77b'];
  } else if (has('城市', '建筑', '街道', '房间')) {
    base = ['#555d79', '#b5a8d8'];
  } else if (has('音乐', '歌', '梦', '星空')) {
    base = ['#433b83', '#a79be9'];
  } else {
    base = ['#385b82', '#91b5d7'];
  }

  const hue = rand(seed + 71) * 0.16 - 0.08;
  const a = new THREE.Color(base[0]);
  const b = new THREE.Color(base[1]);
  a.offsetHSL(hue, (rand(seed + 73) - 0.5) * 0.12, (rand(seed + 79) - 0.5) * 0.08);
  b.offsetHSL(hue, (rand(seed + 83) - 0.5) * 0.16, (rand(seed + 89) - 0.5) * 0.1);

  return {
    id: `memory-${objects[0]?.name || 'world'}`,
    name: objects.slice(0, 2).map((o) => o.name).join(' · ') || '记忆星球',
    color: `#${a.getHexString()}`,
    rim: `#${b.getHexString()}`,
    clouds: has('海', '天空', '云', '雨', '雾', '梦'),
    emissive: mood.key === 'bright',
  };
}

function dateOf(e) {
  if (e?.date_label) return e.date_label;
  if (e?.created_at) return new Date(e.created_at).toLocaleDateString('zh-CN');
  return '一段记忆';
}

function seedPlanets(entries, positions) {
  return entries.map((e, i) => {
    const key = String(e?.id ?? e?.slug ?? e?.title ?? i);
    const h = hash(key);
    const mood = moodOf(e);
    const archetype = archetypeOf(e, mood, h);
    const position = positions.get(key) || {
      x: rand(h + 1) * 100 - 50,
      y: rand(h + 2) * 60 - 30,
      z: rand(h + 3) * 100 - 50,
      groupKey: null,
    };

    return {
      ...e,
      key,
      mood,
      archetype,
      objects: objectsOf(e),
      position,
      size: 1.15 + rand(h + 23) * 0.7,
      spinSpeed: 0.12 + rand(h + 43) * 0.16,
      tilt: (rand(h + 59) - 0.5) * 0.45,
      seed: h,
    };
  });
}

/**
 * 根据真实星体坐标计算整个宇宙的观察中心与镜头距离。
 * 自我星体只是其中一个独立星体，不会成为宇宙中心。
 */
function calculateUniverseFraming(planets, selfPosition, aspect = 1.6) {
  const points = [
    new THREE.Vector3(selfPosition.x, selfPosition.y, selfPosition.z),
    ...planets.map((planet) => new THREE.Vector3(
      planet.position.x,
      planet.position.y,
      planet.position.z,
    )),
  ];

  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);

  points.forEach((point) => {
    min.min(point);
    max.max(point);
  });

  const center = min.clone().add(max).multiplyScalar(0.5);
  let maxDistance = 0;

  points.forEach((point) => {
    maxDistance = Math.max(maxDistance, point.distanceTo(center));
  });

  // 横屏和竖屏都尽量让所有星体进入视野。
  const verticalFov = THREE.MathUtils.degToRad(48);
  const horizontalFov = 2 * Math.atan(
    Math.tan(verticalFov / 2) * Math.max(aspect, 0.45),
  );
  const limitingFov = Math.min(verticalFov, horizontalFov);

  const radius = clamp(
    (maxDistance + 9) / Math.sin(limitingFov / 2) * 1.12,
    105,
    760,
  );

  return { center, radius };
}

function makeStarSpriteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.28, 'rgba(255,255,255,.72)');
  gradient.addColorStop(0.7, 'rgba(255,255,255,.14)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makePlanetTexture(arch, seed) {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(width, height);

  const base = new THREE.Color(arch.color);
  const highlight = new THREE.Color(arch.rim);
  const deep = base.clone().multiplyScalar(0.42);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const v = y / height;
      const n1 = Math.sin(u * 23 + Math.sin(v * 11 + seed) * 2);
      const n2 = Math.sin(v * 29 + Math.cos(u * 17 + seed) * 1.7);
      const n3 = Math.sin((u + v) * 47 + seed * 0.003);
      const noise = n1 * 0.22 + n2 * 0.2 + n3 * 0.08;
      const land = clamp(0.5 + noise, 0, 1);

      const color = deep.clone().lerp(
        land > 0.48 ? base : highlight,
        land > 0.48 ? 0.72 : 0.18,
      );

      const shade = 0.76 + land * 0.25;
      const index = (y * width + x) * 4;
      image.data[index] = Math.round(color.r * shade * 255);
      image.data[index + 1] = Math.round(color.g * shade * 255);
      image.data[index + 2] = Math.round(color.b * shade * 255);
      image.data[index + 3] = 255;
    }
  }

  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function makeSelfStarTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const base = ctx.createLinearGradient(0, 0, 1024, 512);
  base.addColorStop(0, '#101d56');
  base.addColorStop(0.35, '#263b91');
  base.addColorStop(0.7, '#26336f');
  base.addColorStop(1, '#101a45');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 1024, 512);

  // 不规则的蓝紫色表面光带。
  for (let i = 0; i < 38; i += 1) {
    const y = rand(i * 13.7 + 2) * 512;
    const x = rand(i * 19.3 + 7) * 1024;
    const length = 90 + rand(i * 7.9 + 3) * 360;
    const height = 12 + rand(i * 3.7 + 8) * 54;
    const gradient = ctx.createLinearGradient(x, y, x + length, y + height);
    gradient.addColorStop(0, 'rgba(70,112,255,0)');
    gradient.addColorStop(0.5, `rgba(93,145,255,${0.08 + rand(i + 91) * 0.2})`);
    gradient.addColorStop(1, 'rgba(126,111,255,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(x, y, length, height, rand(i + 23) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 青色和淡紫色的细微星体纹理。
  for (let i = 0; i < 160; i += 1) {
    const x = rand(i * 4.17 + 17) * 1024;
    const y = rand(i * 5.31 + 29) * 512;
    const r = 1 + rand(i * 2.11 + 31) * 3.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = i % 3 === 0
      ? 'rgba(155,220,255,.24)'
      : 'rgba(190,175,255,.18)';
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function createRimGlowMaterial(hexColor) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: { uColor: { value: new THREE.Color(hexColor) } },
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

/**
 * 自我星体：
 * 蓝紫色实体核心、非规则极光光冠、漂浮晶体与柔和外晕。
 * 它是独立的象征性星体，不作为宇宙引力中心。
 */
function createSelfStar() {
  const group = new THREE.Group();
  const radius = 2.8;
  const texture = makeSelfStarTexture();

  const coreMaterial = new THREE.MeshStandardMaterial({
    map: texture,
    color: '#b9caff',
    emissive: '#263b80',
    emissiveMap: texture,
    emissiveIntensity: 0.38,
    roughness: 0.68,
    metalness: 0.12,
  });

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 72, 56),
    coreMaterial,
  );
  group.add(core);

  const rim = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.035, 56, 40),
    createRimGlowMaterial('#91aaff'),
  );
  group.add(rim);

  const innerGlow = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.17, 48, 36),
    new THREE.MeshBasicMaterial({
      color: '#536fe8',
      transparent: true,
      opacity: 0.085,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  group.add(innerGlow);

  // 多条不同高度、不同弧度的极光流，不组成封闭的固定轨道。
  const auroraColors = [
    '#83a8ff',
    '#6ed8ee',
    '#b6a5ff',
    '#d4c4ff',
    '#7bd5f0',
    '#e4bfe9',
  ];

  const ribbons = [];

  const ribbonSettings = [
    { phase: 0.1, height: 1.05, spread: 1.15, length: 1.8 },
    { phase: 1.2, height: -0.35, spread: 0.85, length: 1.55 },
    { phase: 2.25, height: 0.65, spread: 1.35, length: 1.7 },
    { phase: 3.15, height: -0.85, spread: 1.05, length: 1.5 },
    { phase: 4.35, height: 0.25, spread: 1.2, length: 1.85 },
    { phase: 5.25, height: -0.1, spread: 0.9, length: 1.65 },
  ];

  ribbonSettings.forEach((setting, index) => {
    const points = [];

    for (let j = 0; j <= 48; j += 1) {
      const t = j / 48;
      const angle =
        setting.phase +
        (t - 0.5) * setting.length +
        Math.sin(t * Math.PI * 2 + index) * 0.12;

      const spread =
        setting.spread +
        Math.sin(t * Math.PI) * (0.55 + rand(index + 2) * 0.3);

      const radial =
        radius * (1.13 + spread * 0.22 + Math.sin(t * Math.PI * 2) * 0.08);

      const y =
        setting.height +
        (t - 0.5) * radius * (1.7 + rand(index + 4) * 0.65) +
        Math.sin(t * Math.PI * 2 + setting.phase) * 0.42;

      points.push(new THREE.Vector3(
        Math.cos(angle) * radial,
        y,
        Math.sin(angle) * radial,
      ));
    }

    const curve = new THREE.CatmullRomCurve3(points);
    const geometry = new THREE.TubeGeometry(
      curve,
      64,
      index % 2 === 0 ? 0.052 : 0.034,
      7,
      false,
    );

    const material = new THREE.MeshBasicMaterial({
      color: auroraColors[index],
      transparent: true,
      opacity: 0.62 + rand(index + 11) * 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const ribbon = new THREE.Mesh(geometry, material);
    group.add(ribbon);
    ribbons.push(ribbon);
  });

  // 漂浮晶体：围绕星体松散分布，不形成规则环。
  const crystals = [];
  const crystalColors = [
    '#b8dfff',
    '#a8b5ff',
    '#d7c4ff',
    '#8de8f4',
    '#e8c9f2',
  ];

  for (let i = 0; i < 5; i += 1) {
    const crystalGroup = new THREE.Group();

    const geometry = new THREE.OctahedronGeometry(
      0.16 + rand(i * 7 + 3) * 0.13,
      0,
    );

    const material = new THREE.MeshStandardMaterial({
      color: crystalColors[i],
      emissive: crystalColors[i],
      emissiveIntensity: 0.7,
      metalness: 0.35,
      roughness: 0.24,
      transparent: true,
      opacity: 0.82,
    });

    const crystal = new THREE.Mesh(geometry, material);
    crystalGroup.add(crystal);

    const angle = i * 2.31 + 0.4;
    const distance = radius * (1.45 + rand(i + 19) * 0.65);

    crystalGroup.position.set(
      Math.cos(angle) * distance,
      (rand(i + 29) - 0.5) * radius * 2.7,
      Math.sin(angle) * distance,
    );

    crystalGroup.rotation.set(
      rand(i + 31) * Math.PI,
      rand(i + 37) * Math.PI,
      rand(i + 41) * Math.PI,
    );

    group.add(crystalGroup);
    crystals.push({
      group: crystalGroup,
      phase: i * 1.37,
      speed: 0.35 + rand(i + 47) * 0.35,
      baseY: crystalGroup.position.y,
    });
  }

  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.75, 40, 28),
    new THREE.MeshBasicMaterial({
      color: '#647fe8',
      transparent: true,
      opacity: 0.052,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  group.add(halo);

  const outerHalo = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 2.15, 32, 24),
    new THREE.MeshBasicMaterial({
      color: '#668bdc',
      transparent: true,
      opacity: 0.018,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  group.add(outerHalo);

  return {
    group,
    core,
    ribbons,
    crystals,
    halo,
    outerHalo,
    texture,
  };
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
.u-zoom{position:absolute;z-index:3;right:24px;bottom:24px;display:flex;gap:6px;align-items:center}
.u-zoom button,.u-locate{width:38px;height:38px;display:grid;place-items:center;background:#080e18d9;border:1px solid #263547;color:#e2e9f2;cursor:pointer}
.u-zoom span{font:10px monospace;color:#8d9fb3;min-width:52px;text-align:center}
.u-locate{position:absolute;z-index:3;right:24px;bottom:76px;width:auto;padding:0 13px;display:flex;align-items:center;gap:7px;border-radius:999px;font-size:11px}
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
@media(max-width:600px){.u-head{padding:18px 16px}.u-sub{max-width:230px;line-height:1.6}.u-switch button{padding:7px 9px;font-size:11px}.u-filters{left:14px;right:14px;bottom:62px}.u-count{left:16px;bottom:20px}.u-quality{right:14px;top:105px}.u-locate{right:14px;bottom:112px}.u-zoom{right:14px;bottom:18px}}
`;

export default function MemoryGalaxyPage({ onExitToHome }) {
  const navigate = useNavigate();
  const mountRef = useRef(null);

  const cameraStateRef = useRef({
    theta: 0.65,
    phi: 0.92,
    radius: 105,
    targetRadius: 105,
    target: new THREE.Vector3(0, 0, 0),
    desiredTarget: new THREE.Vector3(0, 0, 0),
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
      .then((data) => {
        if (alive) setEntries(Array.isArray(data) ? data : []);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const positions = useMemo(
    () => generateMemoryPositions(entries),
    [entries],
  );

  const planets = useMemo(
    () => seedPlanets(entries, positions),
    [entries, positions],
  );

  // 自我星体位置在组件生命周期内保持稳定。
  const selfPosition = useMemo(
    () => createInitialSelfStarPosition(),
    [],
  );

  const selectedPlanet = selected
    ? planets.find((p) => p.key === selected)
    : null;

  const universeFraming = useMemo(
    () => calculateUniverseFraming(
      planets,
      selfPosition,
      typeof window !== 'undefined'
        ? window.innerWidth / Math.max(window.innerHeight, 1)
        : 1.6,
    ),
    [planets, selfPosition],
  );

  useEffect(() => {
    cameraStateRef.current.moodFilter = moodFilter;
  }, [moodFilter]);

  // 关闭文章时回到整个宇宙，而不是固定回到坐标原点。
  useEffect(() => {
    const st = cameraStateRef.current;

    if (!selectedPlanet) {
      st.selectedKey = null;
      st.desiredTarget.copy(universeFraming.center);
      st.targetRadius = universeFraming.radius;
      setZoomPct(
        Math.round((universeFraming.radius / 105) * 100),
      );
      return;
    }

    st.selectedKey = selectedPlanet.key;
    st.desiredTarget.set(
      selectedPlanet.position.x,
      selectedPlanet.position.y,
      selectedPlanet.position.z,
    );
    st.targetRadius = Math.max(selectedPlanet.size * 5, 7);
    setZoomPct(Math.round((105 / st.targetRadius) * 100));
  }, [selectedPlanet, universeFraming]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return undefined;

    const quality = qualityMode === 'auto' ? autoQuality : qualityMode;
    const qualityConfig = {
      high: { dpr: 1.6, stars: 4200, segments: 56, antialias: true },
      standard: { dpr: 1.25, stars: 2200, segments: 48, antialias: true },
      light: { dpr: 1, stars: 900, segments: 36, antialias: false },
    }[quality] || {
      dpr: 1.25, stars: 2200, segments: 48, antialias: true,
    };

    const renderer = new THREE.WebGLRenderer({
      antialias: qualityConfig.antialias,
      powerPreference: 'high-performance',
    });

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, qualityConfig.dpr),
    );

    renderer.setSize(
      el.clientWidth || window.innerWidth,
      el.clientHeight || window.innerHeight,
    );

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      48,
      (el.clientWidth || window.innerWidth) /
        Math.max(el.clientHeight || window.innerHeight, 1),
      0.1,
      2200,
    );

    scene.add(new THREE.AmbientLight(0x52617d, 0.8));

    const directional = new THREE.DirectionalLight(0xdce8ff, 1.35);
    directional.position.set(-80, 55, 65);
    scene.add(directional);

    const starSprite = makeStarSpriteTexture();
    const starCount = qualityConfig.stars;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);

    const coreColor = new THREE.Color('#d8e6ff');
    const blueColor = new THREE.Color('#8daed8');
    const violetColor = new THREE.Color('#b29acb');

    for (let i = 0; i < starCount; i += 1) {
      const i3 = i * 3;
      const azimuth = rand(i * 8.13 + 13) * Math.PI * 2;
      const vertical = rand(i * 9.17 + 17) * 2 - 1;
      const horizontal = Math.sqrt(1 - vertical * vertical);
      const radius = 35 + Math.cbrt(rand(i * 7.31 + 11)) * 180;

      starPositions[i3] = Math.cos(azimuth) * horizontal * radius;
      starPositions[i3 + 1] = vertical * radius * 0.65;
      starPositions[i3 + 2] = Math.sin(azimuth) * horizontal * radius;

      const color = coreColor.clone().lerp(
        rand(i * 10.3) > 0.82 ? violetColor : blueColor,
        rand(i * 11.7) * 0.65,
      );

      starColors[i3] = color.r;
      starColors[i3 + 1] = color.g;
      starColors[i3 + 2] = color.b;
    }

    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(starPositions, 3),
    );
    starGeometry.setAttribute(
      'color',
      new THREE.BufferAttribute(starColors, 3),
    );

    const starMaterial = new THREE.PointsMaterial({
      size: 0.82,
      map: starSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const stars = new THREE.Points(starGeometry, starMaterial);
    scene.add(stars);

    // 自我星体使用组件级稳定坐标。
    const selfStar = createSelfStar();
    selfStar.group.position.set(
      selfPosition.x,
      selfPosition.y,
      selfPosition.z,
    );
    scene.add(selfStar.group);

    const selfLight = new THREE.PointLight('#8498ff', 18, 35, 2);
    selfLight.position.copy(selfStar.group.position);
    scene.add(selfLight);

    const nodes = [];

    planets.forEach((planet) => {
      const group = new THREE.Group();
      group.position.set(
        planet.position.x,
        planet.position.y,
        planet.position.z,
      );
      scene.add(group);

      const texture = makePlanetTexture(planet.archetype, planet.seed);
      const material = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.88,
        metalness: 0.015,
        emissive: planet.archetype.emissive
          ? new THREE.Color(planet.archetype.color).multiplyScalar(0.025)
          : new THREE.Color('#000000'),
      });

      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(
          planet.size,
          qualityConfig.segments,
          Math.max(20, Math.floor(qualityConfig.segments * 0.7)),
        ),
        material,
      );

      mesh.rotation.z = planet.tilt;
      mesh.userData = {
        key: planet.key,
        title: planet.title || '未命名的记忆',
        archetype: planet.archetype.name,
      };
      group.add(mesh);

      const rimMaterial = createRimGlowMaterial(planet.archetype.rim);
      const rim = new THREE.Mesh(
        new THREE.SphereGeometry(
          planet.size * 1.035,
          Math.max(20, qualityConfig.segments - 8),
          24,
        ),
        rimMaterial,
      );
      mesh.add(rim);

      let cloud = null;
      if (planet.archetype.clouds) {
        cloud = new THREE.Mesh(
          new THREE.SphereGeometry(
            planet.size * 1.018,
            Math.max(20, qualityConfig.segments - 8),
            24,
          ),
          new THREE.MeshBasicMaterial({
            color: '#d4e8f4',
            transparent: true,
            opacity: 0.055,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        mesh.add(cloud);
      }

      nodes.push({
        data: planet,
        group,
        mesh,
        material,
        texture,
        rim,
        cloud,
      });
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    let dragging = false;
    let moved = false;
    let lastX = 0;
    let lastY = 0;

    const pickPlanet = (clientX, clientY) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(
        nodes.map((node) => node.mesh),
        false,
      );

      return hits[0]?.object || null;
    };

    const onDown = (event) => {
      dragging = true;
      moved = false;
      lastX = event.clientX;
      lastY = event.clientY;
    };

    const onMove = (event) => {
      const state = cameraStateRef.current;

      if (!dragging) {
        const hit = pickPlanet(event.clientX, event.clientY);

        if (hit) {
          state.hoveredKey = hit.userData.key;
          setHoverInfo({
            x: event.clientX,
            y: event.clientY,
            title: hit.userData.title,
            archetype: hit.userData.archetype,
          });
        } else {
          state.hoveredKey = null;
          setHoverInfo(null);
        }
        return;
      }

      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;

      if (Math.hypot(dx, dy) > 4) moved = true;

      state.theta -= dx * 0.0052;
      state.phi = clamp(
        state.phi - dy * 0.0052,
        0.18,
        Math.PI - 0.18,
      );

      lastX = event.clientX;
      lastY = event.clientY;
    };

    const onUp = (event) => {
      if (!dragging) return;
      dragging = false;
      if (moved) return;

      const hit = pickPlanet(event.clientX, event.clientY);
      if (hit?.userData?.key) {
        setSelected(hit.userData.key);
      }
    };

    const onWheel = (event) => {
      event.preventDefault();
      const state = cameraStateRef.current;
      const hit = pickPlanet(event.clientX, event.clientY);

      if (hit) {
        const node = nodes.find(
          (item) => item.data.key === hit.userData.key,
        );
        if (node) {
          state.desiredTarget.copy(node.group.position);
        }
      }

      state.targetRadius = clamp(
        state.targetRadius * (event.deltaY > 0 ? 1.14 : 0.86),
        4,
        760,
      );

      setZoomPct(Math.round((105 / state.targetRadius) * 100));
    };

    const onResize = () => {
      const width = el.clientWidth || window.innerWidth;
      const height = Math.max(el.clientHeight || window.innerHeight, 1);

      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);

      // 屏幕比例变化时重新计算完整宇宙的合适镜头距离。
      if (!cameraStateRef.current.selectedKey) {
        const framing = calculateUniverseFraming(
          planets,
          selfPosition,
          width / height,
        );

        cameraStateRef.current.desiredTarget.copy(framing.center);
        cameraStateRef.current.targetRadius = framing.radius;
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);

    let raf = 0;
    let lastTime = performance.now();
    let fpsStart = performance.now();
    let fpsFrames = 0;
    let slowWindows = 0;
    let fastWindows = 0;
    let lastQualityChange = 0;

    const animate = (time) => {
      const dt = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;
      fpsFrames += 1;

      if (qualityMode === 'auto' && time - fpsStart >= 2200) {
        const fps = fpsFrames * 1000 / (time - fpsStart);

        if (fps < 27) {
          slowWindows += 1;
          fastWindows = 0;
        } else if (fps > 49) {
          fastWindows += 1;
          slowWindows = 0;
        } else {
          slowWindows = 0;
          fastWindows = 0;
        }

        if (
          time - lastQualityChange > 7000 &&
          slowWindows >= 2 &&
          autoQuality !== 'light'
        ) {
          setAutoQuality(autoQuality === 'high' ? 'standard' : 'light');
          lastQualityChange = time;
          slowWindows = 0;
        } else if (
          time - lastQualityChange > 10000 &&
          fastWindows >= 4 &&
          autoQuality !== 'high'
        ) {
          setAutoQuality(autoQuality === 'light' ? 'standard' : 'high');
          lastQualityChange = time;
          fastWindows = 0;
        }

        fpsStart = time;
        fpsFrames = 0;
      }

      stars.rotation.y += dt * 0.002;

      const state = cameraStateRef.current;

      nodes.forEach(({ data, mesh, cloud, group }) => {
        mesh.rotation.y += dt * data.spinSpeed;
        if (cloud) cloud.rotation.y += dt * data.spinSpeed * 1.2;

        const dimmed =
          state.moodFilter !== 'all' &&
          data.mood.key !== state.moodFilter;

        mesh.visible = !dimmed;

        if (mesh.children.length) {
          mesh.children.forEach((child) => {
            child.visible = !dimmed;
          });
        }

        if (state.selectedKey === data.key) {
          state.desiredTarget.copy(group.position);
        }
      });

      // 自我星体整体缓慢变化，不围绕其他星体运行。
      selfStar.group.rotation.y += dt * 0.045;
      selfStar.group.rotation.z = Math.sin(time * 0.00018) * 0.035;

      selfStar.ribbons.forEach((ribbon, index) => {
        ribbon.material.opacity =
          0.56 + Math.sin(time * 0.0007 + index * 1.7) * 0.14;
      });

      selfStar.crystals.forEach((crystal) => {
        crystal.group.position.y =
          crystal.baseY +
          Math.sin(time * 0.00055 * crystal.speed + crystal.phase) * 0.2;

        crystal.group.rotation.x += dt * 0.12 * crystal.speed;
        crystal.group.rotation.y += dt * 0.2 * crystal.speed;
      });

      selfStar.halo.material.opacity =
        0.045 + Math.sin(time * 0.00045) * 0.012;

      selfStar.outerHalo.material.opacity =
        0.016 + Math.sin(time * 0.00032 + 1.2) * 0.006;

      state.target.lerp(state.desiredTarget, 0.09);
      state.radius += (state.targetRadius - state.radius) * 0.09;

      if (!dragging && !state.selectedKey) {
        state.theta += dt * 0.008;
      }

      camera.position.set(
        state.target.x +
          state.radius * Math.sin(state.phi) * Math.sin(state.theta),
        state.target.y + state.radius * Math.cos(state.phi),
        state.target.z +
          state.radius * Math.sin(state.phi) * Math.cos(state.theta),
      );

      camera.lookAt(state.target);

      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };

    // 初次创建场景时就使用宏观宇宙镜头。
    if (!cameraStateRef.current.selectedKey) {
      cameraStateRef.current.desiredTarget.copy(universeFraming.center);
      cameraStateRef.current.targetRadius = universeFraming.radius;
    }

    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);

      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);

      starSprite.dispose();
      starGeometry.dispose();
      starMaterial.dispose();

      nodes.forEach(({ mesh, material, texture, rim, cloud }) => {
        mesh.geometry.dispose();
        material.dispose();
        texture.dispose();
        rim.geometry.dispose();
        rim.material.dispose();

        if (cloud) {
          cloud.geometry.dispose();
          cloud.material.dispose();
        }
      });

      // 释放自我星体的几何体、材质与贴图。
      const disposedMaterials = new Set();
      const disposedTextures = new Set();

      selfStar.group.traverse((object) => {
        if (object.geometry) object.geometry.dispose();

        if (!object.material) return;

        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];

        materials.forEach((material) => {
          if (disposedMaterials.has(material)) return;
          disposedMaterials.add(material);

          ['map', 'emissiveMap', 'bumpMap', 'alphaMap'].forEach((key) => {
            const texture = material[key];
            if (texture && !disposedTextures.has(texture)) {
              disposedTextures.add(texture);
              texture.dispose();
            }
          });

          material.dispose();
        });
      });

      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [
    planets,
    qualityMode,
    autoQuality,
    selfPosition,
    universeFraming,
  ]);

  const goList = () => {
    try {
      sessionStorage.setItem('memory_galaxy_dismissed', '1');
    } catch {}

    if (onExitToHome) onExitToHome();
    else navigate('/');
  };

  const locateSelfStar = () => {
    const state = cameraStateRef.current;

    state.selectedKey = null;
    state.desiredTarget.set(
      selfPosition.x,
      selfPosition.y,
      selfPosition.z,
    );
    state.targetRadius = 17;

    setSelected(null);
    setZoomPct(Math.round((105 / state.targetRadius) * 100));
  };

  return (
    <>
      <style>{CSS}</style>

      <main className="universe">
        <div ref={mountRef} className="u-mount" />

        {hoverInfo && !selectedPlanet && (
          <div
            className="u-hover"
            style={{ left: hoverInfo.x, top: hoverInfo.y }}
          >
            {hoverInfo.archetype} · {hoverInfo.title}
          </div>
        )}

        <header className="u-head">
          <div>
            <div className="u-kicker">
              THE UNIVERSE WITHIN · THREE.JS
            </div>
            <h1 className="u-title">内心宇宙</h1>
            <p className="u-sub">
              记忆在三维深空中自然分布，自我星体独立漂流。
            </p>
          </div>

          <div className="u-switch">
            <button type="button" className="is-active">
              <Orbit size={14} /> 内心宇宙
            </button>

            <button type="button" onClick={goList}>
              <ArrowLeft size={14} /> 返回 Blog
            </button>
          </div>
        </header>

        <button
          type="button"
          className="u-locate"
          onClick={locateSelfStar}
        >
          <LocateFixed size={14} />
          定位自我星体
        </button>

        <div className="u-filters">
          <button
            type="button"
            className={`u-chip ${moodFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => setMoodFilter('all')}
          >
            全部
          </button>

          {PALETTES.map((palette) => (
            <button
              key={palette.key}
              type="button"
              className={`u-chip ${
                moodFilter === palette.key ? 'is-active' : ''
              }`}
              onClick={() =>
                setMoodFilter((previous) =>
                  previous === palette.key ? 'all' : palette.key,
                )
              }
            >
              <i style={{ background: palette.color }} />
              {palette.label}
            </button>
          ))}
        </div>

        <div className="u-quality">
          <span>画质</span>

          <select
            value={qualityMode}
            onChange={(event) => setQualityMode(event.target.value)}
            aria-label="画质模式"
          >
            <option value="auto">
              自动（
              {autoQuality === 'high'
                ? '高'
                : autoQuality === 'standard'
                  ? '标准'
                  : '轻量'}
              ）
            </option>
            <option value="high">高画质</option>
            <option value="standard">标准画质</option>
            <option value="light">轻量画质</option>
          </select>
        </div>

        <div className="u-count">
          {moodFilter === 'all'
            ? planets.length
            : planets.filter((p) => p.mood.key === moodFilter).length}
          {' / '}
          {planets.length} MEMORY PLANETS
        </div>

        {moodFilter !== 'all' &&
          planets.every((p) => p.mood.key !== moodFilter) && (
            <div className="u-empty-filter">
              暂时没有归入这个情绪的记忆
            </div>
          )}

        <div className="u-zoom">
          <button
            aria-label="缩小"
            onClick={() => {
              const state = cameraStateRef.current;

              state.targetRadius = clamp(
                state.targetRadius * 1.25,
                4,
                760,
              );

              setZoomPct(Math.round((105 / state.targetRadius) * 100));
            }}
          >
            <ZoomOut size={16} />
          </button>

          <span>{zoomPct}%</span>

          <button
            aria-label="放大"
            onClick={() => {
              const state = cameraStateRef.current;

              state.targetRadius = clamp(
                state.targetRadius * 0.8,
                4,
                760,
              );

              setZoomPct(Math.round((105 / state.targetRadius) * 100));
            }}
          >
            <ZoomIn size={16} />
          </button>
        </div>

        {selectedPlanet && (
          <div className="u-overlay">
            <aside className="u-panel">
              <button
                className="u-close"
                onClick={() => setSelected(null)}
                aria-label="关闭"
              >
                <X size={18} />
              </button>

              <div
                className="u-mood"
                style={{ color: selectedPlanet.mood.color }}
              >
                ● {selectedPlanet.archetype.name} ·
                {selectedPlanet.mood.label}情绪
              </div>

              <h2>{selectedPlanet.title || '未命名的记忆'}</h2>

              <div className="u-date">
                {dateOf(selectedPlanet)}
              </div>

              <div className="u-excerpt">
                {selectedPlanet.excerpt ||
                  String(selectedPlanet.body || '')
                    .replace(/<[^>]*>/g, ' ')
                    .slice(0, 560)}
              </div>

              <div className="u-objects">
                {selectedPlanet.objects.map((object) => (
                  <span className="u-object" key={object.name}>
                    {object.icon} {object.name}
                  </span>
                ))}
              </div>

              <a
                className="u-read"
                href={`/post/${entryKey(selectedPlanet)}`}
                onClick={(event) => {
                  event.preventDefault();
                  navigate(`/post/${entryKey(selectedPlanet)}`);
                }}
              >
                <BookOpen size={15} />
                阅读这段记忆
                <ArrowUpRight size={15} />
              </a>
            </aside>
          </div>
        )}
      </main>
    </>
  );
}
