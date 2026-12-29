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
  { key: 'excited', label: '亢奋', core: '#FFF6D6', color: '#F2C14E', match: ['亢奋', '开心', '爽', '燃', '兴奋', '惊喜', 'excited', 'joy'] },
  { key: 'calm', label: '平静', core: '#E2F0FF', color: '#69A6F2', match: ['平静', '治愈', '安静', '日常', '放松', 'calm', 'peace'] },
  { key: 'emo', label: 'emo', core: '#F1E6FF', color: '#A575E8', match: ['emo', '暗紫', '忧郁', '深夜', '敏感', '孤独', 'sad'] },
  { key: 'rant', label: '吐槽', core: '#FFE5DE', color: '#EE6D5A', match: ['吐槽', '愤怒', '烦', '崩溃', '骂', '碎碎念', 'rant'] },
];

const FLOW_MAPS = [
  { id: 'vortex', name: '仙女座旋臂', mode: 'vortex', tilt: 0.54, rot: -0.58, armCount: 2, raHours: 0.71, decDeg: 41.27 },
  { id: 'binary', name: '双核缠绕', mode: 'binary', tilt: 0.48, rot: -0.25, armCount: 2, raHours: 5.58, decDeg: -5.39 },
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

/** 离屏预渲染星河骨架（盘面 + 旋臂微尘 + 暗尘带），避免每帧重算卡顿 */
function buildGalaxySkeleton(map) {
  const size = 1280;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(map.rot);
  ctx.scale(1, map.tilt);

  // 柔和星核与盘面
  const disk = ctx.createRadialGradient(0, 0, 8, 0, 0, 520);
  disk.addColorStop(0, 'rgba(255, 244, 214, 0.42)');
  disk.addColorStop(0.16, 'rgba(155, 192, 255, 0.20)');
  disk.addColorStop(0.46, 'rgba(88, 122, 196, 0.08)');
  disk.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = disk;
  ctx.beginPath();
  ctx.arc(0, 0, 520, 0, Math.PI * 2);
  ctx.fill();

  // 旋臂微尘骨架
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2400; i += 1) {
    const t = Math.pow(seededRand(i + 11), 0.72);
    const radius = t * 490;
    const arm = i % map.armCount;
    const angle = (arm * Math.PI * 2) / map.armCount + t * 4.3 + (seededRand(i + 77) - 0.5) * 0.62;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    const r = 0.55 + seededRand(i + 313) * 1.45;
    ctx.fillStyle = i % 6 === 0 ? 'rgba(232, 196, 148, 0.24)' : 'rgba(150, 192, 255, 0.20)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 暗尘带，拉开层次
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 180; i += 1) {
    const t = 0.14 + seededRand(i + 9001) * 0.7;
    const radius = t * 420;
    const angle = (i % map.armCount) * Math.PI + t * 4.3 + 0.32;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    ctx.fillStyle = 'rgba(4, 6, 12, 0.20)';
    ctx.beginPath();
    ctx.ellipse(x, y, 24 + t * 38, 6 + t * 11, angle, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return off;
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
    bgStars: [],
    skeleton: null,
    camera: { x: 0, y: 0, zoom: 1, targetZoom: 1, targetX: 0, targetY: 0 },
    pan: { active: false, lastX: 0, lastY: 0, moved: false },
    pointer: { x: 0, y: 0, active: false },
    moodFilter: 'all',
    showGrid: false,
    hoveredId: null,
    rotation: 0,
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

  // 文章星核沿旋臂分布，既能看见“文章组成星河”，又能稳定点击
  const coreStars = useMemo(() => {
    const total = Math.max(entries.length, 1);
    return entries.map((entry, idx) => {
      const mood = resolveMood(entry);
      const progress = (idx + 1) / Math.max(total, 14);
      const r = 46 + Math.pow(progress, 0.72) * 380;
      const arm = idx % currentMap.armCount;
      const baseAngle = (arm * Math.PI * 2) / currentMap.armCount + progress * 4.2;
      const angle = baseAngle + (seededRand(idx + 19) - 0.5) * 0.45;

      const lx = Math.cos(angle) * r;
      const ly = Math.sin(angle) * r;
      const cosR = Math.cos(currentMap.rot);
      const sinR = Math.sin(currentMap.rot);
      const x = lx * cosR - ly * sinR * currentMap.tilt;
      const y = lx * sinR + ly * cosR * currentMap.tilt;

      const len = (entry.body || entry.excerpt || '').length;
      const size = clamp(3.4 + Math.sqrt(len) * 0.14, 3.6, 6.8);

      return {
        ...entry,
        mood,
        x,
        y,
        size,
        phase: seededRand(idx + 41) * Math.PI * 2,
      };
    });
  }, [entries, currentMap]);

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

    stateRef.current.skeleton = buildGalaxySkeleton(currentMap);
    stateRef.current.bgStars = Array.from({ length: 680 }, (_, i) => ({
      x: (seededRand(i + 5000) - 0.5) * 2400,
      y: (seededRand(i + 9000) - 0.5) * 1800,
      r: 0.45 + seededRand(i + 13000) * 1.15,
      alpha: 0.16 + seededRand(i + 17000) * 0.52,
      phase: seededRand(i + 21000) * Math.PI * 2,
    }));

    const findNearestAtScreen = (sx, sy) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const { camera, moodFilter: filterKey } = stateRef.current;
      let best = null;
      let bestD = Math.max(28, 22 * Math.sqrt(camera.zoom));

      for (const s of coreStars) {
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
      const { bgStars, skeleton, camera, pointer, moodFilter: filterKey, showGrid: drawGrid } = stateRef.current;

      camera.x += (camera.targetX - camera.x) * 0.1;
      camera.y += (camera.targetY - camera.y) * 0.1;
      camera.zoom += (camera.targetZoom - camera.zoom) * 0.1;
      stateRef.current.rotation += 0.00035;

      ctx.fillStyle = '#020409';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x, -camera.y);

      // 背景恒星
      for (const s of bgStars) {
        const tw = 0.65 + Math.sin(t * 1.4 + s.phase) * 0.35;
        ctx.fillStyle = `rgba(220, 232, 255, ${(s.alpha * tw).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 离屏星河骨架（随文章数渐进点亮）
      if (skeleton) {
        const reveal = clamp(0.18 + coreStars.length / 24, 0.18, 1);
        ctx.save();
        ctx.rotate(stateRef.current.rotation);
        ctx.globalAlpha = reveal;
        ctx.drawImage(skeleton, -skeleton.width / 2, -skeleton.height / 2);
        ctx.restore();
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

      // 文章星核（控制光晕，避免糊成白团）
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const s of coreStars) {
        const dimmed = filterKey !== 'all' && filterKey !== s.mood.key;
        const isHovered = stateRef.current.hoveredId === s.id;
        const pulse = 1 + Math.sin(t * 2.1 + s.phase) * 0.12;
        const haloR = s.size * (isHovered ? 3.2 : 2.3) * pulse;

        ctx.globalAlpha = dimmed ? 0.16 : 0.78;
        const grad = ctx.createRadialGradient(s.x, s.y, 0.4, s.x, s.y, haloR);
        grad.addColorStop(0, s.mood.core);
        grad.addColorStop(0.45, s.mood.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, haloR, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = dimmed ? 0.25 : 0.96;
        ctx.fillStyle = s.mood.core;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 0.55, 0, Math.PI * 2);
        ctx.fill();

        if (isHovered) {
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = '#e8f1ff';
          ctx.lineWidth = 1.2 / camera.zoom;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size + 6.5, 0, Math.PI * 2);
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
  }, [coreStars, currentMap]);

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
