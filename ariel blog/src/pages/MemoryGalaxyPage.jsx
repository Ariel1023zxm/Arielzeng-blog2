import React, { useEffect, useMemo, useRef, useState } from 'react';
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

// 写实天体原型（0 恒星, 1 类地, 2 岩质月, 3 赤铁, 4 气态巨星, 5 环系星, 6 冰巨星）
const ARCHETYPES = [
  { id: 0, name: '恒星', chip: '#f4c56a', base: [0.98, 0.70, 0.24], sec: [1.0, 0.95, 0.80], rim: [1.0, 0.58, 0.14] },
  { id: 1, name: '类地星', chip: '#5ca4d6', base: [0.09, 0.27, 0.54], sec: [0.24, 0.38, 0.29], rim: [0.48, 0.78, 1.0] },
  { id: 2, name: '岩质月', chip: '#b5bcc6', base: [0.62, 0.64, 0.68], sec: [0.22, 0.24, 0.28], rim: [0.86, 0.90, 0.96] },
  { id: 3, name: '赤铁星', chip: '#cf7453', base: [0.66, 0.28, 0.17], sec: [0.28, 0.12, 0.09], rim: [0.95, 0.54, 0.35] },
  { id: 4, name: '气态巨星', chip: '#d6a97c', base: [0.78, 0.58, 0.40], sec: [0.38, 0.23, 0.16], rim: [0.96, 0.84, 0.68] },
  { id: 5, name: '环系星', chip: '#dec596', base: [0.82, 0.72, 0.54], sec: [0.48, 0.39, 0.29], rim: [0.96, 0.89, 0.74] },
  { id: 6, name: '冰巨星', chip: '#5c94e0', base: [0.18, 0.42, 0.78], sec: [0.48, 0.76, 0.94], rim: [0.62, 0.88, 1.0] },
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
  return found.length ? found.slice(0, 7) : [{ icon: '✦', name: '未命名的风景' }];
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
    const orbitRadius = 8.2 + i * 2.35 + rand(h + 17) * 1.1;
    const angle = i * 2.39996 + rand(h + 29) * 0.45;
    const inclination = (rand(h + 37) - 0.5) * 0.12;
    const bodyLen = String(e?.body || e?.excerpt || '').length;
    const size = (archetype.id === 0 ? 2.25 : archetype.id === 4 ? 1.92 : 1.42) + rand(h + 23) * 0.55 + clamp(Math.sqrt(bodyLen) * 0.03, 0, 0.55);
    const orbitSpeed = 2.2 / Math.pow(orbitRadius, 1.05);
    const spinSpeed = 0.25 + rand(h + 43) * 0.4;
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
      tilt: (rand(h + 59) - 0.5) * 0.42,
      seed: h,
    };
  });
}

function project3D(pos, camPos, forward, right, up, fovRad, aspect, width, height) {
  const dx = pos[0] - camPos[0];
  const dy = pos[1] - camPos[1];
  const dz = pos[2] - camPos[2];
  const cx = dx * right[0] + dy * right[1] + dz * right[2];
  const cy = dx * up[0] + dy * up[1] + dz * up[2];
  const cz = dx * forward[0] + dy * forward[1] + dz * forward[2];
  if (cz <= 0.2) return null;
  const tanHalf = Math.tan(fovRad * 0.5);
  const sx = (cx / (cz * tanHalf * aspect)) * 0.5 + 0.5;
  const sy = (-cy / (cz * tanHalf)) * 0.5 + 0.5;
  return { x: sx * width, y: sy * height, z: cz, scale: 1 / (cz * tanHalf) };
}

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

// 写实着色器：域扭曲云层、微弱凹凸光照、晨昏线次表面散射与环系阴影
const FRAG_SRC = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uSeed;
uniform float uArchetype;
uniform float uTilt;
uniform float uDimmed;
uniform vec3 uBase;
uniform vec3 uSec;
uniform vec3 uRim;
uniform vec3 uLightDir;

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
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float fbm(vec2 p) {
  float v = 0.0; float a = 0.52;
  for (int i = 0; i < 6; i++) {
    v += a * noise2(p);
    p = p * 2.07 + vec2(17.3, 29.1);
    a *= 0.48;
  }
  return v;
}

