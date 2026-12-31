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

// 真实天体原型（0 恒星, 1 类地, 2 岩质月, 3 赤铁, 4 气态巨星, 5 环系星, 6 冰巨星）
const ARCHETYPES = [
  { id: 0, name: '恒星', chip: '#f4c56a', base: [0.98, 0.72, 0.28], sec: [1.0, 0.94, 0.76], rim: [1.0, 0.62, 0.18] },
  { id: 1, name: '类地星', chip: '#4f93c8', base: [0.16, 0.42, 0.76], sec: [0.32, 0.58, 0.34], rim: [0.46, 0.76, 1.0] },
  { id: 2, name: '岩质月', chip: '#aeb4bc', base: [0.58, 0.60, 0.64], sec: [0.28, 0.30, 0.34], rim: [0.80, 0.84, 0.90] },
  { id: 3, name: '赤铁星', chip: '#c96c49', base: [0.72, 0.34, 0.21], sec: [0.38, 0.17, 0.12], rim: [0.94, 0.52, 0.34] },
  { id: 4, name: '气态巨星', chip: '#cfa172', base: [0.80, 0.60, 0.42], sec: [0.46, 0.29, 0.20], rim: [0.94, 0.80, 0.64] },
  { id: 5, name: '环系星', chip: '#d8be8e', base: [0.82, 0.71, 0.52], sec: [0.54, 0.45, 0.34], rim: [0.95, 0.86, 0.70] },
  { id: 6, name: '冰巨星', chip: '#5587d8', base: [0.24, 0.48, 0.86], sec: [0.52, 0.78, 0.96], rim: [0.60, 0.85, 1.0] },
];

