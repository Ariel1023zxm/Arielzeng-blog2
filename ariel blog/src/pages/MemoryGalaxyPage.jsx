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

// 真实天体原型库（Shader 里的 uArchetype 对应 0..6）
const ARCHETYPES = [
  { id: 0, name: '恒星', chip: '#f4c56a', base: [0.98, 0.72, 0.28], secondary: [1.0, 0.94, 0.76], rim: [1.0, 0.62, 0.18], ring: 0 },
  { id: 1, name: '类地星', chip: '#4f93c8', base: [0.16, 0.40, 0.72], secondary: [0.34, 0.56, 0.30], rim: [0.46, 0.76, 1.0], ring: 0 },
  { id: 2, name: '岩质月', chip: '#aeb4bc', base: [0.56, 0.57, 0.60], secondary: [0.30, 0.31, 0.34], rim: [0.78, 0.81, 0.86], ring: 0 },
  { id: 3, name: '赤铁星', chip: '#c96c49', base: [0.68, 0.31, 0.19], secondary: [0.36, 0.16, 0.12], rim: [0.92, 0.48, 0.30], ring: 0 },
  { id: 4, name: '气态巨星', chip: '#cfa172', base: [0.76, 0.56, 0.38], secondary: [0.45, 0.28, 0.20], rim: [0.92, 0.78, 0.62], ring: 0 },
  { id: 5, name: '环系星', chip: '#d8be8e', base: [0.80, 0.69, 0.50], secondary: [0.54, 0.45, 0.33], rim: [0.94, 0.85, 0.68], ring: 1 },
  { id: 6, name: '冰巨星', chip: '#5587d8', base: [0.22, 0.45, 0.84], secondary: [0.46, 0.74, 0.92], rim: [0.56, 0.82, 1.0], ring: 0 },
];

