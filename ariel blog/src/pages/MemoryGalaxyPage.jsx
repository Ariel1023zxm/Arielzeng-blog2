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
  return `${e?.title \vert{}\vert{} ''}${e?.tag || ''} ${e?.excerpt \vert{}\vert{} ''}${e?.body || ''}`;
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
  core.addColorStop(0, `rgba(255, 232, 186, ${(0.28 * growth).toFixed(3)})`); core.addColorStop(0.36, `rgba(212, 166, 112, ${(0.14 * growth).toFixed(3)})`);
  core.addColorStop(0.75, `rgba(74, 122, 198, ${(0.08 * growth).toFixed(3)})`); core.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = core; ctx.beginPath(); ctx.arc(0, 0, 320, 0, Math.PI * 2); ctx.fill();  planets.forEach((p, idx) => { for (let k = 0; k < 6; k += 1) { const theta = p.theta + k * 0.14 + (rand(p.seed + k * 17) - 0.5) * 0.28; const dist = clamp(p.dist + (rand(p.seed + k * 29) - 0.5) * 58, 20, 480); const px = Math.cos(theta) * dist; const py = Math.sin(theta) * dist; const rad = 36 + rand(p.seed + k * 37) * 58; const g = ctx.createRadialGradient(px, py, 2, px, py, rad); const c = idx \% 2 === 0 ? 'rgba(72, 134, 214,' : 'rgba(138, 102, 198,'; g.addColorStop(0, `${c}${(0.075 * growth).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill(); } });  ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < Math.min(220, 48 + planets.length * 6); i += 1) { const frac = rand(i * 19 + 301); const dist = 54 + frac * 370; const theta = (i \% 2) * Math.PI + frac * 3.8 + 0.25; ctx.fillStyle = `rgba(3, 5, 11, ${(0.26 * growth).toFixed(3)})`;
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
.u-chip.is-active{border-color:#