const PALETTES = [
  { key: 'bright', label: '明亮', color: '#e5b869', tint: 'rgba(229,184,105,.22)', words: ['开心', '快乐', '高兴', '幸福', '惊喜', '兴奋', '喜欢', '爱', 'bright', 'joy', 'happy'] },
  { key: 'calm', label: '平静', color: '#6ba4c9', tint: 'rgba(107,164,201,.20)', words: ['平静', '安静', '散步', '温柔', '治愈', '生活', '日常', '自然', 'calm', 'quiet'] },
  { key: 'low', label: '低潮', color: '#5c7ec4', tint: 'rgba(92,126,196,.22)', words: ['难过', '失落', '孤独', '忧郁', '遗憾', '疲惫', '焦虑', '伤心', 'sad', 'blue'] },
  { key: 'edge', label: '有棱角', color: '#c8725a', tint: 'rgba(200,114,90,.22)', words: ['生气', '愤怒', '吐槽', '烦', '崩溃', '不满', '反思', '争论', 'angry'] },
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
    const orbitRadius = 8.5 + i * 2.4 + rand(h + 17) * 1.2;
    const angle = i * 2.39996 + rand(h + 29) * 0.5;
    const inclination = (rand(h + 37) - 0.5) * 0.14;
    const bodyLen = String(e?.body || e?.excerpt || '').length;
    const size = (archetype.id === 0 ? 1.85 : archetype.id === 4 ? 1.55 : 1.05) + rand(h + 23) * 0.48 + clamp(Math.sqrt(bodyLen) * 0.025, 0, 0.5);
    const orbitSpeed = 2.4 / Math.pow(orbitRadius, 1.05);
    const spinSpeed = 0.28 + rand(h + 43) * 0.45;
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
      tilt: (rand(h + 59) - 0.5) * 0.45,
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

const FRAG_SRC = `
precision mediump float;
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
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0; float a = 0.52;
  for (int i = 0; i < 4; i++) { v += a * noise2(p); p = p * 2.06 + vec2(13.7, 29.1); a *= 0.48; }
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
    float cassini = 1.0 - 0.65 * exp(-pow((rDist - 1.62) * 28.0, 2.0));
    float shadow = 1.0 - 0.78 * exp(-pow((pr.x + 0.35) * 2.3, 2.0)) * step(pr.y, 0.2);
    float ringA = ringBand * cassini * edgeFade * 0.48 * shadow;
    col += mix(uRim, vec3(0.92, 0.85, 0.72), 0.5) * ringA;
    alpha = max(alpha, ringA);
  }

  float r2 = dot(p, p);
  if (r2 < 1.0) {
    float z = sqrt(1.0 - r2);
    vec3 n = normalize(vec3(p.x, p.y, z));
    float lon = atan(n.x, n.z) + uTime * 0.16 + uSeed * 6.2831;
    float lat = asin(clamp(n.y, -1.0, 1.0));
    vec3 surfCol = uBase;
    float diff = 1.0;
    float ambient = 0.06;

    if (abs(uArchetype - 0.0) < 0.4) {
      float gran = fbm(vec2(lon * 4.2 + uTime * 0.25, lat * 8.5 + uSeed * 12.0));
      surfCol = mix(uRim * 0.78, uSec * 1.25, gran);
      diff = 0.78 + 0.32 * z;
      ambient = 0.38;
    } else if (abs(uArchetype - 1.0) < 0.4) {
      float land = fbm(vec2(lon * 1.3 + uSeed * 7.0, lat * 2.4));
      vec3 base = mix(uBase * 0.72, uSec * 1.15, smoothstep(0.47, 0.58, land));
      float clouds = fbm(vec2(lon * 2.2 - uTime * 0.09 + uSeed * 11.0, lat * 4.6));
      float polar = smoothstep(1.05, 1.45, abs(lat));
      surfCol = mix(base, vec3(0.96, 0.97, 0.99), clamp(smoothstep(0.55, 0.78, clouds) * 0.75 + polar * 0.8, 0.0, 1.0));
      diff = smoothstep(-0.1, 0.62, dot(n, normalize(uLightDir)));
    } else if (abs(uArchetype - 4.0) < 0.4 || abs(uArchetype - 5.0) < 0.4 || abs(uArchetype - 6.0) < 0.4) {
      float turb = fbm(vec2(lon * 1.8 + uSeed * 9.0, lat * 4.5));
      float bands = sin(lat * 11.0 + turb * 3.8 + uSeed * 5.0) * 0.5 + 0.5;
      surfCol = mix(uSec, uBase * 1.22, bands);
      diff = smoothstep(-0.1, 0.62, dot(n, normalize(uLightDir)));
    } else {
      float n1 = fbm(vec2(lon * 1.6 + uSeed * 8.0, lat * 3.2));
      float n2 = noise2(vec2(lon * 8.0, lat * 8.0 + uSeed * 13.0));
      surfCol = mix(uSec, uBase * 1.16, clamp(n1 * 0.78 + n2 * 0.22, 0.0, 1.0));
      diff = smoothstep(-0.1, 0.58, dot(n, normalize(uLightDir)));
    }

    float fresnel = pow(1.0 - z, 3.4);
    col = surfCol * (ambient + diff * 1.18) + uRim * fresnel * 0.42;
    alpha = 1.0;
  } else {
    float dist = sqrt(r2);
    float glowPow = abs(uArchetype - 0.0) < 0.4 ? 3.0 : 5.6;
    float glowAmp = abs(uArchetype - 0.0) < 0.4 ? 0.52 : 0.20;
    float halo = exp(-(dist - 1.0) * glowPow) * glowAmp;
    col = max(col, uRim * halo);
    alpha = max(alpha, halo);
  }

  float dim = uDimmed > 0.5 ? 0.18 : 1.0;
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
      const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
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

const CSS = `
.universe{position:relative;z-index:1;height:100svh;min-height:620px;overflow:hidden;background:#020409;color:#e8eef7;font-family:var(--sans,Arial,sans-serif)}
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

/* 全屏沉浸式分栏详情视图：左侧放大自转星球+环绕元素，右侧半透明渐变文章说明 */
.u-modal{position:absolute;z-index:6;inset:0;display:grid;grid-template-columns:1.15fr 0.85fr;align-items:center;background:radial-gradient(circle at 28% 50%,rgba(14,22,38,.78),rgba(2,4,10,.92));backdrop-filter:blur(14px)}
.u-hero-stage{position:relative;width:100%;height:100%;display:grid;place-items:center;overflow:hidden}
.u-hero-glow{position:absolute;width:440px;height:440px;border-radius:50%;background:var(--mood-glow);filter:blur(70px);opacity:.75;pointer-events:none}
.u-hero-canvas{position:relative;z-index:2;width:min(460px,62vw);height:min(460px,62vw)}
.u-orbit-ring{position:absolute;z-index:3;width:min(480px,66vw);height:min(480px,66vw);border-radius:50%;border:1px dashed rgba(180,206,240,.18);pointer-events:none;animation:u-spin 42s linear infinite}
.u-orbit-item{position:absolute;left:50%;top:50%;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;background:rgba(10,16,28,.78);border:1px solid rgba(170,198,236,.24);color:#e4ecf6;font-size:12px;white-space:nowrap;backdrop-filter:blur(8px);box-shadow:0 8px 24px rgba(0,0,0,.35);animation:u-counter 42s linear infinite}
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
@media(max-width:860px){.u-modal{grid-template-columns:1fr;grid-template-rows:44% 56%}.u-hero-canvas{width:280px;height:280px}.u-orbit-ring{width:300px;height:300px}.u-panel{justify-content:flex-start;padding-top:68px;background:linear-gradient(180deg,rgba(4,8,16,0),rgba(8,14,26,.92) 18%)}}
`;

function MemoryGalaxyInner({ onExitToHome }) {
  const navigate = useNavigate();
  const bgRef = useRef(null);
  const glRef = useRef(null);
  const previewRef = useRef(null);
  // 初始距离更近，且允许放大到 8
  const viewRef = useRef({ theta: 0.6, phi: 0.92, radius: 42, targetRadius: 42 });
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

  // 左侧大号 Plus 自转星球特写
  useEffect(() => {
    if (!selectedPlanet) return undefined;
    const c = previewRef.current;
    if (!c) return undefined;
    if (!c._gl) c._gl = createGLRenderer(c);
    let raf = 0;
    const loop = (ts) => {
      const size = 460;
      c._gl?.clear();
      c._gl?.draw(size / 2, size / 2, 108, selectedPlanet, ts * 0.00075, [-0.82, 0.54, 0.6], false);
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

    // 底层：柔和绚烂的 3D 星云气团（填满核球与旋臂，避免镂空）
    const nebulaClouds = Array.from({ length: 160 }, (_, i) => {
      const frac = Math.pow(rand(i * 1.91), 0.78);
      const r = frac * 54;
      const branch = ((i % 3) * Math.PI * 2) / 3 + r * 0.115;
      const angle = branch + (rand(i * 3.31) - 0.5) * 1.4;
      const paletteRoll = rand(i * 5.17);
      let color = 'rgba(110, 165, 255, 0.09)';
      if (frac < 0.28) color = 'rgba(255, 212, 148, 0.14)';
      else if (paletteRoll > 0.66) color = 'rgba(196, 102, 224, 0.095)';
      else if (paletteRoll > 0.35) color = 'rgba(72, 198, 228, 0.085)';
      return { r, angle, y: (rand(i * 4.13) - 0.5) * 3.2, size: 12 + rand(i * 6.7) * 22, color };
    });

    // 上层：4200 颗高密度星尘与恒星（放宽散射宽度）
    const stars3D = Array.from({ length: 4200 }, (_, i) => {
      const frac = Math.pow(rand(i * 1.37), 0.68);
      const r = 1.8 + frac * 68;
      const isField = i % 5 === 0;
      const branch = isField ? rand(i * 9.3) * Math.PI * 2 : ((i % 3) * Math.PI * 2) / 3 + r * 0.115;
      const spread = isField ? 0 : 1.6 + r * 0.14;
      const colorRoll = rand(i * 8.11);
      let col = 'rgba(155,195,255,0.68)';
      if (frac < 0.3) col = 'rgba(255,228,182,0.82)';
      else if (colorRoll > 0.82) col = 'rgba(232,162,255,0.62)';
      else if (colorRoll > 0.62) col = 'rgba(130,226,248,0.62)';
      return {
        r,
        angle: branch + (rand(i * 2.13) - 0.5) * (isField ? 0 : 1.05),
        y: (rand(i * 3.17) - 0.5) * (1.2 + (1 - frac) * 4.2),
        ox: (rand(i * 4.71) - 0.5) * spread,
        oz: (rand(i * 5.91) - 0.5) * spread,
        col,
        size: 0.75 + rand(i * 7.1) * 1.8,
      };
    });

    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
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
      if (!d || d.id !== e.pointerId) return;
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
      // 放宽缩放范围：拉近到 8，拉远到 110
      viewRef.current.targetRadius = clamp(viewRef.current.targetRadius * (e.deltaY > 0 ? 1.14 : 0.86), 8, 110);
      setZoomPct(Math.round((42 / viewRef.current.targetRadius) * 100));
    };

    glCanvas.addEventListener('pointerdown', onDown);
    glCanvas.addEventListener('pointermove', onMove);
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
      v.radius += (v.targetRadius - v.radius) * 0.09;
      if (!dragRef.current) v.theta += dt * 0.038;

      const camPos = [
        v.radius * Math.sin(v.phi) * Math.sin(v.theta),
        v.radius * Math.cos(v.phi),
        v.radius * Math.sin(v.phi) * Math.cos(v.theta),
      ];
      const fx = -camPos[0], fy = -camPos[1], fz = -camPos[2];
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

      // 叠加模式绘制绚烂星云气团
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < nebulaClouds.length; i += 1) {
        const n = nebulaClouds[i];
        const ang = n.angle + elapsed * 0.02;
        const p = project3D([Math.cos(ang) * n.r, n.y, Math.sin(ang) * n.r], camPos, forward, right, up, Math.PI / 4, w / Math.max(h, 1), w, h);
        if (!p) continue;
        const rad = clamp(n.size * p.scale * 22, 18, 280);
        const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, rad);
        g.addColorStop(0, n.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fill();
      }

      // 中心引力恒星强光核
      const sunProj = project3D([0, 0, 0], camPos, forward, right, up, Math.PI / 4, w / Math.max(h, 1), w, h);
      if (sunProj) {
        const gr = clamp(sunProj.scale * 5.2, 24, 240);
        const g = ctx.createRadialGradient(sunProj.x, sunProj.y, 1, sunProj.x, sunProj.y, gr);
        g.addColorStop(0, 'rgba(255,244,214,0.98)');
        g.addColorStop(0.22, 'rgba(248,192,118,0.45)');
        g.addColorStop(0.6, 'rgba(168,128,238,0.16)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(sunProj.x, sunProj.y, gr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // 3D 旋臂星尘粒子
      for (let i = 0; i < stars3D.length; i += 1) {
        const s = stars3D[i];
        const ang = s.angle + elapsed * (1.8 / Math.pow(s.r, 1.05));
        const p = project3D([Math.cos(ang) * s.r + s.ox, s.y, Math.sin(ang) * s.r + s.oz], camPos, forward, right, up, Math.PI / 4, w / Math.max(h, 1), w, h);
        if (!p) continue;
        const rDot = clamp(s.size * p.scale * 0.22, 0.5, 3.2);
        ctx.fillStyle = s.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, rDot, 0, Math.PI * 2); ctx.fill();
      }

      // 3D 星球排序与放大投影
      const projected = planets.map((planet) => {
        const ang = planet.angle + elapsed * planet.orbitSpeed;
        const worldPos = [Math.cos(ang) * planet.orbitRadius, Math.sin(ang) * planet.orbitRadius * Math.sin(planet.inclination), Math.sin(ang) * planet.orbitRadius];
        const proj = project3D(worldPos, camPos, forward, right, up, Math.PI / 4, w / Math.max(h, 1), w, h);
        return proj ? { planet, worldPos, proj } : null;
      }).filter(Boolean).sort((a, b) => b.proj.z - a.proj.z);

      glRenderer?.clear();
      const hits = [];
      projected.forEach(({ planet, worldPos, proj }) => {
        // 大幅提升缩放响应幅度，拉近时能看清球面纹理
        const radiusPx = clamp(planet.size * proj.scale * 2.25 * (h * 0.015), 7, 220);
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
      glCanvas.removeEventListener('pointermove', onMove);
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
            <p className="u-sub">拖拽旋转视角，滚轮放大近看星球，点击阅读记忆。</p>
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

        <div className="u-count">{planets.length} ORBITING PLANETS · NEBULA 3D</div>

        <div className="u-zoom">
          <button
            aria-label="缩小"
            onClick={() => {
              viewRef.current.targetRadius = clamp(viewRef.current.targetRadius * 1.25, 8, 110);
              setZoomPct(Math.round((42 / viewRef.current.targetRadius) * 100));
            }}
          >
            <ZoomOut size={16} />
          </button>
          <span>{zoomPct}%</span>
          <button
            aria-label="放大"
            onClick={() => {
              viewRef.current.targetRadius = clamp(viewRef.current.targetRadius * 0.76, 8, 110);
              setZoomPct(Math.round((42 / viewRef.current.targetRadius) * 100));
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
                    <span
                      className="u-orbit-item"
                      key={o.name}
                      style={{ left: `${x}%`, top: `${y}%` }}
                    >
                      {o.icon} {o.name}
                    </span>
                  );
                })}
              </div>
              <canvas ref={previewRef} className="u-hero-canvas" width="460" height="460" />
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