const PALETTES = [
  { key: 'bright', label: '明亮', color: '#e5b869', tint: 'rgba(229,184,105,.16)', words: ['开心', '快乐', '高兴', '幸福', '惊喜', '兴奋', '喜欢', '爱', 'bright', 'joy', 'happy'] },
  { key: 'calm', label: '平静', color: '#6ba4c9', tint: 'rgba(107,164,201,.14)', words: ['平静', '安静', '散步', '温柔', '治愈', '生活', '日常', '自然', 'calm', 'quiet'] },
  { key: 'low', label: '低潮', color: '#5c7ec4', tint: 'rgba(92,126,196,.15)', words: ['难过', '失落', '孤独', '忧郁', '遗憾', '疲惫', '焦虑', '伤心', 'sad', 'blue'] },
  { key: 'edge', label: '有棱角', color: '#c8725a', tint: 'rgba(200,114,90,.15)', words: ['生气', '愤怒', '吐槽', '烦', '崩溃', '不满', '反思', '争论', 'angry'] },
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

const GALAXY_TILT = 0.46;
const GALAXY_ROT = -0.5;

function getText(e) {
  return `${e?.title || ''} ${e?.tag || ''} ${e?.excerpt || ''} ${e?.body || ''}`;
}

function moodOf(e) {
  const t = getText(e).toLowerCase();
  const scores = PALETTES.map((p) => {
    const words = Array.isArray(p?.words) ? p.words : [];
    const score = words.reduce((acc, w) => acc + (t.includes(String(w).toLowerCase()) ? 1 : 0), 0);
    return { palette: p, score };
  });
  scores.sort((a, b) => b.score - a.score);
  return scores[0]?.score > 0 ? scores[0].palette : PALETTES[1];
}

function archetypeOf(e, mood, seed) {
  const t = getText(e).toLowerCase();
  if (t.includes('太阳') || t.includes('阳光') || t.includes('日出') || mood.key === 'bright' && rand(seed + 91) > 0.72) {
    return ARCHETYPES[0];
  }
  if (t.includes('海') || t.includes('森林') || t.includes('地球') || t.includes('雨')) {
    return ARCHETYPES[1];
  }
  if (t.includes('火星') || mood.key === 'edge') {
    return ARCHETYPES[3];
  }
  if (t.includes('海王星') || t.includes('天王星') || mood.key === 'low') {
    return ARCHETYPES[6];
  }
  const weights = [0.08, 0.22, 0.16, 0.14, 0.18, 0.10, 0.12];
  const r = rand(seed + 53);
  let acc = 0;
  for (let i = 0; i < ARCHETYPES.length; i += 1) {
    acc += weights[i];
    if (r <= acc) return ARCHETYPES[i];
  }
  return ARCHETYPES[2];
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

function toGalaxyCoords(dist, theta) {
  const gx = Math.cos(theta) * dist;
  const gy = Math.sin(theta) * dist * GALAXY_TILT;
  const cosR = Math.cos(GALAXY_ROT);
  const sinR = Math.sin(GALAXY_ROT);
  return { x: gx * cosR - gy * sinR, y: gx * sinR + gy * cosR };
}

function seedPlanets(entries) {
  const total = entries.length;
  const list = entries.map((e, i) => {
    const h = hash(e?.id ?? e?.slug ?? e?.title ?? i);
    const mood = moodOf(e);
    const archetype = archetypeOf(e, mood, h);
    const progress = (i + 0.5) / Math.max(total, 5);
    const arm = i % 2;
    const dist = 52 + Math.pow(progress, 0.72) * 340;
    const scatter = (rand(h + 13) - 0.5) * 1.1;
    const theta = arm * Math.PI + progress * 3.8 + scatter;
    const pos = toGalaxyCoords(dist, theta);
    const bodyLen = String(e?.body || e?.excerpt || '').length;
    const sizeBoost = clamp(Math.sqrt(bodyLen) * 0.16, 0, 5.5);

    return {
      ...(e && typeof e === 'object' ? e : {}),
      mood,
      archetype,
      objects: objectsOf(e),
      dist,
      theta,
      x: pos.x,
      y: pos.y,
      r: (archetype.id === 0 ? 22 : 17) + rand(h + 23) * 12 + sizeBoost,
      spin: rand(h + 29) * Math.PI * 2,
      speed: 0.04 + rand(h + 31) * 0.06,
      tilt: (rand(h + 37) - 0.5) * 0.45,
      phase: rand(h + 41) * Math.PI * 2,
      seed: h,
    };
  });

  for (let iter = 0; iter < 22; iter += 1) {
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i];
        const b = list[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = (a.r + b.r) * 1.65;
        const d = Math.hypot(dx, dy) || 0.001;
        if (d < minDist) {
          const push = (minDist - d) * 0.35;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }
  return list;
}

function buildNebulaDeposit(planets) {
  if (!planets.length || typeof document === 'undefined') return null;
  const size = 1800;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  if (!ctx) return null;

  const growth = clamp(planets.length / 18, 0.35, 1);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(GALAXY_ROT);
  ctx.scale(1, GALAXY_TILT);
  ctx.globalCompositeOperation = 'lighter';

  // 银河系核球（暖金）+ 旋臂（蓝紫/青）
  const core = ctx.createRadialGradient(0, 0, 6, 0, 0, 320);
  core.addColorStop(0, `rgba(255, 232, 186, ${(0.28 * growth).toFixed(3)})`);
  core.addColorStop(0.36, `rgba(212, 166, 112, ${(0.14 * growth).toFixed(3)})`);
  core.addColorStop(0.75, `rgba(74, 122, 198, ${(0.08 * growth).toFixed(3)})`);
  core.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, 320, 0, Math.PI * 2);
  ctx.fill();

  planets.forEach((p, idx) => {
    for (let k = 0; k < 6; k += 1) {
      const theta = p.theta + k * 0.14 + (rand(p.seed + k * 17) - 0.5) * 0.28;
      const dist = clamp(p.dist + (rand(p.seed + k * 29) - 0.5) * 58, 20, 480);
      const px = Math.cos(theta) * dist;
      const py = Math.sin(theta) * dist;
      const rad = 36 + rand(p.seed + k * 37) * 58;
      const g = ctx.createRadialGradient(px, py, 2, px, py, rad);
      const c = idx % 2 === 0 ? 'rgba(72, 134, 214,' : 'rgba(138, 102, 198,';
      g.addColorStop(0, `${c}${(0.075 * growth).toFixed(3)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < Math.min(220, 48 + planets.length * 6); i += 1) {
    const frac = rand(i * 19 + 301);
    const dist = 54 + frac * 370;
    const theta = (i % 2) * Math.PI + frac * 3.8 + 0.25;
    ctx.fillStyle = `rgba(3, 5, 11, ${(0.26 * growth).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(Math.cos(theta) * dist, Math.sin(theta) * dist, 24 + frac * 34, 5 + frac * 9, theta + Math.PI / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return off;
}

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
varying vec2 vUv;

uniform float uTime;
uniform float uSeed;
uniform float uArchetype; // 0 sun, 1 earth, 2 moon, 3 mars, 4 jupiter, 5 saturn, 6 neptune
uniform float uTilt;
uniform float uSelected;
uniform float uDimmed;
uniform vec3 uBaseCol;
uniform vec3 uSecCol;
uniform vec3 uRimCol;
uniform vec2 uLightDir;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  for (int i = 0; i < 5; i++) {
    v += a * noise2(p);
    p = p * 2.08 + vec2(13.7, 29.1);
    a *= 0.48;
  }
  return v;
}

void main() {
  vec2 p = (vUv - 0.5) * 5.2;
  float c = cos(uTilt);
  float s = sin(uTilt);
  vec2 pr = mat2(c, -s, s, c) * p;

  vec3 col = vec3(0.0);
  float alpha = 0.0;

  // 土星环系（仅 archetype 5）
  if (abs(uArchetype - 5.0) < 0.4) {
    vec2 rp = vec2(pr.x, pr.y * 3.8);
    float rDist = length(rp);
    float edgeFade = 1.0 - smoothstep(1.85, 2.35, length(p));
    float ringBand = smoothstep(1.24, 1.35, rDist) * (1.0 - smoothstep(1.84, 2.06, rDist));
    float cassini = 1.0 - 0.65 * exp(-pow((rDist - 1.62) * 28.0, 2.0));
    float shadow = 1.0 - 0.78 * exp(-pow((pr.x + 0.35) * 2.3, 2.0)) * step(pr.y, 0.2);
    float ringA = ringBand * cassini * edgeFade * 0.46 * shadow;
    col += mix(uRimCol, vec3(0.88, 0.82, 0.70), 0.5) * ringA;
    alpha = max(alpha, ringA);
  }

  float r2 = dot(p, p);
  if (r2 < 1.0) {
    float z = sqrt(1.0 - r2);
    vec3 n = normalize(vec3(p.x, p.y, z));
    float lon = atan(n.x, n.z) + uTime * 0.08 + uSeed * 6.2831;
    float lat = asin(clamp(n.y, -1.0, 1.0));

    vec3 surfCol = uBaseCol;
    float diff = 1.0;
    float earthshine = 0.04;

    if (abs(uArchetype - 0.0) < 0.4) {
      // 太阳：日面米粒组织 + 黑子 + 日冕边缘
      float gran = fbm(vec2(lon * 4.5 + uTime * 0.2, lat * 9.0 + uSeed * 12.0));
      float spots = smoothstep(0.22, 0.34, fbm(vec2(lon * 1.4 + uSeed * 5.0, lat * 2.8)));
      surfCol = mix(uRimCol * 0.75, uSecCol * 1.25, gran) * mix(0.45, 1.0, spots);
      diff = 0.75 + 0.35 * z;
      earthshine = 0.35;
    } else if (abs(uArchetype - 1.0) < 0.4) {
      // 地球：海洋 + 大陆 + 极冠 + 旋转云层
      float land = fbm(vec2(lon * 1.3 + uSeed * 7.0, lat * 2.4 - uSeed * 3.0));
      vec3 base = mix(uBaseCol * 0.72, uSecCol * 1.12, smoothstep(0.48, 0.58, land));
      float clouds = fbm(vec2(lon * 2.2 - uTime * 0.06 + uSeed * 11.0, lat * 4.6));
      float cloudMask = smoothstep(0.56, 0.78, clouds);
      float polar = smoothstep(1.05, 1.45, abs(lat));
      surfCol = mix(base, vec3(0.95, 0.96, 0.98), clamp(cloudMask * 0.75 + polar * 0.8, 0.0, 1.0));
      vec3 lightDir = normalize(vec3(uLightDir.x, uLightDir.y, 0.46));
      diff = smoothstep(-0.08, 0.62, dot(n, lightDir));
    } else if (abs(uArchetype - 4.0) < 0.4 || abs(uArchetype - 5.0) < 0.4) {
      // 木星 / 土星：纬向云带 + 风暴涡旋
      float turb = fbm(vec2(lon * 1.8 + uSeed * 9.0, lat * 4.5));
      float bands = sin(lat * 12.0 + turb * 4.2 + uSeed * 5.0) * 0.5 + 0.5;
      surfCol = mix(uSecCol, uBaseCol * 1.22, bands);
      vec3 lightDir = normalize(vec3(uLightDir.x, uLightDir.y, 0.46));
      diff = smoothstep(-0.1, 0.62, dot(n, lightDir));
    } else if (abs(uArchetype - 6.0) < 0.4) {
      // 海王星 / 天王星：冰蓝带纹 + 高空薄雾
      float bands = sin(lat * 8.0 + fbm(vec2(lon * 1.5, lat * 5.0 + uSeed * 4.0)) * 2.4) * 0.5 + 0.5;
      surfCol = mix(uBaseCol, uSecCol, bands * 0.65);
      vec3 lightDir = normalize(vec3(uLightDir.x, uLightDir.y, 0.46));
      diff = smoothstep(-0.1, 0.62, dot(n, lightDir));
    } else {
      // 月球 / 火星：环形山与岩质沟壑
      float n1 = fbm(vec2(lon * 1.5 + uSeed * 8.0, lat * 3.0));
      float n2 = noise2(vec2(lon * 9.0, lat * 9.0 + uSeed * 15.0));
      surfCol = mix(uSecCol, uBaseCol * 1.15, clamp(n1 * 0.8 + n2 * 0.2, 0.0, 1.0));
      vec3 lightDir = normalize(vec3(uLightDir.x, uLightDir.y, 0.44));
      diff = smoothstep(-0.08, 0.58, dot(n, lightDir));
    }

    float ringShadow = 1.0;
    if (abs(uArchetype - 5.0) < 0.4) {
      float ry = abs(pr.y * 3.8);
      ringShadow = 1.0 - 0.42 * smoothstep(1.26, 1.45, ry) * (1.0 - smoothstep(1.78, 2.04, ry));
    }

    float fresnel = pow(1.0 - z, 3.6);
    col = surfCol * (earthshine + diff * 1.15) * ringShadow + uRimCol * fresnel * (abs(uArchetype - 0.0) < 0.4 ? 0.65 : 0.34);
    alpha = 1.0;
  } else {
    float dist = sqrt(r2);
    float glowPow = abs(uArchetype - 0.0) < 0.4 ? 3.2 : 6.4;
    float glowAmp = abs(uArchetype - 0.0) < 0.4 ? 0.45 : 0.16;
    float halo = exp(-(dist - 1.0) * glowPow) * glowAmp;
    col = max(col, uRimCol * halo);
    alpha = max(alpha, halo);
  }

  if (uSelected > 0.5) {
    float ringSel = smoothstep(0.03, 0.0, abs(sqrt(r2) - 1.14));
    col += vec3(0.95, 0.97, 1.0) * ringSel * 0.65;
    alpha = max(alpha, ringSel * 0.75);
  }

  float dimFactor = uDimmed > 0.5 ? 0.2 : 1.0;
  gl_FragColor = vec4(col * dimFactor, alpha * dimFactor);
}
`;

function createWebGLPlanetRenderer(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };

  const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vs || !fs) return null;

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

  const aPos = gl.getAttribLocation(prog, 'aPos');
  const loc = {
    uTime: gl.getUniformLocation(prog, 'uTime'),
    uSeed: gl.getUniformLocation(prog, 'uSeed'),
    uArchetype: gl.getUniformLocation(prog, 'uArchetype'),
    uTilt: gl.getUniformLocation(prog, 'uTilt'),
    uSelected: gl.getUniformLocation(prog, 'uSelected'),
    uDimmed: gl.getUniformLocation(prog, 'uDimmed'),
    uBaseCol: gl.getUniformLocation(prog, 'uBaseCol'),
    uSecCol: gl.getUniformLocation(prog, 'uSecCol'),
    uRimCol: gl.getUniformLocation(prog, 'uRimCol'),
    uLightDir: gl.getUniformLocation(prog, 'uLightDir'),
  };

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    draw(x, y, radius, planet, time, selected, dimmed) {
      const box = Math.ceil(radius * 5.2);
      if (box < 4) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
      const ch = canvas.height;
      const sx = Math.round((x - box * 0.5) * dpr);
      const sy = Math.round((ch / dpr - (y + box * 0.5)) * dpr);
      const sw = Math.round(box * dpr);
      const sh = Math.round(box * dpr);

      gl.viewport(sx, sy, sw, sh);
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      const arch = planet.archetype || ARCHETYPES[2];
      gl.uniform1f(loc.uTime, time + planet.spin);
      gl.uniform1f(loc.uSeed, (planet.seed % 1000) / 1000);
      gl.uniform1f(loc.uArchetype, arch.id);
      gl.uniform1f(loc.uTilt, planet.tilt);
      gl.uniform1f(loc.uSelected, selected ? 1 : 0);
      gl.uniform1f(loc.uDimmed, dimmed ? 1 : 0);
      gl.uniform3f(loc.uBaseCol, arch.base[0], arch.base[1], arch.base[2]);
      gl.uniform3f(loc.uSecCol, arch.secondary[0], arch.secondary[1], arch.secondary[2]);
      gl.uniform3f(loc.uRimCol, arch.rim[0], arch.rim[1], arch.rim[2]);
      gl.uniform2f(loc.uLightDir, -0.82, 0.54);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    },
    clear() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
  };
}

const CSS = `
.universe{position:relative;z-index:1;height:100svh;min-height:620px;overflow:hidden;background:radial-gradient(ellipse at 50% 48%,#0d1526 0%,#04070f 62%,#010205 100%);color:#e8eef7;font-family:var(--sans,Arial,sans-serif)}
.universe canvas.u-bg,.universe canvas.u-gl{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:default}
.universe canvas.u-gl{z-index:1}
.universe canvas:active{cursor:grabbing}
.u-head{position:absolute;z-index:3;top:0;left:0;right:0;padding:24px clamp(20px,4vw,54px);display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;pointer-events:none}.u-head>*{pointer-events:auto}.u-kicker{font:10px monospace;letter-spacing:.2em;color:#8ba0b8}.u-title{font:400 clamp(26px,3vw,38px)/1.2 Georgia,serif;margin:8px 0 5px;color:#f2f5f9}.u-sub{font-size:12px;color:#8d9fb3;margin:0}
.u-switch{display:inline-flex;border:1px solid #263547;background:#080e18d9;border-radius:999px;padding:3px}
.u-switch button{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;color:#93a6bc;padding:7px 12px;border-radius:999px;font-size:12px;cursor:pointer}
.u-switch button.is-active{background:#192738;color:#f2f5f9;font-weight:600}
.u-filters{position:absolute;z-index:3;left:clamp(20px,4vw,54px);bottom:54px;display:flex;gap:6px;flex-wrap:wrap}
.u-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;border:1px solid #243345;background:#080e18c9;color:#c5d1df;font-size:11px;cursor:pointer}
.u-chip.is-active{border-color:#93b0cf;color:#fff;background:#162231}
.u-chip i{width:7px;height:7px;border-radius:50%}
.u-count{position:absolute;z-index:3;left:clamp(20px,4vw,54px);bottom:24px;color:#73869c;font:11px monospace;letter-spacing:.1em}
.u-zoom{position:absolute;z-index:3;right:24px;bottom:24px;display:flex;gap:6px;align-items:center}.u-zoom button{width:38px;height:38px;display:grid;place-items:center;background:#080e18d9;border:1px solid #263547;color:#e2e9f2;cursor:pointer}.u-zoom span{font:10px monospace;color:#8d9fb3;min-width:38px;text-align:center}
.u-panel-wrap{position:absolute;z-index:6;inset:0;display:flex;background:#02040988;backdrop-filter:blur(6px)}.u-panel{width:min(430px,100%);height:100%;overflow:auto;padding:30px clamp(22px,4vw,42px);background:linear-gradient(155deg,#0d1522f7,#050911fa);border-right:1px solid #253447;box-shadow:20px 0 80px #000a}.u-panel-top{display:flex;justify-content:space-between;align-items:center;color:#879bb2;font:10px monospace;letter-spacing:.16em}.u-panel-top button{background:transparent;border:1px solid #253447;color:#e2e9f2;width:36px;height:36px;cursor:pointer}.u-planet-preview{height:205px;display:grid;place-items:center;margin:20px 0 14px;position:relative}.u-planet-preview:before{content:'';position:absolute;width:190px;height:190px;border-radius:50%;background:var(--mood-glow);filter:blur(32px)}.u-planet-preview canvas{position:relative;width:190px;height:190px}.u-mood{font:10px monospace;letter-spacing:.16em;color:var(--mood)}.u-panel h2{font:400 28px/1.35 Georgia,serif;color:#f2f5f9;margin:12px 0}.u-date{font:11px monospace;color:#73869c}.u-excerpt{font:16px/1.9 Georgia,serif;color:#bcc8d6;white-space:pre-wrap;margin:24px 0}.u-objects{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 24px}.u-object{padding:7px 10px;border:1px solid #253447;border-radius:20px;color:#c5d1df;font-size:12px}.u-read{display:inline-flex;gap:9px;align-items:center;background:#e4ebf3;color:#08101b;padding:12px 16px;text-decoration:none;font-size:13px}.u-empty{position:absolute;z-index:2;inset:0;display:grid;place-items:center;text-align:center;color:#95a8be;pointer-events:none}.u-empty strong{display:block;font:26px Georgia,serif;color:#e5ecf4;margin-bottom:10px}.u-empty p{font-size:12px;line-height:1.8;max-width:300px}
.u-crash{min-height:100svh;background:#090d16;color:#f3d2d2;padding:32px;font-family:monospace;white-space:pre-wrap}
@media(max-width:640px){.universe{min-height:560px}.u-head{padding:18px}.u-sub{max-width:220px;line-height:1.6}.u-filters{bottom:48px;left:18px}.u-count{left:18px;bottom:18px}.u-zoom{right:16px;bottom:16px}.u-panel{width:100%;border-right:0}.u-planet-preview{height:180px}}
`;

function MemoryGalaxyInner({ onExitToHome }) {
  const navigate = useNavigate();
  const bgCanvasRef = useRef(null);
  const glCanvasRef = useRef(null);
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

  const planets = useMemo(() => seedPlanets(entries), [entries]);
  const selectedPlanet = selected
    ? planets.find((p, i) => String(p.id ?? p.slug ?? p.title ?? i) === String(selected))
    : null;

  const drawPreview = useCallback(() => {
    const c = previewRef.current;
    if (!c) return;
    if (!c._glRenderer) c._glRenderer = createWebGLPlanetRenderer(c);
    const r = c._glRenderer;
    if (!r || !selectedPlanet) return;
    r.clear();
    r.draw(95, 95, 39, selectedPlanet, performance.now() * 0.00045, true, false);
  }, [selectedPlanet]);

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
    const bgCanvas = bgCanvasRef.current;
    const glCanvas = glCanvasRef.current;
    if (!bgCanvas || !glCanvas) return;
    const bgCtx = bgCanvas.getContext('2d');
    if (!bgCtx) return;
    const glRenderer = createWebGLPlanetRenderer(glCanvas);

    let w = 0;
    let h = 0;
    let last = 0;
    let elapsed = 0;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const bgStars = Array.from({ length: 520 }, (_, i) => ({
      nx: rand(i + 501),
      ny: rand(i + 901),
      alpha: 0.12 + rand(i + 1301) * 0.65,
      r: 0.3 + rand(i + 1701) * 1.1,
      phase: rand(i + 2101) * Math.PI * 2,
      warm: i % 4 === 0,
    }));
    const deposit = buildNebulaDeposit(planets);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
      w = bgCanvas.clientWidth || window.innerWidth;
      h = bgCanvas.clientHeight || window.innerHeight;
      bgCanvas.width = Math.round(w * dpr);
      bgCanvas.height = Math.round(h * dpr);
      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      glCanvas.width = Math.round(w * dpr);
      glCanvas.height = Math.round(h * dpr);
    };
    resize();
    window.addEventListener('resize', resize);

    const onDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      drag.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, cx: camera.current.x, cy: camera.current.y, moved: false };
      try {
        glCanvas.setPointerCapture(e.pointerId);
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
      const rect = glCanvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const cam = camera.current;
      const t = frameRef.current;
      let bestKey = '';
      let bestDistance = Infinity;

      planets.forEach((p, i) => {
        if (moodFilter !== 'all' && p.mood.key !== moodFilter) return;
        const pos = toGalaxyCoords(p.dist, p.theta + t * 0.008);
        const px = (pos.x - cam.x) * cam.zoom + w / 2;
        const py = (pos.y - cam.y) * cam.zoom + h / 2;
        const hitRadius = Math.max(p.r * cam.zoom + 14, 32);
        const distance = Math.hypot(sx - px, sy - py);
        if (distance <= hitRadius && distance < bestDistance) {
          bestKey = String(p.id ?? p.slug ?? p.title ?? i);
          bestDistance = distance;
        }
      });
      if (bestKey) setSelected(bestKey);
    };

    const onCancel = (e) => {
      if (drag.current?.pointerId === e.pointerId) drag.current = null;
    };

    const onWheel = (e) => {
      e.preventDefault();
      camera.current.targetZoom = clamp(camera.current.targetZoom * (e.deltaY > 0 ? 0.9 : 1.1), 0.45, 2.5);
      setZoom(Number(camera.current.targetZoom.toFixed(2)));
    };

    glCanvas.addEventListener('pointerdown', onDown);
    glCanvas.addEventListener('pointermove', onMove);
    glCanvas.addEventListener('pointerup', onUp);
    glCanvas.addEventListener('pointercancel', onCancel);
    glCanvas.addEventListener('wheel', onWheel, { passive: false });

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

      bgCtx.fillStyle = '#03060d';
      bgCtx.fillRect(0, 0, w, h);

      const cam = camera.current;
      cam.zoom += (cam.targetZoom - cam.zoom) * 0.12;

      for (const s of bgStars) {
        const tw = 0.72 + Math.sin(t * 0.8 + s.phase) * 0.28;
        bgCtx.fillStyle = s.warm
          ? `rgba(248, 224, 184, ${(s.alpha * tw).toFixed(3)})`
          : `rgba(198, 222, 248, ${(s.alpha * tw).toFixed(3)})`;
        bgCtx.beginPath();
        bgCtx.arc(s.nx * w, s.ny * h, s.r, 0, Math.PI * 2);
        bgCtx.fill();
      }

      if (deposit) {
        bgCtx.save();
        bgCtx.translate(w / 2, h / 2);
        bgCtx.scale(cam.zoom, cam.zoom);
        bgCtx.rotate(t * 0.008);
        bgCtx.translate(-cam.x, -cam.y);
        bgCtx.globalAlpha = clamp(0.45 + planets.length / 22, 0.45, 0.96);
        bgCtx.drawImage(deposit, -deposit.width / 2, -deposit.height / 2);
        bgCtx.restore();
      }

      if (glRenderer) {
        glRenderer.clear();
        planets.forEach((p, i) => {
          const pos = toGalaxyCoords(p.dist, p.theta + t * 0.008);
          const x = (pos.x - cam.x) * cam.zoom + w / 2;
          const y = (pos.y - cam.y) * cam.zoom + h / 2;
          const r = p.r * cam.zoom;
          if (x < -r * 5 || x > w + r * 5 || y < -r * 5 || y > h + r * 5) return;
          const key = String(p.id ?? p.slug ?? p.title ?? i);
          const dimmed = moodFilter !== 'all' && p.mood.key !== moodFilter;
          glRenderer.draw(x, y, r, p, t * p.speed, key === selected, dimmed);
        });
      }

      frameId = requestAnimationFrame(render);
    };

    let frameId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
      glCanvas.removeEventListener('pointerdown', onDown);
      glCanvas.removeEventListener('pointermove', onMove);
      glCanvas.removeEventListener('pointerup', onUp);
      glCanvas.removeEventListener('pointercancel', onCancel);
      glCanvas.removeEventListener('wheel', onWheel);
    };
  }, [planets, selected, moodFilter]);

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
        <canvas ref={bgCanvasRef} className="u-bg" aria-hidden="true" />
        <canvas ref={glCanvasRef} className="u-gl" aria-label="可点击探索的记忆星球宇宙" />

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
                <span>{selectedPlanet.archetype.name} / {selectedPlanet.mood.label}</span>
                <button onClick={() => setSelected(null)} aria-label="关闭">
                  <X size={17} />
                </button>
              </div>
              <div className="u-planet-preview" style={{ '--mood-glow': selectedPlanet.mood.tint }}>
                <canvas ref={previewRef} width="190" height="190" />
              </div>
              <div className="u-mood" style={{ '--mood': selectedPlanet.mood.color, color: selectedPlanet.mood.color }}>
                ● {selectedPlanet.archetype.name} · {selectedPlanet.mood.label}情绪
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
