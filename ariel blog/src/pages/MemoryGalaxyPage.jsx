import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, BookOpen, Orbit, X, ZoomIn, ZoomOut } from 'lucide-react';
import { entryKey, fetchPublicEntries } from '../lib/data';

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const hash = (s = '') => {
  let h = 2166136261;
  for (let i = 0; i < String(s).length; i += 1) {
    h ^= String(s).charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
const rand = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// 天文材质色板：避免荧光/马卡龙，强调明暗与矿物质感
const PALETTES = [
  {
    key: 'bright',
    label: '明亮',
    color: '#d9a35c',
    light: '#f7e5c4',
    deep: '#2b190f',
    cloud: [244, 232, 210],
    rim: 'rgba(247, 210, 148, 0.34)',
    tint: 'rgba(217,163,92,.10)',
  },
  {
    key: 'calm',
    label: '平静',
    color: '#5b8fa3',
    light: '#c4dce3',
    deep: '#0c1c26',
    cloud: [215, 234, 240],
    rim: 'rgba(148, 202, 216, 0.30)',
    tint: 'rgba(91,143,163,.09)',
  },
  {
    key: 'low',
    label: '低潮',
    color: '#4c689c',
    light: '#b4c6e3',
    deep: '#0a1224',
    cloud: [176, 196, 228],
    rim: 'rgba(124, 156, 216, 0.32)',
    tint: 'rgba(76,104,156,.11)',
  },
  {
    key: 'edge',
    label: '有棱角',
    color: '#9c5f68',
    light: '#dfb5ba',
    deep: '#220f14',
    cloud: [228, 196, 198],
    rim: 'rgba(208, 134, 146, 0.30)',
    tint: 'rgba(156,95,104,.10)',
  },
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
  return `${e.title || ''} ${e.tag || ''} ${e.excerpt || ''} ${e.body || ''}`;
}

function moodOf(e) {
  const t = getText(e).toLowerCase();
  const scores = PALETTES.map((p) => ({
    palette: p,
    score: p.words.reduce((acc, w) => acc + (t.includes(w) ? 1 : 0), 0),
  }));
  scores.sort((a, b) => b.score - a.score);
  return scores[0]?.score > 0 ? scores[0].palette : PALETTES[1];
}

function objectsOf(e) {
  const t = getText(e).toLowerCase();
  const found = OBJECTS.filter((o) => o.words.some((w) => t.includes(w)));
  return found.length ? found.slice(0, 7) : [{ icon: '✦', name: '未命名的风景' }];
}

function dateOf(e) {
  if (e.date_label) return e.date_label;
  if (e.created_at) return new Date(e.created_at).toLocaleDateString('zh-CN');
  return '一段记忆';
}

function hexToRgb(hex) {
  const clean = String(hex || '#5b8fa3').replace('#', '');
  const num = Number.parseInt(clean, 16);
  if (Number.isNaN(num)) return [91, 143, 163];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgb(a, b, t) {
  const k = clamp(t, 0, 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

function seedPlanet(e, i) {
  const h = hash(e.id || e.slug || e.title || i);
  const angle = rand(h + 7) * Math.PI * 2;
  const radius = 65 + Math.sqrt(rand(h + 13)) * 310;
  const clusterPull = 0.75 + rand(h + 19) * 0.5;
  const kindRoll = rand(h + 43);
  const kind = kindRoll > 0.84 ? 'ringed' : kindRoll > 0.44 ? 'gas' : 'rocky';
  return {
    ...e,
    mood: moodOf(e),
    objects: objectsOf(e),
    kind,
    x: Math.cos(angle) * radius * clusterPull,
    y: Math.sin(angle) * radius * 0.72 * clusterPull,
    r: 24 + rand(h + 23) * 20,
    spin: rand(h + 29) * Math.PI * 2,
    speed: 0.08 + rand(h + 31) * 0.11,
    tilt: (rand(h + 37) - 0.5) * 0.62,
    phase: rand(h + 41) * Math.PI * 2,
    seed: h,
  };
}

function buildPlanetTexture(planet) {
  const size = 96;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  if (!ctx || typeof ctx.createImageData !== 'function') return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;

  const deepRgb = hexToRgb(planet.mood.deep);
  const midRgb = hexToRgb(planet.mood.color);
  const lightRgb = hexToRgb(planet.mood.light);
  const cloudRgb = planet.mood.cloud || [220, 230, 240];

  const s1 = (planet.seed % 997) * 0.13;
  const s2 = ((planet.seed >> 5) % 991) * 0.17;
  const stormLon = rand(planet.seed + 71) * Math.PI * 2;
  const stormLat = (rand(planet.seed + 73) - 0.5) * 0.9;

  const craters = Array.from({ length: 12 }, (_, k) => ({
    lon: rand(planet.seed + k * 19 + 5) * Math.PI * 2,
    lat: (rand(planet.seed + k * 23 + 9) - 0.5) * 1.35,
    rad: 0.14 + rand(planet.seed + k * 29 + 11) * 0.24,
  }));

  for (let py = 0; py < size; py += 1) {
    const v = py / (size - 1);
    const lat = (v - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    const polarCap =
