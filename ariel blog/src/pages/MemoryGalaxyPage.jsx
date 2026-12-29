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
  { key: 'excited', label: '亢奋', core: '#FFF5D1', color: '#E8B84B', match: ['亢奋', '开心', '爽', '燃', '兴奋', '惊喜', 'excited', 'joy'] },
  { key: 'calm', label: '平静', core: '#DCEEFF', color: '#5E9CE8', match: ['平静', '治愈', '安静', '日常', '放松', 'calm', 'peace'] },
  { key: 'emo', label: 'emo', core: '#EFE4FF', color: '#9D6CE0', match: ['emo', '暗紫', '忧郁', '深夜', '敏感', '孤独', 'sad'] },
  { key: 'rant', label: '吐槽', core: '#FFE2DA', color: '#E56653', match: ['吐槽', '愤怒', '烦', '崩溃', '骂', '碎碎念', 'rant'] },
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
      const dist = 48 + Math.sqrt(idx + 1) * 76;
      const len = (entry.body || entry.excerpt || '').length;
      const size = clamp(2.8 + Math.sqrt(len) * 0.14, 3.0, 6.2);
      const dustCount = Math.round(clamp(6 + len / 150, 6, 16));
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

    stateRef.current.bgNoise = Array.from({ length: 280 }, (_, i) => ({
      x: (seededRand(i + 4000) - 0.5) * 2400,
      y: (seededRand(i + 8000) - 0.5) * 1800,
      r: 0.35 + seededRand(i + 12000) * 0.85,
      alpha: 0.08 + seededRand(i + 16000) * 0.22,
      phase: seededRand(i + 20000) * Math.PI * 2,
    }));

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
        const dist = 14 + seededRand(idx * 53 + d * 7 + 9) * 70;
        nextDust.push({
          ownerId: seed.id,
          mood: seed.mood,
          x: core.x + Math.cos(a) * dist,
          y: core.y + Math.sin(a) * dist,
          vx: 0,
          vy: 0,
          r: 0.5 + seededRand(idx * 31 + d * 19 + 5) * 1.4,
          alpha: 0.05 + seededRand(idx * 29 + d * 11 + 2) * 0.14,
          orbitR: dist,
          orbitAngle: a,
          orbitSpeed: (0.003 + seededRand(d + 1) * 0.006) * (d % 2 === 0 ? 1 : -1),
        });
      }
    });

    stateRef.current.cores = nextCores;
    stateRef.current.dust = nextDust;

    const findNearestCoreAtScreen = (sx, sy) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const { cores, camera, moodFilter: filterKey } = stateRef.current;
      let best = null;
      let bestD = Math.max(26, 20 * Math.sqrt(camera.zoom));

      for (const c of cores) {
        const dimmed = filterKey !== 'all' && filterKey !== c.mood.key;
        if (dimmed) continue;
        const px = (c.x - camera.x) * camera.zoom + w / 2;
        const py = (c.y - camera.y) * camera.zoom + h / 2;
        const d = Math.hypot(sx - px, sy - py);
        if (d < bestD) {
          bestD = d;
          best = { core: c, sx: px, sy: py };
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
        const hit = findNearestCoreAtScreen(e.clientX, e.clientY);
        if (hit) setLandedEntry(hit.core);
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

      for (const c of cores) {
        const f = sampleFlow(flowMode, c.x, c.y, t);
        c.vx = (c.vx + f.vx * 0.05) * 0.94;
        c.vy = (c.vy + f.vy * 0.05) * 0.94;
        c.x = clamp(c.x + c.vx, -720, 720);
        c.y = clamp(c.y + c.vy, -520, 520);
      }

      for (const p of dust) {
        const owner = coreById.get(p.ownerId);
        const f = sampleFlow(flowMode, p.x, p.y, t);
        p.orbitAngle += p.orbitSpeed;
        const targetX = (owner ? owner.x : 0) + Math.cos(p.orbitAngle) * p.orbitR;
        const targetY = (owner ? owner.y : 0) + Math.sin(p.orbitAngle) * p.orbitR;
        p.vx = (p.vx + (targetX - p.x) * 0.004 + f.vx * 0.03) * 0.92;
        p.vy = (p.vy + (targetY - p.y) * 0.004 + f.vy * 0.03) * 0.92;
        p.x += p.vx;
        p.y += p.vy;
      }

      ctx.fillStyle = '#020409';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x, -camera.y);

      for (const s of bgNoise) {
        const tw = 0.55 + Math.sin(t * 1.3 + s.phase) * 0.45;
        ctx.fillStyle = `rgba(215, 228, 255, ${(s.alpha * tw).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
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

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 克制的伴星尘埃（不再过曝）
      for (const p of dust) {
        const dimmed = filterKey !== 'all' && filterKey !== p.mood.key;
        const alpha = dimmed ? p.alpha * 0.12 : p.alpha;
        const grad = ctx.createRadialGradient(p.x, p.y, 0.1, p.x, p.y, p.r * 2.2);
        grad.addColorStop(0, p.mood.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alpha;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 收敛后的文章星核
      for (const c of cores) {
        const dimmed = filterKey !== 'all' && filterKey !== c.mood.key;
        const isHovered = stateRef.current.hoveredId === c.id;
        const pulse = 1 + Math.sin(t * 2.0 + c.phase) * 0.12;
        const haloR = c.size * (isHovered ? 3.2 : 2.2) * pulse;

        ctx.globalAlpha = dimmed ? 0.18 : 0.78;
        const grad = ctx.createRadialGradient(c.x, c.y, 0.3, c.x, c.y, haloR);
        grad.addColorStop(0, c.mood.core);
        grad.addColorStop(0.45, c.mood.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(c.x, c.y, haloR, 0, Math.PI * 2);
        ctx.fill();

        // 锐利小星核
        ctx.globalAlpha = dimmed ? 0.25 : 0.95;
        ctx.fillStyle = c.mood.core;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.size * 0.55, 0, Math.PI * 2);
        ctx.fill();

        if (isHovered) {
          ctx.globalAlpha = 0.85;
          ctx.strokeStyle = '#dce8ff';
          ctx.lineWidth = 1.1 / camera.zoom;
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.size + 6.5, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();

      const hit = pointer.active ? findNearestCoreAtScreen(pointer.x, pointer.y) : null;
      const nextId = hit ? hit.core.id : null;
      if (hit) {
        const ra = (((currentMap.raHours + hit.core.x / 200) % 24) + 24) % 24;
        const dec = clamp(currentMap.decDeg - hit.core.y / 32, -90, 90);
        const payload = { ...hit.core, sx: hit.sx, sy: hit.sy, coordText: formatCoords(ra, dec) };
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

      <div style={{ position: 'fixed', bottom: 16, left: 16, right: 16, display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', pointerEvents: 'none' }}>
        <div style={{ pointerEvents: 'auto', display: 'inline-flex', gap: 6, flexWrap: 'wrap', background: 'rgba(8,12,24,0.75)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.13)', borderRadius: 999, padding: '6px 12px', fontSize: 12 }}>
          <button type="button" onClick={() => setMoodFilter('all')} style={{ background: moodFilter === 'all' ? 'rgba(255,255,255,0.16)' : 'transparent', color: '#fff', border: 'none', borderRadius: 999, padding: '3px 9px', cursor: 'pointer' }}>
            星核 ({loading ? '…' : entries.length})
          </button>
          {MOOD_PALETTE.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setMoodFilter((prev) => (prev === m.key ? 'all' : m.key))}
              style={{ background: moodFilter === m.key ? 'rgba(255,255,255,0.16)' : 'transparent', color: '#eef4ff', border: 'none', borderRadius: 999, padding: '3px 9px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <i style={{ width: 7, height: 7, borderRadius: '50%', background: m.color }} />
              {m.label}
            </button>
          ))}
        </div>
        <div style={{ background: 'rgba(8,12,24,0.68)', borderRadius: 999, padding: '6px 12px', fontSize: 11, color: 'rgba(218,230,255,0.78)' }}>
          {formatCoords(currentMap.raHours, currentMap.decDeg)} · 拖拽漫游 · 滚轮缩放
        </div>
      </div>

      {hovered && !landedEntry && (
        <div
          style={{
            position: 'fixed',
            left: Math.min(hovered.sx + 14, window.innerWidth - 270),
            top: Math.min(hovered.sy + 14, window.innerHeight - 96),
            background: 'rgba(7, 11, 22, 0.9)',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255,255,255,0.18)',
            borderRadius: 12,
            padding: '9px 12px',
            pointerEvents: 'none',
            maxWidth: 260,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 600 }}>{hovered.title || '未命名日记'}</div>
          <div style={{ fontSize: 11, color: 'rgba(218,229,255,0.75)', marginTop: 2 }}>
            {hovered.coordText} · {hovered.mood?.label}
          </div>
        </div>
      )}

      {landedEntry && (
        <div
          onClick={() => setLandedEntry(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(3,5,12,0.72)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 40 }}
        >
          <article onClick={(e) => e.stopPropagation()} style={{ width: 'min(620px, 100%)', maxHeight: '80vh', overflowY: 'auto', background: '#FAF7F2', color: '#2F261F', borderRadius: 18, padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div style={{ fontSize: 12, color: '#8A7E72' }}>{landedEntry.date_label || ''} · {landedEntry.mood?.label || '平静'}</div>
                <h2 style={{ margin: '6px 0 0', fontSize: 22 }}>{landedEntry.title || '未命名日记'}</h2>
              </div>
              <button type="button" onClick={() => setLandedEntry(null)} style={{ background: 'transparent', border: '1px solid #DDD3C5', borderRadius: 8, padding: 6, cursor: 'pointer', color: '#3E3328' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ marginTop: 16, lineHeight: 1.8, fontSize: 15 }}>
              <BodyBlocks text={landedEntry.body || landedEntry.excerpt || ''} />
            </div>
            <div style={{ marginTop: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Link to={`/post/${entryKey(landedEntry)}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#4A3728', fontWeight: 600, fontSize: 13 }}>
                打开独立文章页 <ArrowUpRight size={15} />
              </Link>
              <button type="button" onClick={() => setLandedEntry(null)} style={{ background: '#4A3728', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 14px', fontSize: 13, cursor: 'pointer' }}>
                继续遨游
              </button>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