void main() {
  vec2 p = (vUv - 0.5) * 5.2;
  float c = cos(uTilt); float s = sin(uTilt);
  vec2 pr = mat2(c, -s, s, c) * p;
  vec3 col = vec3(0.0);
  float alpha = 0.0;

  if (abs(uArchetype - 5.0) < 0.4) {
    float rDist = length(vec2(pr.x, pr.y * 3.8));
    float edgeFade = 1.0 - smoothstep(1.85, 2.35, length(p));
    float ringBand = smoothstep(1.24, 1.35, rDist) * (1.0 - smoothstep(1.84, 2.06, rDist));
    float cassini = 1.0 - 0.7 * exp(-pow((rDist - 1.62) * 32.0, 2.0));
    float fine = 0.75 + 0.25 * sin(rDist * 64.0 + uSeed * 20.0);
    float shadow = 1.0 - 0.82 * exp(-pow((pr.x + 0.35) * 2.3, 2.0)) * step(pr.y, 0.2);
    float ringA = ringBand * cassini * fine * edgeFade * 0.52 * shadow;
    col += mix(uRim, vec3(0.94, 0.88, 0.76), 0.55) * ringA;
    alpha = max(alpha, ringA);
  }

  float r2 = dot(p, p);
  if (r2 < 1.0) {
    float z = sqrt(1.0 - r2);
    vec3 n = normalize(vec3(p.x, p.y, z));
    float lon = atan(n.x, n.z) + uTime * 0.14 + uSeed * 6.2831;
    float lat = asin(clamp(n.y, -1.0, 1.0));
    vec2 sphUv = vec2(lon * 1.45, lat * 2.75);

    // 域扭曲生成更细腻的海岸线与气旋
    vec2 q = vec2(
      fbm(sphUv + vec2(uSeed * 5.1, 1.7)),
      fbm(sphUv + vec2(8.3, uSeed * 9.2 + 2.8))
    );
    float warp = fbm(sphUv + 2.4 * q);

    vec3 surfCol = uBase;
    float diff = 1.0;
    float ambient = 0.04;
    float bump = 0.0;

    if (abs(uArchetype - 0.0) < 0.4) {
      float gran = fbm(sphUv * 3.6 + vec2(uTime * 0.25, -uTime * 0.12));
      float spots = smoothstep(0.28, 0.55, warp);
      surfCol = mix(uRim * 0.72, uSec * 1.32, gran) * mix(0.55, 1.08, spots);
      diff = 0.8 + 0.3 * z;
      ambient = 0.42;
    } else if (abs(uArchetype - 1.0) < 0.4) {
      // 更克制的深海/大陆过渡 + 丝状云层 + 极地冰盖
      float oceanDepth = smoothstep(0.32, 0.52, warp);
      vec3 deepSea = uBase * 0.58;
      vec3 shelf = mix(uBase, uRim, 0.28);
      vec3 landCol = mix(uSec * 0.75, vec3(0.46, 0.43, 0.34), smoothstep(0.58, 0.76, warp));
      vec3 baseMix = mix(deepSea, shelf, oceanDepth);
      float landMask = smoothstep(0.53, 0.60, warp);
      baseMix = mix(baseMix, landCol, landMask);

      float clouds = fbm(vec2(lon * 2.4 - uTime * 0.08 + q.x * 1.6, lat * 4.8 + q.y * 1.2));
      float cloudAlpha = smoothstep(0.54, 0.82, clouds) * 0.82;
      float polar = smoothstep(1.12, 1.48, abs(lat) + (q.x - 0.5) * 0.18);
      surfCol = mix(baseMix, vec3(0.95, 0.97, 1.0), clamp(cloudAlpha + polar * 0.7, 0.0, 1.0));
      bump = (landMask * 0.25 + clouds * 0.18);
      vec3 ld = normalize(uLightDir + vec3(bump * 0.25, bump * 0.18, 0.0));
      diff = smoothstep(-0.14, 0.68, dot(n, ld));
    } else if (abs(uArchetype - 4.0) < 0.4 || abs(uArchetype - 5.0) < 0.4 || abs(uArchetype - 6.0) < 0.4) {
      float bands = sin(lat * 13.0 + warp * 4.4 + uSeed * 6.0) * 0.5 + 0.5;
      float eddies = fbm(vec2(lon * 3.8 + warp * 2.2, lat * 9.0));
      surfCol = mix(uSec * 0.85, uBase * 1.24, clamp(bands * 0.72 + eddies * 0.28, 0.0, 1.0));
      vec3 ld = normalize(uLightDir);
      diff = smoothstep(-0.14, 0.66, dot(n, ld));
    } else {
      float craters = fbm(sphUv * 2.8 + warp * 1.2);
      float micro = noise2(sphUv * 18.0 + uSeed * 19.0);
      surfCol = mix(uSec * 0.72, uBase * 1.18, clamp(craters * 0.82 + micro * 0.18, 0.0, 1.0));
      vec3 ld = normalize(uLightDir + vec3((craters - 0.5) * 0.35, (micro - 0.5) * 0.2, 0.0));
      diff = smoothstep(-0.12, 0.64, dot(n, ld));
    }

    float fresnel = pow(1.0 - z, 3.3);
    float sss = pow(clamp(1.0 - abs(dot(n, normalize(uLightDir))), 0.0, 1.0), 2.5) * 0.12;
    col = surfCol * (ambient + diff * 1.22 + sss) + uRim * fresnel * 0.45;
    alpha = 1.0;
  } else {
    float dist = sqrt(r2);
    float glowPow = abs(uArchetype - 0.0) < 0.4 ? 2.8 : 5.4;
    float glowAmp = abs(uArchetype - 0.0) < 0.4 ? 0.56 : 0.22;
    float halo = exp(-(dist - 1.0) * glowPow) * glowAmp;
    col = max(col, uRim * halo);
    alpha = max(alpha, halo);
  }

  float dim = uDimmed > 0.5 ? 0.16 : 1.0;
  gl_FragColor = vec4(col * dim, alpha * dim);
}
`;

function createGLRenderer(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { gl.deleteShader(sh); return null; }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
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
    uDimmed: gl.getUniformLocation(prog, 'uDimmed'),
    uBase: gl.getUniformLocation(prog, 'uBase'),
    uSec: gl.getUniformLocation(prog, 'uSec'),
    uRim: gl.getUniformLocation(prog, 'uRim'),
    uLightDir: gl.getUniformLocation(prog, 'uLightDir'),
  };
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return {
    clear() { gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); },
    draw(x, y, radiusPx, planet, time, lightDir, dimmed) {
      const box = Math.ceil(radiusPx * 5.2);
      if (box < 4) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.0);
      const sx = Math.round((x - box * 0.5) * dpr);
      const sy = Math.round((canvas.height / dpr - (y + box * 0.5)) * dpr);
      const sw = Math.round(box * dpr);
      const sh = Math.round(box * dpr);
      gl.viewport(sx, sy, sw, sh);
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      const a = planet.archetype;
      gl.uniform1f(loc.uTime, time + planet.spinSpeed * 10);
      gl.uniform1f(loc.uSeed, (planet.seed % 1000) / 1000);
      gl.uniform1f(loc.uArchetype, a.id);
      gl.uniform1f(loc.uTilt, planet.tilt);
      gl.uniform1f(loc.uDimmed, dimmed ? 1 : 0);
      gl.uniform3f(loc.uBase, a.base[0], a.base[1], a.base[2]);
      gl.uniform3f(loc.uSec, a.sec[0], a.sec[1], a.sec[2]);
      gl.uniform3f(loc.uRim, a.rim[0], a.rim[1], a.rim[2]);
      gl.uniform3f(loc.uLightDir, lightDir[0], lightDir[1], lightDir[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    },
  };
}

// 丝状星云离屏层（替代孤立彩斑）
function buildFilamentNebula(seed = 1) {
  if (typeof document === 'undefined') return null;
  const w = 1400;
  const h = 900;
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 42; i += 1) {
    const t = i / 42;
    const arm = i % 2;
    const angle = arm * Math.PI + t * 3.6 + (rand(seed + i * 7.1) - 0.5) * 0.45;
    const rad = 70 + t * 440;
    const cx = w * 0.5 + Math.cos(angle) * rad;
    const cy = h * 0.5 + Math.sin(angle) * rad * 0.52;
    const len = 180 + rand(seed + i * 11.3) * 260;
    const thick = 26 + rand(seed + i * 13.7) * 58;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle + Math.PI * 0.35);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, len * 0.5);
    if (t < 0.25) {
      g.addColorStop(0, 'rgba(246, 208, 146, 0.085)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else if (i % 3 === 0) {
      g.addColorStop(0, 'rgba(130, 178, 245, 0.065)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      g.addColorStop(0, 'rgba(176, 128, 224, 0.055)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }
    ctx.fillStyle = g;
    ctx.scale(1, thick / Math.max(len * 0.5, 1));
    ctx.beginPath();
    ctx.arc(0, 0, len * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  return off;
}

const CSS = `
.universe{position:relative;z-index:1;height:100svh;min-height:620px;overflow:hidden;background:#02040a;color:#e8eef7;font-family:var(--sans,Arial,sans-serif)}
.universe canvas.u-bg,.universe canvas.u-gl{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}
.universe canvas.u-gl{z-index:1}.universe canvas:active{cursor:grabbing}
.u-head{position:absolute;z-index:3;top:0;left:0;right:0;padding:24px clamp(20px,4vw,54px);display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;pointer-events:none}.u-head>*{pointer-events:auto}.u-kicker{font:10px monospace;letter-spacing:.2em;color:#8ba0b8}.u-title{font:400 clamp(26px,3vw,38px)/1.2 Georgia,serif;margin:8px 0 5px;color:#f2f5f9}.u-sub{font-size:12px;color:#8d9fb3;margin:0}
.u-switch{display:inline-flex;border:1px solid #263547;background:#080e18d9;border-radius:999px;padding:3px}
.u-switch button{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;color:#93a6bc;padding:7px 12px;border-radius:999px;font-size:12px;cursor:pointer}
.u-switch button.is-active{background:#192738;color:#f2f5f9;font-weight:600}
.u-filters{position:absolute;z-index:3;left:clamp(20px,4vw,54px);bottom:54px;display:flex;gap:6px;flex-wrap:wrap}
.u-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;border:1px solid #243345;background:#080e18c9;color:#c5d1df;font-size:11px;cursor:pointer}
.u-chip.is-active{border-color:#93b0cf;color:#fff;background:#162231}
.u-chip i{width:7px;height:7px;border-radius:50%}
.u-count{position:absolute;z-index:3;left:clamp(20px,4vw,54px);bottom:24px;color:#73869c;font:11px monospace;letter-spacing:.1em}
.u-zoom{position:absolute;z-index:3;right:24px;bottom:24px;display:flex;gap:6px;align-items:center}.u-zoom button{width:38px;height:38px;display:grid;place-items:center;background:#080e18d9;border:1px solid #263547;color:#e2e9f2;cursor:pointer}.u-zoom span{font:10px monospace;color:#8d9fb3;min-width:48px;text-align:center}

.u-modal{position:absolute;z-index:6;inset:0;display:grid;grid-template-columns:1.2fr 0.8fr;align-items:center;background:radial-gradient(circle at 28% 50%,rgba(14,22,38,.74),rgba(2,4,10,.92));backdrop-filter:blur(14px)}
.u-hero-stage{position:relative;width:100%;height:100%;display:grid;place-items:center;overflow:hidden}
.u-hero-glow{position:absolute;width:500px;height:500px;border-radius:50%;background:var(--mood-glow);filter:blur(76px);opacity:.78;pointer-events:none}
.u-hero-canvas{position:relative;z-index:2;width:min(540px,54vw);height:min(540px,54vw)}
.u-orbit-ring{position:absolute;z-index:3;width:min(560px,58vw);height:min(560px,58vw);border-radius:50%;border:1px dashed rgba(180,206,240,.18);pointer-events:none;animation:u-spin 46s linear infinite}
.u-orbit-item{position:absolute;left:50%;top:50%;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;background:rgba(10,16,28,.82);border:1px solid rgba(170,198,236,.26);color:#e4ecf6;font-size:12px;white-space:nowrap;backdrop-filter:blur(8px);box-shadow:0 8px 24px rgba(0,0,0,.38);animation:u-counter 46s linear infinite}
@keyframes u-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@keyframes u-counter{from{transform:translate(-50%,-50%) rotate(0deg)}to{transform:translate(-50%,-50%) rotate(-360deg)}}

.u-panel{height:100%;overflow:auto;padding:42px clamp(26px,5vw,64px);display:flex;flex-direction:column;justify-content:center;background:linear-gradient(90deg,rgba(4,8,16,0) 0%,rgba(8,14,26,.68) 28%,rgba(10,16,30,.92) 100%);position:relative}
.u-panel-top{position:absolute;top:28px;left:clamp(26px,5vw,64px);right:clamp(24px,4vw,48px);display:flex;justify-content:space-between;align-items:center;color:#8ea4be;font:10px monospace;letter-spacing:.18em}
.u-panel-top button{background:rgba(14,22,36,.65);border:1px solid rgba(140,170,210,.26);color:#e2e9f2;width:38px;height:38px;border-radius:50%;cursor:pointer;display:grid;place-items:center}
.u-mood{font:11px monospace;letter-spacing:.18em;color:var(--mood);margin-bottom:10px}
.u-panel h2{font:400 clamp(28px,3.2vw,42px)/1.28 Georgia,serif;color:#f4f7fb;margin:0 0 10px}
.u-date{font:11px monospace;color:#7e93ab;letter-spacing:.08em}
.u-excerpt{font:16px/1.95 Georgia,serif;color:#cbd6e4;white-space:pre-wrap;margin:26px 0 28px;max-width:520px}
.u-objects{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 30px}
.u-object{padding:6px 12px;border:1px solid rgba(140,170,210,.25);border-radius:999px;background:rgba(14,22,38,.45);color:#d0dae6;font-size:12px}
.u-read{display:inline-flex;width:fit-content;gap:10px;align-items:center;background:#eaf0f7;color:#08101b;padding:13px 22px;border-radius:999px;text-decoration:none;font-size:13px;font-weight:600}
.u-empty{position:absolute;z-index:2;inset:0;display:grid;place-items:center;text-align:center;color:#95a8be;pointer-events:none}.u-empty strong{display:block;font:26px Georgia,serif;color:#e5ecf4;margin-bottom:10px}.u-empty p{font-size:12px;line-height:1.8;max-width:300px}
.u-crash{min-height:100svh;background:#090d16;color:#f3d2d2;padding:32px;font-family:monospace;white-space:pre-wrap}
@media(max-width:860px){.u-modal{grid-template-columns:1fr;grid-template-rows:46% 54%}.u-hero-canvas{width:320px;height:320px}.u-orbit-ring{width:340px;height:340px}.u-panel{justify-content:flex-start;padding-top:68px;background:linear-gradient(180deg,rgba(4,8,16,0),rgba(8,14,26,.92) 18%)}}
`;

function MemoryGalaxyInner({ onExitToHome }) {
  const navigate = useNavigate();
  const bgRef = useRef(null);
  const glRef = useRef(null);
  const previewRef = useRef(null);
  // 焦点锚点：默认锁定中心 [0,0,0]，悬停/聚焦某颗星球时缩放围绕该星球
  const focusRef = useRef({ key: null, pos: [0, 0, 0], targetPos: [0, 0, 0] });
  const viewRef = useRef({ theta: 0.6, phi: 0.92, radius: 34, targetRadius: 34 });
  const dragRef = useRef(null);
  const hitListRef = useRef([]);

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [moodFilter, setMoodFilter] = useState('all');
  const [zoomPct, setZoomPct] = useState(100);

  useEffect(() => {
    let alive = true;
    fetchPublicEntries()
      .then((data) => { if (alive) setEntries(Array.isArray(data) ? data : []); })
      .catch((err) => { if (alive) setError(err?.message || '读取公开文章失败'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const planets = useMemo(() => seedPlanets(entries), [entries]);
  const selectedPlanet = selected ? planets.find((p) => p.key === selected) : null;

  useEffect(() => {
    if (!selectedPlanet) return undefined;
    const c = previewRef.current;
    if (!c) return undefined;
    if (!c._gl) c._gl = createGLRenderer(c);
    let raf = 0;
    const loop = (ts) => {
      const size = 540;
      c._gl?.clear();
      c._gl?.draw(size / 2, size / 2, 168, selectedPlanet, ts * 0.0007, [-0.82, 0.54, 0.6], false);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [selectedPlanet]);

  useEffect(() => {
    const bg = bgRef.current;
    const glCanvas = glRef.current;
    if (!bg || !glCanvas) return undefined;
    const ctx = bg.getContext('2d');
    const glRenderer = createGLRenderer(glCanvas);
    const filament = buildFilamentNebula(2026);

    const stars3D = Array.from({ length: 4800 }, (_, i) => {
      const frac = Math.pow(rand(i * 1.37), 0.66);
      const r = 1.6 + frac * 62;
      const isField = i % 6 === 0;
      const branch = isField ? rand(i * 9.3) * Math.PI * 2 : ((i % 2) * Math.PI) + r * 0.125;
      const spread = isField ? 0 : 1.5 + r * 0.12;
      const colorRoll = rand(i * 8.11);
      let col = 'rgba(165,202,255,0.72)';
      if (frac < 0.28) col = 'rgba(255,228,182,0.86)';
      else if (colorRoll > 0.84) col = 'rgba(218,162,255,0.62)';
      else if (colorRoll > 0.64) col = 'rgba(130,224,244,0.62)';
      return {
        r,
        angle: branch + (rand(i * 2.13) - 0.5) * (isField ? 0 : 0.9),
        y: (rand(i * 3.17) - 0.5) * (1.0 + (1 - frac) * 3.4),
        ox: (rand(i * 4.71) - 0.5) * spread,
        oz: (rand(i * 5.91) - 0.5) * spread,
        col,
        size: 0.7 + rand(i * 7.1) * 1.75,
      };
    });

    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.0);
      w = bg.clientWidth || window.innerWidth;
      h = bg.clientHeight || window.innerHeight;
      bg.width = Math.round(w * dpr); bg.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      glCanvas.width = Math.round(w * dpr); glCanvas.height = Math.round(h * dpr);
    };
    resize();
    window.addEventListener('resize', resize);

    const onDown = (e) => {
      dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      try { glCanvas.setPointerCapture(e.pointerId); } catch {}
    };
    const onMove = (e) => {
      const d = dragRef.current;
      if (!d) {
        const rect = glCanvas.getBoundingClientRect();
        const sx = e.clientX - rect.left; const sy = e.clientY - rect.top;
        const hovered = hitListRef.current.find((item) => Math.hypot(sx - item.x, sy - item.y) <= Math.max(item.r, 24));
        focusRef.current.key = hovered ? hovered.key : null;
        return;
      }
      if (d.id !== e.pointerId) return;
      const dx = e.clientX - d.x; const dy = e.clientY - d.y;
      if (Math.hypot(dx, dy) > 5) d.moved = true;
      viewRef.current.theta -= dx * 0.0055;
      viewRef.current.phi = clamp(viewRef.current.phi - dy * 0.0055, 0.22, Math.PI - 0.22);
      d.x = e.clientX; d.y = e.clientY;
    };
    const onUp = (e) => {
      const d = dragRef.current;
      if (!d || d.id !== e.pointerId) return;
      dragRef.current = null;
      if (d.moved) return;
      const rect = glCanvas.getBoundingClientRect();
      const sx = e.clientX - rect.left; const sy = e.clientY - rect.top;
      const hit = hitListRef.current.find((item) => Math.hypot(sx - item.x, sy - item.y) <= Math.max(item.r, 24));
      if (hit) setSelected(hit.key);
    };
    const onWheel = (e) => {
      e.preventDefault();
      viewRef.current.targetRadius = clamp(viewRef.current.targetRadius * (e.deltaY > 0 ? 1.14 : 0.84), 6.5, 96);
      setZoomPct(Math.round((34 / viewRef.current.targetRadius) * 100));
    };

    glCanvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    glCanvas.addEventListener('pointerup', onUp);
    glCanvas.addEventListener('wheel', onWheel, { passive: false });

    let raf = 0;
    let last = performance.now();
    let elapsed = 0;

    const loop = (ts) => {
      const dt = Math.min((ts - last) / 1000, 0.05);
      last = ts;
      elapsed += dt;

      const v = viewRef.current;
      v.radius += (v.targetRadius - v.radius) * 0.1;
      if (!dragRef.current) v.theta += dt * 0.032;

      // 计算当前锁定/悬停星球的坐标；未锁定时默认放大到星系中心 [0,0,0]
      const planetWorld = planets.map((planet) => {
        const ang = planet.angle + elapsed * planet.orbitSpeed;
        const worldPos = [
          Math.cos(ang) * planet.orbitRadius,
          Math.sin(ang) * planet.orbitRadius * Math.sin(planet.inclination),
          Math.sin(ang) * planet.orbitRadius,
        ];
        return { planet, worldPos };
      });

      const locked = focusRef.current.key
        ? planetWorld.find((item) => item.planet.key === focusRef.current.key)
        : null;
      const zoomBlend = clamp((52 - v.radius) / 38, 0, 1);
      focusRef.current.targetPos = locked ? locked.worldPos : [0, 0, 0];
      const f = focusRef.current.pos;
      const tPos = focusRef.current.targetPos;
      f[0] += (tPos[0] * zoomBlend - f[0]) * 0.09;
      f[1] += (tPos[1] * zoomBlend - f[1]) * 0.09;
      f[2] += (tPos[2] * zoomBlend - f[2]) * 0.09;

      const camPos = [
        f[0] + v.radius * Math.sin(v.phi) * Math.sin(v.theta),
        f[1] + v.radius * Math.cos(v.phi),
        f[2] + v.radius * Math.sin(v.phi) * Math.cos(v.theta),
      ];
      const fx = f[0] - camPos[0], fy = f[1] - camPos[1], fz = f[2] - camPos[2];
      const fl = Math.hypot(fx, fy, fz) || 1;
      const forward = [fx / fl, fy / fl, fz / fl];
      const rx = forward[2], ry = 0, rz = -forward[0];
      const rl = Math.hypot(rx, ry, rz) || 1;
      const right = [rx / rl, ry / rl, rz / rl];
      const up = [
        right[1] * forward[2] - right[2] * forward[1],
        right[2] * forward[0] - right[0] * forward[2],
        right[0] * forward[1] - right[1] * forward[0],
      ];

      ctx.fillStyle = '#02040a';
      ctx.fillRect(0, 0, w, h);

      // 丝状星云底盘
      if (filament) {
        const tiltScale = clamp(Math.sin(v.phi), 0.25, 1);
        const drawW = Math.max(w, h) * 1.45 * (34 / v.radius);
        const drawH = drawW * 0.64 * tiltScale;
        ctx.save();
        ctx.translate(w * 0.5, h * 0.5);
        ctx.rotate(elapsed * 0.015);
        ctx.globalAlpha = clamp(0.75 * (0.4 + 0.6 * tiltScale), 0.2, 0.85);
        ctx.drawImage(filament, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        ctx.restore();
      }

      // 3D 旋臂星尘粒子
      for (let i = 0; i < stars3D.length; i += 1) {
        const s = stars3D[i];
        const ang = s.angle + elapsed * (1.7 / Math.pow(s.r, 1.05));
        const p = project3D([Math.cos(ang) * s.r + s.ox, s.y, Math.sin(ang) * s.r + s.oz], camPos, forward, right, up, Math.PI / 4, w / Math.max(h, 1), w, h);
        if (!p) continue;
        const rDot = clamp(s.size * p.scale * 0.22, 0.5, 3.0);
        ctx.fillStyle = s.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, rDot, 0, Math.PI * 2); ctx.fill();
      }

      // 3D 星球排序与大尺寸投影（近景可占据半屏）
      const projected = planetWorld
        .map(({ planet, worldPos }) => {
          const proj = project3D(worldPos, camPos, forward, right, up, Math.PI / 4, w / Math.max(h, 1), w, h);
          return proj ? { planet, worldPos, proj } : null;
        })
        .filter(Boolean)
        .sort((a, b) => b.proj.z - a.proj.z);

      glRenderer?.clear();
      const hits = [];
      projected.forEach(({ planet, worldPos, proj }) => {
        const radiusPx = clamp(planet.size * proj.scale * 3.1 * (h * 0.016), 10, Math.min(w, h) * 0.44);
        const dim = moodFilter !== 'all' && planet.mood.key !== moodFilter;
        const lightDir = [-worldPos[0], -worldPos[1] + 2.5, -worldPos[2]];
        glRenderer?.draw(proj.x, proj.y, radiusPx, planet, elapsed * planet.spinSpeed, lightDir, dim);
        if (!dim) hits.push({ key: planet.key, x: proj.x, y: proj.y, r: radiusPx });
      });
      hitListRef.current = hits;

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      glCanvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      glCanvas.removeEventListener('pointerup', onUp);
      glCanvas.removeEventListener('wheel', onWheel);
    };
  }, [planets, moodFilter]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setSelected(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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
        <canvas ref={bgRef} className="u-bg" aria-hidden="true" />
        <canvas ref={glRef} className="u-gl" aria-label="可拖拽旋转的 3D 记忆星系" />

        <header className="u-head">
          <div>
            <div className="u-kicker">THE UNIVERSE WITHIN · WEBGL 3D</div>
            <h1 className="u-title">内心宇宙</h1>
            <p className="u-sub">悬停锁定星球后滚轮放大，点击星球进入沉浸特写。</p>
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

        <div className="u-count">{planets.length} ORBITING PLANETS · FILAMENT NEBULA</div>

        <div className="u-zoom">
          <button
            aria-label="缩小"
            onClick={() => {
              viewRef.current.targetRadius = clamp(viewRef.current.targetRadius * 1.24, 6.5, 96);
              setZoomPct(Math.round((34 / viewRef.current.targetRadius) * 100));
            }}
          >
            <ZoomOut size={16} />
          </button>
          <span>{zoomPct}%</span>
          <button
            aria-label="放大"
            onClick={() => {
              viewRef.current.targetRadius = clamp(viewRef.current.targetRadius * 0.78, 6.5, 96);
              setZoomPct(Math.round((34 / viewRef.current.targetRadius) * 100));
            }}
          >
            <ZoomIn size={16} />
          </button>
        </div>

        {planets.length === 0 && !loading && !error && (
          <div className="u-empty"><div><strong>你的第一颗记忆星球，正在等待诞生。</strong><p>当你发布公开文章，它就会来到这里。</p></div></div>
        )}
        {loading && <div className="u-empty"><div><strong>正在整理记忆……</strong></div></div>}
        {error && <div className="u-empty"><div><strong>暂时无法读取记忆</strong><p>{error}</p></div></div>}

        {selectedPlanet && (
          <div className="u-modal" onClick={() => setSelected(null)}>
            <div className="u-hero-stage" onClick={(e) => e.stopPropagation()} style={{ '--mood-glow': selectedPlanet.mood.tint }}>
              <div className="u-hero-glow" />
              <div className="u-orbit-ring">
                {selectedPlanet.objects.map((o, idx) => {
                  const deg = (idx / Math.max(selectedPlanet.objects.length, 1)) * 360;
                  const rad = (deg * Math.PI) / 180;
                  const x = 50 + Math.cos(rad) * 48;
                  const y = 50 + Math.sin(rad) * 48;
                  return (
                    <span className="u-orbit-item" key={o.name} style={{ left: `${x}%`, top: `${y}%` }}>
                      {o.icon} {o.name}
                    </span>
                  );
                })}
              </div>
              <canvas ref={previewRef} className="u-hero-canvas" width="540" height="540" />
            </div>

            <aside className="u-panel" onClick={(e) => e.stopPropagation()}>
              <div className="u-panel-top">
                <span>{selectedPlanet.archetype.name} / {selectedPlanet.mood.label}</span>
                <button onClick={() => setSelected(null)} aria-label="关闭"><X size={18} /></button>
              </div>
              <div className="u-mood" style={{ '--mood': selectedPlanet.mood.color }}>
                ● {selectedPlanet.archetype.name} · {selectedPlanet.mood.label}情绪
              </div>
              <h2>{selectedPlanet.title || '未命名的记忆'}</h2>
              <div className="u-date">{dateOf(selectedPlanet)}</div>
              <div className="u-excerpt">
                {selectedPlanet.excerpt || String(selectedPlanet.body || '').replace(/<[^>]*>/g, ' ').slice(0, 560) || '这颗星球来自一段尚未写下摘要的记忆。'}
              </div>
              <div className="u-objects">
                {selectedPlanet.objects.map((o) => <span className="u-object" key={o.name}>{o.icon} {o.name}</span>)}
              </div>
              <a
                className="u-read"
                href={`/post/${entryKey(selectedPlanet)}`}
                onClick={(e) => { e.preventDefault(); navigate(`/post/${entryKey(selectedPlanet)}`); }}
              >
                <BookOpen size={15} /> 阅读这段记忆 <ArrowUpRight size={15} />
              </a>
            </aside>
          </div>
        )}
      </main>
    </>
  );
}

class GalaxyErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (this.state.error) {
      return <div className="u-crash">MemoryGalaxyPage 渲染报错：\n{String(this.state.error?.stack || this.state.error?.message || this.state.error)}</div>;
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
