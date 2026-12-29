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
  { key: 'excited', label: '亢奋', core: '#FFF6D6', color: '#F7C95C', match: ['亢奋', '开心', '爽', '燃', '兴奋', '惊喜', 'excited', 'joy'] },
  { key: 'calm', label: '平静', core: '#E4F1FF', color: '#78B6FF', match: ['平静', '治愈', '安静', '日常', '放松', 'calm', 'peace'] },
  { key: 'emo', label: 'emo', core: '#F3E8FF', color: '#B784FF', match: ['emo', '暗紫', '忧郁', '深夜', '敏感', '孤独', 'sad'] },
  { key: 'rant', label: '吐槽', core: '#FFE7E0', color: '#FF7B66', match: ['吐槽', '愤怒', '烦', '崩溃', '骂', '碎碎念', 'rant'] },
];

/**
 * 多星图骨架配置：
 * - imageUrl: 后续放入 public/galaxy/ 的真实天文图路径（如 '/galaxy/m31.webp'）
 * - raHours / decDeg: 星图中心坐标标注（仅作坐标系统骨架展示）
 * - unlockAt: 至少多少篇文章后完全点亮该星图
 */
const SKY_ATLAS = [
  {
    id: 'm31-slot',
    code: 'M31',
    name: '仙女座天区（占位）',
    raHours: 0.71,
    decDeg: 41.27,
    unlockAt: 1,
    imageUrl: '',
    tint: 'rgba(110, 158, 255, 0.14)',
  },
  {
    id: 'm42-slot',
    code: 'M42',
    name: '猎户座发射区（占位）',
    raHours: 5.58,
    decDeg: -5.39,
    unlockAt: 6,
    imageUrl: '',
    tint: 'rgba(220, 120, 165, 0.14)',
  },
  {
    id: 'ngc3372-slot',
    code: 'NGC 3372',
    name: '船底座深空区（占位）',
    raHours: 10.75,
    decDeg: -59.86,
    unlockAt: 14,
    imageUrl: '',
    tint: 'rgba(247, 201, 92, 0.12)',
  },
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

export default function MemoryGalaxyPage({ onExitToHome, activeMode = 'galaxy' }) {
  const navigate = useNavigate();
  const canvasRef = useRef(null);

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [atlasIndex, setAtlasIndex] = useState(0);
  const [showGrid, setShowGrid] = useState(true);
  const [moodFilter, setMoodFilter] = useState('all');
  const [hovered, setHovered] = useState(null);
  const [landedEntry, setLandedEntry] = useState(null);
  const [zoomUi, setZoomUi] = useState(1);
  const [bgImage, setBgImage] = useState(null);

  const currentMap = SKY_ATLAS[atlasIndex] || SKY_ATLAS[0];

  const stateRef = useRef({
    bgStars: [],
    camera: { x: 0, y: 0, zoom: 1, targetZoom: 1, targetX: 0, targetY: 0 },
    pan: { active: false, lastX: 0, lastY: 0, moved: false },
    pointer: { x: 0, y: 0, active: false },
    moodFilter: 'all',
    showGrid: true,
    hoveredId: null,
    bgImage: null,
  });

  useEffect(() => {
    stateRef.current.moodFilter = moodFilter;
  }, [moodFilter]);

  useEffect(() => {
    stateRef.current.showGrid = showGrid;
  }, [showGrid]);

  useEffect(() => {
    stateRef.current.bgImage = bgImage;
  }, [bgImage]);

  // 可选加载本地/同源真实星图底图（未配置 imageUrl 时自动退回深空底噪）
  useEffect(() => {
    if (!currentMap.imageUrl) {
      setBgImage(null);
      return;
    }
    let active = true;
    const img = new Image();
    img.onload = () => {
      if (active) setBgImage(img);
    };
    img.onerror = () => {
      if (active) setBgImage(null);
    };
    img.src = currentMap.imageUrl;
    return () => {
      active = false;
    };
  }, [currentMap.imageUrl]);

  useEffect(() => {
    let active = true;
    async function loadEntries() {
      setLoading(true);
      const { data, error } = await supabase
        .from('page_entries')
        .select('id, slug, title, body, excerpt, tag, date_label, created_at')
        .order('created_at', { ascending: true })
        .limit(150);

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

  // 将文章映射到当前星图的坐标体系
  const stars = useMemo(() => {
    return entries.map((entry, idx) => {
      const mood = resolveMood(entry);
      const angle = idx * 2.39996 + atlasIndex * 0.9;
      const radius = 55 + Math.sqrt(idx + 1) * 78;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius * 0.72;

      const raOffset = x / 180;
      const decOffset = -y / 28;
      const ra = (((currentMap.raHours + raOffset) % 24) + 24) % 24;
      const dec = clamp(currentMap.decDeg + decOffset, -90, 90);

      const len = (entry.body || entry.excerpt || '').length;
      const size = clamp(4 + Math.sqrt(len) * 0.25, 4.5, 11);

      return {
        ...entry,
        mood,
        x,
        y,
        size,
        coordText: formatCoords(ra, dec),
        phase: seededRand(idx + 101) * Math.PI * 2,
      };
    });
  }, [entries, atlasIndex, currentMap.raHours, currentMap.decDeg]);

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
      x: (seededRand(i + 3000) - 0.5) * 2600,
      y: (seededRand(i + 6000) - 0.5) * 2000,
      r: 0.4 + seededRand(i + 9000) * 1.35,
      alpha: 0.14 + seededRand(i + 12000) * 0.55,
      twinkle: seededRand(i + 15000) * Math.PI * 2,
    }));

    const onWheel = (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.88 : 1.14;
      const next = clamp(stateRef.current.camera.targetZoom * factor, 0.4, 3.5);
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
        const target = stars.find((s) => s.id === stateRef.current.hoveredId);
        if (target) setLandedEntry(target);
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
      const w = window.innerWidth;
      const h = window.innerHeight;
      const { bgStars, camera, pointer, moodFilter: filterKey, showGrid: drawGrid, bgImage: img } = stateRef.current;

      camera.x += (camera.targetX - camera.x) * 0.12;
      camera.y += (camera.targetY - camera.y) * 0.12;
      camera.zoom += (camera.targetZoom - camera.zoom) * 0.12;

      ctx.fillStyle = '#020409';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x, -camera.y);

      // 真实底图（若已配置）+ 随文章数渐进解锁的暗幕遮罩
      const unlockRatio = clamp(entries.length / Math.max(currentMap.unlockAt, 1), 0.15, 1);

      if (img) {
        ctx.save();
        ctx.globalAlpha = 0.25 + unlockRatio * 0.75;
        ctx.drawImage(img, -900, -650, 1800, 1300);
        ctx.restore();
      } else {
        // 无底图时的深空占位光晕
        const glow = ctx.createRadialGradient(0, 0, 20, 0, 0, 620);
        glow.addColorStop(0, currentMap.tint);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 620, 0, Math.PI * 2);
        ctx.fill();
      }

      // 背景恒星海
      for (const s of bgStars) {
        const tw = 0.7 + Math.sin(tick * 0.02 + s.twinkle) * 0.3;
        ctx.fillStyle = `rgba(222, 234, 255, ${(s.alpha * tw * (0.35 + unlockRatio * 0.65)).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 坐标网格骨架（RA/Dec 风格）
      if (drawGrid) {
        ctx.save();
        ctx.strokeStyle = 'rgba(155, 190, 255, 0.12)';
        ctx.lineWidth = 1 / camera.zoom;
        for (let gx = -900; gx <= 900; gx += 180) {
          ctx.beginPath();
          ctx.moveTo(gx, -720);
          ctx.lineTo(gx, 720);
          ctx.stroke();
        }
        for (let gy = -720; gy <= 720; gy += 180) {
          ctx.beginPath();
          ctx.moveTo(-900, gy);
          ctx.lineTo(900, gy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 文章星体与悬停检测
      let hit = null;
      let bestD = 26;

      for (const s of stars) {
        const sx = (s.x - camera.x) * camera.zoom + w / 2;
        const sy = (s.y - camera.y) * camera.zoom + h / 2;
        const dimmed = filterKey !== 'all' && filterKey !== s.mood.key;

        if (pointer.active && !dimmed) {
          const d = Math.hypot(pointer.x - sx, pointer.y - sy);
          if (d < bestD) {
            bestD = d;
            hit = { ...s, sx, sy };
          }
        }

        const pulse = 1 + Math.sin(tick * 0.04 + s.phase) * 0.16;
        const glowR = s.size * 3.8 * pulse;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = dimmed ? 0.16 : 0.96;

        const grad = ctx.createRadialGradient(s.x, s.y, 0.5, s.x, s.y, glowR);
        grad.addColorStop(0, s.mood.core);
        grad.addColorStop(0.32, s.mood.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, glowR, 0, Math.PI * 2);
        ctx.fill();

        if (stateRef.current.hoveredId === s.id) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4 / camera.zoom;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size + 6, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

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
  }, [stars, currentMap, entries.length]);

  const switchAtlas = (dir) => {
    setAtlasIndex((prev) => (prev + dir + SKY_ATLAS.length) % SKY_ATLAS.length);
  };

  const focusStar = (star) => {
    stateRef.current.camera.targetX = star.x;
    stateRef.current.camera.targetY = star.y;
    stateRef.current.camera.targetZoom = 1.85;
    setZoomUi(1.85);
  };

  const stepZoom = (delta) => {
    const next = clamp(stateRef.current.camera.targetZoom + delta, 0.4, 3.5);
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

      {/* 顶部：双版本切换 + 多星图左右拉取 + 缩放 */}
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
            <button type="button" onClick={() => switchAtlas(-1)} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', display: 'inline-flex' }}><ChevronLeft size={15} /></button>
            <span style={{ padding: '0 6px', fontWeight: 600 }}>{currentMap.code} · {currentMap.name}</span>
            <button type="button" onClick={() => switchAtlas(1)} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', display: 'inline-flex' }}><ChevronRight size={15} /></button>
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

      {/* 底部：星图坐标状态 + 情绪筛选 */}
      <div style={{ position: 'fixed', bottom: 16, left: 16, right: 16, display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', pointerEvents: 'none' }}>
        <div style={{ pointerEvents: 'auto', display: 'inline-flex', gap: 6, flexWrap: 'wrap', background: 'rgba(8,12,24,0.75)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.13)', borderRadius: 999, padding: '6px 12px', fontSize: 12 }}>
          <button type="button" onClick={() => setMoodFilter('all')} style={{ background: moodFilter === 'all' ? 'rgba(255,255,255,0.16)' : 'transparent', color: '#fff', border: 'none', borderRadius: 999, padding: '3px 9px', cursor: 'pointer' }}>
            星体 ({loading ? '…' : entries.length})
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
          {formatCoords(currentMap.raHours, currentMap.decDeg)} · 解锁阈值 {entries.length}/{currentMap.unlockAt}
        </div>
      </div>

      {/* 悬停坐标与文章提示 */}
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

      {/* 阅读弹窗 */}
      {landedEntry && (
        <div
          onClick={() => setLandedEntry(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(3,5,12,0.72)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 40 }}
        >
          <article onClick={(e) => e.stopPropagation()} style={{ width: 'min(620px, 100%)', maxHeight: '80vh', overflowY: 'auto', background: '#FAF7F2', color: '#2F261F', borderRadius: 18, padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div style={{ fontSize: 12, color: '#8A7E72' }}>{landedEntry.coordText || ''} · {landedEntry.mood?.label || '平静'}</div>
                <h2 style={{ margin: '6px 0 0', fontSize: 22 }}>{landedEntry.title || '未命名日记'}</h2>
              </div>
              <button type="button" onClick={() =>
