import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  List,
  Orbit,
  Crosshair,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  X,
  ArrowUpRight,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { entryKey } from '../lib/data';
import BodyBlocks from '../components/common/BodyBlocks';

const MOOD_PALETTE = [
  { key: 'excited', label: '亢奋', core: '#FFF8E2', color: '#F2C14E', halo: 'rgba(242, 193, 78, 0.28)', match: ['亢奋', '开心', '爽', '燃', '兴奋', '惊喜', 'excited', 'joy'] },
  { key: 'calm', label: '平静', core: '#E8F3FF', color: '#69A6F2', halo: 'rgba(105, 166, 242, 0.28)', match: ['平静', '治愈', '安静', '日常', '放松', 'calm', 'peace'] },
  { key: 'emo', label: 'emo', core: '#F4ECFF', color: '#A575E8', halo: 'rgba(165, 117, 232, 0.30)', match: ['emo', '暗紫', '忧郁', '深夜', '敏感', '孤独', 'sad'] },
  { key: 'rant', label: '吐槽', core: '#FFEAE4', color: '#EE6D5A', halo: 'rgba(238, 109, 90, 0.28)', match: ['吐槽', '愤怒', '烦', '崩溃', '骂', '碎碎念', 'rant'] },
];

const FLOW_MAPS = [
  { id: 'vortex', name: '仙女座旋臂', mode: 'vortex', tilt: 0.56, rot: -0.58, armCount: 2, raHours: 0.71, decDeg: 41.27 },
  { id: 'binary', name: '双核缠绕', mode: 'binary', tilt: 0.52, rot: -0.24, armCount: 2, raHours: 5.58, decDeg: -5.39 },
  { id: 'stream', name: '潮汐星河', mode: 'stream', tilt: 0.62, rot: 0.22, armCount: 3, raHours: 10.75, decDeg: -59.86 },
  { id: 'beacon', name: '深空环带', mode: 'beacon', tilt: 0.58, rot: -0.42, armCount: 2, raHours: 18.59, decDeg: -16.18 },
];

