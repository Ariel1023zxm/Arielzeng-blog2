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
  { key: 'excited', label: '亢奋', core: '#FFF7DA', color: '#F7C95C', match: ['亢奋', '开心', '爽', '燃', '兴奋', '惊喜', 'excited', 'joy'] },
  { key: 'calm', label: '平静', core: '#E6F2FF', color: '#78B6FF', match: ['平静', '治愈', '安静', '日常', '放松', 'calm', 'peace'] },
  { key: 'emo', label: 'emo', core: '#F4EAFF', color: '#B784FF', match: ['emo', '暗紫', '忧郁', '深夜', '敏感', '孤独', 'sad'] },
  { key: 'rant', label: '吐槽', core: '#FFE8E2', color: '#FF7B66', match: ['吐槽', '愤怒', '烦', '崩溃', '骂', '碎碎念', 'rant'] },
];

const FLOW_MAPS = [
  { id: 'vortex', name: '旋涡星云', mode: 'vortex', raHours: 0.71, decDeg: 41.27 },
  { id: 'binary', name: '双核缠绕', mode: 'binary', raHours: 5.58, decDeg: -5.39 },
  { id: 'stream', name: '潮汐星河', mode: 'stream', raHours: 10.75, decDeg: -59.86 },
  { id: 'beacon', name: '深空灯塔', mode: 'beacon', raHours: 18.59, decDeg: -16.18 },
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

/** 计算活星云流场向量（无需外部图片，纯数学产生有机流动） */
function sampleFlow(mode, x, y, t) {
  const scale = 0.0032;
  if (mode === 'binary') {
    const c1x = -210 + Math.cos(t * 0.4) * 35;
    const c1y = Math.sin(t * 0.4) * 28;
    const c2x = 210 - Math.cos(t * 0.4) * 35;
    const c2y = -Math.sin(t * 0.4) * 28;
    const dx1 = x - c1x;
    const dy1 = y - c1y;
    const d1 = Math.hypot(dx1, dy1) + 40;
    const dx2 = x - c2x;
    const dy2 = y - c2y;
    const d2 = Math.hypot(dx2, dy2) + 40;
    return {
      vx: (-dy1 / d1) * 0.55 + (-dy2 / d2) * 0.55 - x * 0.0005,
      vy: (dx1 / d1) * 0.55 + (dx2 / d2) * 0.55 - y * 0.0005,
    };
  }
  if (mode === 'stream') {
    const wave = Math.sin(x * 0.006 + t * 0.5) * 0.45;
    return {
      vx: 0.42 + Math.cos(y * scale + t * 0.35) * 0.25 - x * 0.00035,
      vy: wave - y * 0.0012,
    };
  }
  if (mode === 'beacon') {
    const angle = Math.atan2(y, x);
    const r = Math.hypot(x, y) + 1;
    const ringForce = (260 - r) * 0.0009;
    return {
      vx: (-Math.sin(angle) * 0.48 + (x / r) * ringForce) * 0.85,
      vy: (Math.cos(angle) * 0.48 + (y / r) * ringForce) * 0.85,
    };
  }
  // 默认 vortex：多频正弦 curl 旋涡
  const n1 = Math.sin(x * scale + t * 0.35) * Math.cos(y * scale - t * 0.28);
  const n2 = Math.cos(x * scale * 1.3 - t * 0.22) * Math.sin(y * scale * 1.3 + t * 0.3);
  const r = Math.hypot(x, y) + 1;
  return {
    vx: n1 * 0.55 - (y / r) * 0.26 - x * 0.00035,
    vy: n2 * 0.55 + (x / r) * 0.26 - y * 0.00035,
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
    cores: [],
    dust: [],
    bgNoise: [],
    camera: { x: 0, y: 0, zoom: 1, targetZoom: 1, targetX: 0, targetY: 0 },
    pan: { active: false, lastX: 0, lastY: 0, moved: false },
    pointer: { x: 0, y: 0, active: false },
    moodFilter: 'all',
    showGrid: false,
    hoveredId: null,
    flowMode: 'vortex',
  });

  useEffect(() => {
    stateRef.current.moodFilter = moodFilter;
  }, [moodFilter]);

  useEffect(() => {
    stateRef.current.showGrid = showGrid;
  }, [showGrid]);

  useEffect(() => {
    stateRef.current.flowMode = currentMap.mode;
  }, [currentMap.mode]);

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

  const coreSeeds = useMemo(() => {
    return entries.map((entry, idx) => {
      const mood = resolveMood(entry);
      const angle = idx * 2.39996;
      const dist = 40 + Math.sqrt(idx + 1) * 68;
      const len = (entry.body || entry.excerpt || '').length;
      const size = clamp(3.4 + Math.sqrt(len) * 0.22, 3.5, 9.5);
      const dustCount = Math.round(clamp(10 + len / 90, 10, 28));
      return {
        ...entry,
        mood,
        size,
        dustCount,
        initX: Math.cos(angle) * dist,
        initY: Math.sin(angle) * dist * 0.78,
        phase: seededRand(idx + 13) * Math.PI * 2,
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

    // 极暗远景星噪（0 篇文章时也只剩暗夜）
    stateRef.current.bgNoise = Array.from({ length: 240 }, (_, i) => ({
      x: (seededRand(i + 4000) - 0.5) * 2400,
      y: (seededRand(i + 8000) - 0.5) * 1800,
      r: 0.35 + seededRand(i + 12000) * 0.9,
      alpha: 0.06 + seededRand(i + 16000) * 0.2,
      phase: seededRand(i + 20000) * Math.PI * 2,
    }));

    // 保留已有星核位置，只为新增文章长出新星核与伴星尘埃
    const existingMap = new Map(stateRef.current.cores.map((c) => [c.id, c]));
    const nextCores = [];
    const nextDust = [];

    coreSeeds.forEach((seed, idx) => {
      const prev = existingMap.get(seed.id);
      const core = prev
        ? { ...prev, ...seed, x: prev.x, y: prev.y, vx: prev.vx, vy: prev.vy }
        : { ...seed, x: seed.initX, y: seed.initY, vx: 0, vy: 0 };
      nextCores.push(core);

      for (let d = 0; d < seed.dustCount; d += 1) {
        const a = seededRand(idx * 97 + d * 13 + 3) * Math.PI * 2;
        const dist = 12 + seededRand(idx * 53 + d * 7 + 9) * 85;
        nextDust.push({
          ownerId: seed.id,
          mood: seed.mood,
          x: core.x + Math.cos(a) * dist,
          y: core.y + Math.sin(a) * dist,
          vx: 0,
          vy: 0,
          r: 0.7 + seededRand(idx * 31 + d * 19 + 5) * 2.4,
          alpha: 0.12 + seededRand(idx * 29 + d * 11 + 2) * 0.34,
          orbitR: dist,
          orbitAngle: a,
          orbitSpeed: (0.004 + seededRand(d + 1) * 0.008) * (d % 2 === 0 ? 1 : -1),
        });
      }
    });

    stateRef.current.cores = nextCores;
    stateRef.current.dust = nextDust;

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
    };

    const onPointerMove = (e) => {
      stateRef.current.pointer.x = e.clientX;
      stateRef.current.pointer.y = e.clientY;
      stateRef.current.pointer.active = true;

      if (stateRef.current.pan.active) {
        const dx = e.clientX - stateRef.current.pan.lastX;
        const dy = e.clientY - stateRef.current.pan.lastY;
        if (Math.hypot(dx, dy) > 4) stateRef.current.pan.moved = true;
        const z = stateRef.current.camera.zoom;
        stateRef.current.camera.targetX -= dx / z;
        stateRef.current.camera.targetY -= dy / z;
        stateRef.current.camera.x = stateRef.current.camera.targetX;
        stateRef.current.camera.y = stateRef.current.camera.targetY;
        stateRef.current.pan.lastX = e.clientX;
        stateRef.current.pan.lastY = e.clientY;
      }
    };

    const onPointerUp = () => {
      const wasClick = stateRef.current.pan.active && !stateRef.current.pan.moved;
      stateRef.current.pan.active = false;
      if (wasClick && stateRef.current.hoveredId) {
        const found = stateRef.current.cores.find((c) => c.id === stateRef.current.hoveredId);
        if (found) setLandedEntry(found);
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
      const { cores, dust, bgNoise, camera, pointer, moodFilter: filterKey, showGrid: drawGrid, flowMode } = stateRef.current;

      camera.x += (camera.targetX - camera.x) * 0.1;
      camera.y += (camera.targetY - camera.y) * 0.1;
      camera.zoom += (camera.targetZoom - camera.zoom) * 0.1;

      const coreById = new Map(cores.map((c) => [c.id, c]));

      // 1. 流场驱动文章星核
      for (const c of cores) {
        const f = sampleFlow(flowMode, c.x, c.y, t);
        c.vx = (c.vx + f.vx * 0.06) * 0.94;
        c.vy = (c.vy + f.vy * 0.06) * 0.94;
        c.x = clamp(c.x + c.vx, -720, 720);
        c.y = clamp(c.y + c.vy, -520, 520);
      }

      // 2. 流场 + 伴星缠绕驱动活星云尘埃
      for (const p of dust) {
        const owner = coreById.get(p.ownerId);
        const f = sampleFlow(flowMode, p.x, p.y, t);
        p.orbitAngle += p.orbitSpeed;
        const targetX = (owner ? owner.x : 0) + Math.cos(p.orbitAngle) * p.orbitR;
        const targetY = (owner ? owner.y : 0) + Math.sin(p.orbitAngle) * p.orbitR;
        p.vx = (p.vx + (targetX - p.x) * 0.004 + f.vx * 0.04) * 0.92;
        p.vy = (p.vy + (targetY - p.y) * 0.004 + f.vy * 0.04) * 0.92;
        p.x += p.vx;
        p.y += p.vy;
      }

      // 3. 深空黑底
      ctx.fillStyle = '#020409';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x, -camera.y);

      // 极暗远景星噪
      for (const s of bgNoise) {
        const tw = 0.5 + Math.sin(t * 1.4 + s.phase) * 0.5;
        ctx.fillStyle = `rgba(215, 228, 255, ${(s.alpha * tw).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 可选坐标网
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

      // 叠加模式绘制活星云尘埃
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of dust) {
        const dimmed = filterKey !== 'all' && filterKey !== p.mood.key;
        const alpha = dimmed ? p.alpha * 0.15 : p.alpha;
        const grad = ctx.createRadialGradient(p.x, p.y, 0.2, p.x, p.y, p.r * 3.8);
        grad.addColorStop(0, p.mood.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alpha;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // 文章星核 + 悬停检测
      let hit = null;
      let bestD = 26;

      for (const c of cores) {
        const sx = (c.x - camera.x) * camera.zoom + w / 2;
        const sy = (c.y - camera.y) * camera.zoom + h / 2;
        const dimmed = filterKey !== 'all' && filterKey !== c.mood.key;

        if (pointer.active && !dimmed) {
          const d = Math.hypot(pointer.x - sx, pointer.y - sy);
          if (d < bestD) {
            bestD = d;
            const ra = (((currentMap.raHours + c.x / 200) % 24) + 24) % 24;
            const dec = clamp(currentMap.decDeg - c.y / 32, -90, 90);
            hit = { ...c, sx, sy, coordText: formatCoords(ra, dec) };
          }
        }

        const pulse = 1 + Math.sin(t * 2.2 + c.phase) * 0.18;
        const glowR = c.size * 4.5 * pulse;
        ctx.globalAlpha = dimmed ? 0.18 : 0.96;
        const grad = ctx.createRadialGradient(c.x, c.y, 0.5, c.x, c.y, glowR);
        grad.addColorStop(0, c.mood.core);
        grad.addColorStop(0.3, c.mood.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(c.x, c.y, glowR, 0, Math.PI * 2);
        ctx.fill();

        if (stateRef.current.hoveredId === c.id) {
          ctx.globalAlpha = 0.95;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4 / camera.zoom;
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.size + 6, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();

      const nextId = hit ? hit.id : null;
      if (nextId !== stateRef.current.hoveredId) {
        stateRef.current.hoveredId = nextId;
        setHovered(hit);
      } else if (hit) {
        setHovered(hit);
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
  }, [coreSeeds, currentMap.raHours, currentMap.decDeg]);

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

      {/* 顶部控制栏 */}
      <div style={{ position: 'fixed', top: 16, left: 16, right: 16, display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', pointerEvents: 'none' }}>
        <div style={{ pointerEvents: 'auto', display: 'inline-flex', background: 'rgba(8,12,24,0.75)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 999, padding: 4 }}>
          <button
            type="button"
            onClick={() => navigate('/galaxy')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: 999, border: 'none', fontSize: 12, fontWeight: 600, cursor: 'pointer', background: activeMode === 'galaxy' ? 'rgba(130,177,255,0.25)' : 'transparent', color: '#fff' }}
          >
            <Orbit size={14} /> 星河形态
          </button>
          <button
            type="button"
            onClick={switchToList}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: 999, border: 'none', fontSize: 12, fontWeight: 600, cursor: 'pointer', background: 'transparent', color: 'rgba(226,236,255,0.82)' }}
          >
            <List size={14} /> 列表主页
          </button>
        </div>

        <div style={{ pointerEvents: 'auto', display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'rgba(8,12,24,0.75)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 999, padding: '4px 8px', fontSize: 12 }}>
            <button type="button" onClick={() => switchFlowMap(-1)} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', display: 'inline-flex' }}><ChevronLeft size={15} /></button>
            <span style={{ padding: '0 6px', fontWeight: 600 }}>{currentMap.name}</span>
            <button type="button" onClick={() => switchFlowMap(1)} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', display: 'inline-flex' }}><ChevronRight size={15} /></button>
          </div>
          <button type="button" onClick={() => setShowGrid((g) => !g)} style={{ padding: '7px 11px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.15)', background: showGrid ? 'rgba(120,182,255,0.2)' : 'rgba(8,12,24,0.75)', color: '#fff', cursor: 'pointer', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Crosshair size={13} /> 坐标网
          </button>
          <button type="button" onClick={() => stepZoom(0.3)} style={{ padding: 7, borderRadius: 999, border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(8,12,24,0.75)', color: '#fff', cursor: 'pointer' }}><ZoomIn size={14} /></button>
          <button type="button" onClick={() => stepZoom(-0.3)} style={{ padding: 7, borderRadius: 999, border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(8,12,24,0.75)', color: '#fff', cursor: 'pointer' }}><ZoomOut size={14} /></button>
          <button
            type="button"
            onClick={() => {
              stateRef.current.camera = { x: 0, y: 0, zoom: 1, targetZoom: 1, targetX: 0, targetY: 0 };
              setZoomUi(1);
            }}
            style={{ padding: '7px 10px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(8,12,24,0.75)', color: '#fff', cursor: 'pointer', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            <RotateCcw size={13} /> {zoomUi}x
          </button>
        </div>
      </div>

      {/* 底部情绪筛选与坐标信息 */}
      <div style={{ position: 'fixed', bottom: 16, left: 16, right: 16, display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', pointerEvents: 'none' }}>
        <div style={{ pointerEvents: 'auto', display: 'inline-flex', gap: 6, flexWrap: 'wrap', background: 'rgba(8,12,24,0.75)', backdropFilter: 'blur(12px