function resolveMood(entry) {
  const raw = `${entry.tag || ''} ${entry.title || ''}`.toLowerCase();
  for (const m of MOOD_PALETTE) {
    if (m.match.some((kw) => raw.includes(kw.toLowerCase()))) return m;
  }
  return MOOD_PALETTE[1];
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function seededRand(seed) {
  const x = Math.sin(seed * 91.3458) * 47453.5453;
  return x - Math.floor(x);
}

function formatCoords(raHours, decDeg) {
  const h = Math.floor(raHours);
  const m = Math.round((raHours - h) * 60);
  const sign = decDeg >= 0 ? '+' : '-';
  const absD = Math.abs(decDeg);
  const d = Math.floor(absD);
  const dm = Math.round((absD - d) * 60);
  return `RA ${String(h).padStart(2, '0')}h${String(m).padStart(2, '0')}m · Dec ${sign}${d}°${String(dm).padStart(2, '0')}'`;
}

/** 星体沿星云框架流动的目标位置（无底图，靠坐标轨道与微流场） */
function computeFrameworkTarget(map, index, total, t) {
  const progress = (index + 1) / Math.max(total, 14);
  const r = 44 + Math.pow(progress, 0.74) * 390;
  const arm = index % map.armCount;
  const jitter = (seededRand(index + 19) - 0.5) * 0.48;

  let lx = 0;
  let ly = 0;

  if (map.mode === 'binary') {
    const side = index % 2 === 0 ? -1 : 1;
    const cx = side * 190;
    const cy = side * -35;
    const a = index * 1.15 + t * 0.14 * side + jitter;
    const br = 36 + (index % 6) * 28;
    lx = cx + Math.cos(a) * br;
    ly = cy + Math.sin(a) * br;
  } else if (map.mode === 'stream') {
    const span = (progress - 0.5) * 920;
    const wave = Math.sin(span * 0.008 + t * 0.35 + arm) * (68 + arm * 24);
    lx = span;
    ly = wave + jitter * 90;
  } else if (map.mode === 'beacon') {
    const ring = 140 + (index % 3) * 95;
    const a = (index * 2.39996) + t * 0.12;
    lx = Math.cos(a) * ring;
    ly = Math.sin(a) * ring;
  } else {
    const a = (arm * Math.PI * 2) / map.armCount + progress * 4.35 + t * 0.08 + jitter;
    lx = Math.cos(a) * r;
    ly = Math.sin(a) * r;
  }

  const cosR = Math.cos(map.rot);
  const sinR = Math.sin(map.rot);
  return {
    x: lx * cosR - ly * sinR * map.tilt,
    y: lx * sinR + ly * cosR * map.tilt,
  };
}

export default function MemoryGalaxyPage({ onExitToHome, activeMode = 'galaxy' }) {
  const navigate = useNavigate();
  const canvasRef = useRef(null);

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mapIndex, setMapIndex] = useState(0);
  const [showGrid, setShowGrid] = useState(false);
  const [moodFilter, setMoodFilter] = useState('all');
  const [hovered, setHovered] = useState(null);
  const [landedEntry, setLandedEntry] = useState(null);
  const [zoomUi, setZoomUi] = useState(1);

  const currentMap = FLOW_MAPS[mapIndex] || FLOW_MAPS[0];

  const stateRef = useRef({
    stars: [],
    bgStars: [],
    camera: { x: 0, y: 0, zoom: 1, targetZoom: 1, targetX: 0, targetY: 0 },
    pan: { active: false, lastX: 0, lastY: 0, moved: false },
    pointer: { x: 0, y: 0, active: false },
    moodFilter: 'all',
    showGrid: false,
    hoveredId: null,
  });

  useEffect(() => {
    stateRef.current.moodFilter = moodFilter;
  }, [moodFilter]);

  useEffect(() => {
    stateRef.current.showGrid = showGrid;
  }, [showGrid]);

  useEffect(() => {
    let active = true;
    async function loadEntries() {
      setLoading(true);
      const { data, error } = await supabase
        .from('page_entries')
        .select('id, slug, title, body, excerpt, tag, date_label, created_at')
        .order('created_at', { ascending: true })
        .limit(160);

      if (!active) return;
      if (!error && Array.isArray(data)) {
        setEntries(data);
      }
      setLoading(false);
    }
    loadEntries();
    return () => {
      active = false;
    };
  }, []);

  const starSeeds = useMemo(() => {
    return entries.map((entry, idx) => {
      const mood = resolveMood(entry);
      const len = (entry.body || entry.excerpt || '').length;
      const size = clamp(3.0 + Math.sqrt(len) * 0.14, 3.2, 6.4);
      const hasSpikes = len > 180 || idx % 3 === 0;
      const haloCount = clamp(Math.round(3 + len / 350), 3, 7);
      return {
        ...entry,
        mood,
        size,
        hasSpikes,
        haloCount,
        phase: seededRand(idx + 41) * Math.PI * 2,
        spikeRot: seededRand(idx + 89) * Math.PI * 0.5,
      };
    });
  }, [entries]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    stateRef.current.bgStars = Array.from({ length: 720 }, (_, i) => ({
      x: (seededRand(i + 5000) - 0.5) * 2600,
      y: (seededRand(i + 9000) - 0.5) * 2000,
      r: 0.4 + seededRand(i + 13000) * 1.15,
      alpha: 0.15 + seededRand(i + 17000) * 0.52,
      phase: seededRand(i + 21000) * Math.PI * 2,
    }));

    const prevMap = new Map(stateRef.current.stars.map((s) => [s.id, s]));
    stateRef.current.stars = starSeeds.map((seed, idx) => {
      const prev = prevMap.get(seed.id);
      const initPos = computeFrameworkTarget(currentMap, idx, starSeeds.length, 0);
      return prev
        ? { ...prev, ...seed, index: idx }
        : { ...seed, index: idx, x: initPos.x, y: initPos.y, vx: 0, vy: 0 };
    });

    const findNearestAtScreen = (sx, sy) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const { stars, camera, moodFilter: filterKey } = stateRef.current;
      let best = null;
      let bestD = Math.max(28, 22 * Math.sqrt(camera.zoom));

      for (const s of stars) {
        if (filterKey !== 'all' && filterKey !== s.mood.key) continue;
        const px = (s.x - camera.x) * camera.zoom + w / 2;
        const py = (s.y - camera.y) * camera.zoom + h / 2;
        const d = Math.hypot(sx - px, sy - py);
        if (d < bestD) {
          bestD = d;
          best = { star: s, sx: px, sy: py };
        }
      }
      return best;
    };

    const onWheel = (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.88 : 1.14;
      const next = clamp(stateRef.current.camera.targetZoom * factor, 0.45, 3.4);
      stateRef.current.camera.targetZoom = next;
      setZoomUi(Number(next.toFixed(2)));
    };

    const onPointerDown = (e) => {
      stateRef.current.pan.active = true;
      stateRef.current.pan.lastX = e.clientX;
      stateRef.current.pan.lastY = e.clientY;
      stateRef.current.pan.moved = false;
      stateRef.current.pointer.x = e.clientX;
      stateRef.current.pointer.y = e.clientY;
      stateRef.current.pointer.active = true;
    };

    const onPointerMove = (e) => {
      stateRef.current.pointer.x = e.clientX;
      stateRef.current.pointer.y = e.clientY;
      stateRef.current.pointer.active = true;

      if (stateRef.current.pan.active) {
        const dx = e.clientX - stateRef.current.pan.lastX;
        const dy = e.clientY - stateRef.current.pan.lastY;
        if (Math.hypot(dx, dy) > 10) stateRef.current.pan.moved = true;
        const z = stateRef.current.camera.zoom;
        stateRef.current.camera.targetX -= dx / z;
        stateRef.current.camera.targetY -= dy / z;
        stateRef.current.camera.x = stateRef.current.camera.targetX;
        stateRef.current.camera.y = stateRef.current.camera.targetY;
        stateRef.current.pan.lastX = e.clientX;
        stateRef.current.pan.lastY = e.clientY;
      }
    };

    const onPointerUp = (e) => {
      const wasClick = stateRef.current.pan.active && !stateRef.current.pan.moved;
      stateRef.current.pan.active = false;
      if (wasClick) {
        const hit = findNearestAtScreen(e.clientX, e.clientY);
        if (hit) setLandedEntry(hit.star);
      }
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let rafId = 0;
    let tick = 0;

    const loop = () => {
      tick += 1;
      const t = tick * 0.016;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const { stars, bgStars, camera, pointer, moodFilter: filterKey, showGrid: drawGrid } = stateRef.current;

      camera.x += (camera.targetX - camera.x) * 0.1;
      camera.y += (camera.targetY - camera.y) * 0.1;
      camera.zoom += (camera.targetZoom - camera.zoom) * 0.1;

      // 物理牵引：星体顺着当前星云框架流动
      for (const s of stars) {
        const target = computeFrameworkTarget(currentMap, s.index, stars.length, t);
        s.vx = (s.vx + (target.x - s.x) * 0.018) * 0.88;
        s.vy = (s.vy + (target.y - s.y) * 0.018) * 0.88;
        s.x += s.vx;
        s.y += s.vy;
      }

      ctx.fillStyle = '#020409';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x, -camera.y);

      // 背景恒星海
      for (const b of bgStars) {
        const tw = 0.65 + Math.sin(t * 1.4 + b.phase) * 0.35;
        ctx.fillStyle = `rgba(220, 232, 255, ${(b.alpha * tw).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (drawGrid) {
        ctx.save();
        ctx.strokeStyle = 'rgba(145, 185, 255, 0.12)';
        ctx.lineWidth = 1 / camera.zoom;
        for (let gx = -720; gx <= 720; gx += 180) {
          ctx.beginPath();
          ctx.moveTo(gx, -540);
          ctx.lineTo(gx, 540);
          ctx.stroke();
        }
        for (let gy = -540; gy <= 540; gy += 180) {
          ctx.beginPath();
          ctx.moveTo(-720, gy);
          ctx.lineTo(720, gy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 光学质感文章星体（光晕 + 微尘环 + 十字衍射星芒 + 锐利星核）
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (const s of stars) {
        const dimmed = filterKey !== 'all' && filterKey !== s.mood.key;
        const isHovered = stateRef.current.hoveredId === s.id;
        const pulse = 1 + Math.sin(t * 2.2 + s.phase) * 0.14;
        const alphaBase = dimmed ? 0.18 : 0.92;

        // 1. 柔和色温晕圈
        const haloR = s.size * (isHovered ? 4.4 : 3.2) * pulse;
        const grad = ctx.createRadialGradient(s.x, s.y, 0.2, s.x, s.y, haloR);
        grad.addColorStop(0, s.mood.core);
        grad.addColorStop(0.28, s.mood.color);
        grad.addColorStop(0.65, s.mood.halo);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alphaBase * 0.85;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, haloR, 0, Math.PI * 2);
        ctx.fill();

        // 2. 极细环绕伴星微尘
        ctx.globalAlpha = alphaBase * 0.45;
        ctx.fillStyle = s.mood.color;
        for (let k = 0; k < s.haloCount; k += 1) {
          const oa = s.phase + t * (0.45 + k * 0.08) + (k * Math.PI * 2) / s.haloCount;
          const od = s.size * (2.6 + (k % 3) * 1.15);
          ctx.beginPath();
          ctx.arc(s.x + Math.cos(oa) * od, s.y + Math.sin(oa) * od, 0.75, 0, Math.PI * 2);
          ctx.fill();
        }

        // 3. 十字衍射星芒（增强真实天文望远镜质感）
        if (s.hasSpikes || isHovered) {
          const spikeLen = s.size * (isHovered ? 5.6 : 3.4) * pulse;
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.spikeRot);
          ctx.globalAlpha = alphaBase * (isHovered ? 0.75 : 0.34);
          const spGradX = ctx.createLinearGradient(-spikeLen, 0, spikeLen, 0);
          spGradX.addColorStop(0, 'rgba(255,255,255,0)');
          spGradX.addColorStop(0.5, s.mood.core);
          spGradX.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = spGradX;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(-spikeLen, 0);
          ctx.lineTo(spikeLen, 0);
          ctx.moveTo(0, -spikeLen * 0.85);
          ctx.lineTo(0, spikeLen * 0.85);
          ctx.stroke();
          ctx.restore();
        }

        // 4. 锐利高亮星核
        ctx.globalAlpha = dimmed ? 0.25 : 1;
        ctx.fillStyle = s.mood.core;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 0.56, 0, Math.PI * 2);
        ctx.fill();

        if (isHovered) {
          ctx.globalAlpha = 0.85;
          ctx.strokeStyle = '#e8f1ff';
          ctx.lineWidth = 1.1 / camera.zoom;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size + 7, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();

      const hit = pointer.active ? findNearestAtScreen(pointer.x, pointer.y) : null;
      const nextId = hit ? hit.star.id : null;
      if (hit) {
        const ra = (((currentMap.raHours + hit.star.x / 200) % 24) + 24) % 24;
        const dec = clamp(currentMap.decDeg - hit.star.y / 32, -90, 90);
        const payload = { ...hit.star, sx: hit.sx, sy: hit.sy, coordText: formatCoords(ra, dec) };
        if (nextId !== stateRef.current.hoveredId) {
          stateRef.current.hoveredId = nextId;
          setHovered(payload);
        } else {
          setHovered((prev) => (prev ? { ...prev, sx: hit.sx, sy: hit.sy } : payload));
        }
      } else if (stateRef.current.hoveredId !== null) {
        stateRef.current.hoveredId = null;
        setHovered(null);
      }

      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [starSeeds, currentMap]);

  const switchFlowMap = (dir) => {
    setMapIndex((prev) => (prev + dir + FLOW_MAPS.length) % FLOW_MAPS.length);
  };

  const stepZoom = (delta) => {
    const next = clamp(stateRef.current.camera.targetZoom + delta, 0.45, 3.4);
    stateRef.current.camera.targetZoom = next;
    setZoomUi(Number(next.toFixed(2)));
  };

  const switchToList = () => {
    try {
      sessionStorage.setItem('memory_galaxy_dismissed', '1');
    } catch {}
    if (onExitToHome) onExitToHome();
    else navigate('/');
  };

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', background: '#020409', color: '#eef4ff' }}>
      <canvas ref={canvasRef} style={{ display: 'block', touchAction: 'none', cursor: hovered ? 'pointer' : 'grab' }} />

      <div style={{ position: 'fixed', top: 16, left: 16, right: 16, display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', pointerEvents: 'none' }}>
        <div style={{ pointerEvents: 'auto', display: 'inline-flex', background: 'rgba(8,12,24,0.75)', backdropFilter: 'blur(12px)', border: '1px
