import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { List, Orbit, X, ArrowUpRight, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { entryKey } from '../lib/data';
import BodyBlocks from '../components/common/BodyBlocks';

const MOOD_PALETTE = [
  { key: 'excited', label: '亢奋', core: '#FFF6D6', color: '#F7C95C', dust: 'rgba(247, 201, 92, 0.28)', match: ['亢奋', '开心', '爽', '燃', '兴奋', '惊喜', 'excited', 'joy'] },
  { key: 'calm', label: '平静', core: '#E4F1FF', color: '#78B6FF', dust: 'rgba(120, 182, 255, 0.28)', match: ['平静', '治愈', '安静', '日常', '放松', 'calm', 'peace'] },
  { key: 'emo', label: 'emo', core: '#F3E8FF', color: '#B784FF', dust: 'rgba(183, 132, 255, 0.30)', match: ['emo', '暗紫', '忧郁', '深夜', '敏感', '孤独', 'sad'] },
  { key: 'rant', label: '吐槽', core: '#FFE7E0', color: '#FF7B66', dust: 'rgba(255, 123, 102, 0.28)', match: ['吐槽', '愤怒', '烦', '崩溃', '骂', '碎碎念', 'rant'] },
];

const GALAXY_MAPS = [
  { id: 'andromeda', name: '仙女座旋臂', tilt: 0.56, rot: -0.62, armCount: 2, spread: 1.0, coreColor: '#FFF1CE', armA: '#6FA8FF', armB: '#C49A6C' },
  { id: 'nebula', name: '创生星云带', tilt: 0.72, rot: 0.28, armCount: 3, spread: 1.25, coreColor: '#FFE8F5', armA: '#B784FF', armB: '#FF8A7A' },
  { id: 'binary', name: '双核深空', tilt: 0.48, rot: -0.35, armCount: 2, spread: 0.9, coreColor: '#E6F3FF', armA: '#F7C95C', armB: '#59C3FF' },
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

/** 离屏生成宏大星系底图（暗尘带 + 螺旋光晕 + 微尘），避免每帧重算卡顿 */
function buildGalaxyBackdrop(map) {
  const size = 1400;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(map.rot);
  ctx.scale(1, map.tilt);

  // 外围星系盘面光晕
  const outer = ctx.createRadialGradient(0, 0, 16, 0, 0, 560);
  outer.addColorStop(0, map.coreColor);
  outer.addColorStop(0.14, 'rgba(215, 228, 255, 0.36)');
  outer.addColorStop(0.42, 'rgba(92, 134, 214, 0.14)');
  outer.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(0, 0, 560, 0, Math.PI * 2);
  ctx.fill();

  // 螺旋星臂微尘（约 2600 颗）
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2600; i += 1) {
    const t = Math.pow(seededRand(i + 1), 0.72);
    const radius = t * 520;
    const arm = i % map.armCount;
    const armAngle = (arm * Math.PI * 2) / map.armCount + t * 4.4 * map.spread;
    const jitter = (seededRand(i + 999) - 0.5) * (0.65 + t * 0.85);
    const angle = armAngle + jitter;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    const r = 0.6 + seededRand(i + 333) * (2.4 * (1 - t * 0.45));
    const alpha = (0.08 + (1 - t) * 0.28) * (0.4 + seededRand(i + 777) * 0.6);
    ctx.fillStyle = i % 5 === 0 ? map.armB : map.armA;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 暗尘带（增强图二那种立体层次）
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 260; i += 1) {
    const t = 0.12 + seededRand(i + 5000) * 0.72;
    const radius = t * 440;
    const angle = (i % map.armCount) * Math.PI + t * 4.4 * map.spread + 0.35;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    ctx.fillStyle = `rgba(5, 7, 14, ${(0.12 + seededRand(i + 8000) * 0.18).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 28 + t * 46, 8 + t * 14, angle, 0, Math.PI * 2);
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
  const [mapId, setMapId] = useState('andromeda');
  const [moodFilter, setMoodFilter] = useState('all');
  const [hovered, setHovered] = useState(null);
  const [landedEntry, setLandedEntry] = useState(null);
  const [zoomUi, setZoomUi] = useState(1);

  const activeMap = useMemo(
    () => GALAXY_MAPS.find((m) => m.id === mapId) || GALAXY_MAPS[0],
    [mapId]
  );

  const stateRef = useRef({
    stars: [],
    backdrop: null,
    camera: { x: 0, y: 0, zoom: 1, targetZoom: 1 },
    pan: { active: false, lastX: 0, lastY: 0, moved: false },
    pointer: { x: 0, y: 0, active: false },
    moodFilter: 'all',
    hoveredId: null,
    rotation: 0,
  });

  useEffect(() => {
    stateRef.current.moodFilter = moodFilter;
  }, [moodFilter]);

  useEffect(() => {
    let active = true;
    async function loadEntries() {
      setLoading(true);
      const { data, error } = await supabase
        .from('page_entries')
        .select('id, slug, title, body, excerpt, tag, date_label, created_at')
        .order('created_at', { ascending: true })
        .limit(120);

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

  // 每篇文章按顺序落入星系旋臂：文章越少越像暗夜星芽，越多越拼出完整星河
  const articleStars = useMemo(() => {
    const total = Math.max(entries.length, 1);
    return entries.map((entry, idx) => {
      const mood = resolveMood(entry);
      const progress = (idx + 1) / Math.max(total, 12);
      const r = 45 + Math.pow(progress, 0.72) * 390;
      const arm = idx % activeMap.armCount;
      const baseAngle = (arm * Math.PI * 2) / activeMap.armCount + progress * 4.2 * activeMap.spread;
      const scatter = (seededRand(idx + 17) - 0.5) * 0.52;
      const angle = baseAngle + scatter;

      const len = (entry.body || entry.excerpt || '').length;
      const size = clamp(3.2 + Math.sqrt(len) * 0.24, 3.5, 9.5);
      const orbitSpeed = 0.00035 + (1 - progress) * 0.00045;

      return {
        ...entry,
        mood,
        r,
        angle,
        size,
        orbitSpeed,
        phase: seededRand(idx + 71) * Math.PI * 2,
      };
    });
  }, [entries, activeMap]);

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

    stateRef.current.backdrop = buildGalaxyBackdrop(activeMap);
    stateRef.current.stars = Array.from({ length: 900 }, (_, i) => ({
      x: (seededRand(i + 10000) - 0.5) * 2800,
      y: (seededRand(i + 20000) - 0.5) * 2200,
      r: 0.45 + seededRand(i + 30000) * 1.45,
      alpha: 0.18 + seededRand(i + 40000) * 0.65,
      twinkle: seededRand(i + 50000) * Math.PI * 2,
    }));

    const projectStar = (star, rot) => {
      const a = star.angle + rot;
      const lx = Math.cos(a) * star.r;
      const ly = Math.sin(a) * star.r;
      const cosR = Math.cos(activeMap.rot);
      const sinR = Math.sin(activeMap.rot);
      const rx = lx * cosR - ly * sinR * activeMap.tilt;
      const ry = lx * sinR + ly * cosR * activeMap.tilt;
      return { x: rx, y: ry };
    };

    const onWheel = (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.9 : 1.11;
      const next = clamp(stateRef.current.camera.targetZoom * factor, 0.45, 3.2);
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
        stateRef.current.camera.x -= dx / stateRef.current.camera.zoom;
        stateRef.current.camera.y -= dy / stateRef.current.camera.zoom;
        stateRef.current.pan.lastX = e.clientX;
        stateRef.current.pan.lastY = e.clientY;
      }
    };

    const onPointerUp = (e) => {
      const wasClick = stateRef.current.pan.active && !stateRef.current.pan.moved;
      stateRef.current.pan.active = false;
      if (wasClick && stateRef.current.hoveredId) {
        const found = articleStars.find((s) => s.id === stateRef.current.hoveredId);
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
      const w = window.innerWidth;
      const h = window.innerHeight;
      const { stars, backdrop, camera, pointer, moodFilter: filterKey } = stateRef.current;

      camera.zoom += (camera.targetZoom - camera.zoom) * 0.1;
      stateRef.current.rotation += 0.00045;

      // 1. 深空底色
      ctx.fillStyle = '#03050a';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x, -camera.y);

      // 2. 背景恒星海
      for (const s of stars) {
        const tw = 0.65 + Math.sin(tick * 0.025 + s.twinkle) * 0.35;
        ctx.fillStyle = `rgba(224, 234, 255, ${(s.alpha * tw).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. 离屏预渲染星河底图（随文章数量逐步点亮可见度）
      if (backdrop) {
        const completeness = clamp(0.18 + articleStars.length / 22, 0.18, 1);
        ctx.save();
        ctx.globalAlpha = completeness;
        ctx.drawImage(backdrop, -backdrop.width / 2, -backdrop.height / 2);
        ctx.restore();
      }

      // 4. 日记光点星体 + 悬停检测
      let hitStar = null;
      let bestDist = 26;

      for (const star of articleStars) {
        const pos = projectStar(star, stateRef.current.rotation + tick * star.orbitSpeed);
        const screenX = (pos.x - camera.x) * camera.zoom + w / 2;
        const screenY = (pos.y - camera.y) * camera.zoom + h / 2;
        const dimmed = filterKey !== 'all' && filterKey !== star.mood.key;

        if (pointer.active && !dimmed) {
          const d = Math.hypot(pointer.x - screenX, pointer.y - screenY);
          if (d < bestDist) {
            bestDist = d;
            hitStar = { ...star, sx: screenX, sy: screenY };
          }
        }

        const pulse = 1 + Math.sin(tick * 0.04 + star.phase) * 0.18;
        const glowR = star.size * 4.4 * pulse;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = dimmed ? 0.18 : 0.95;

        const grad = ctx.createRadialGradient(pos.x, pos.y, 0.4, pos.x, pos.y, glowR);
        grad.addColorStop(0, star.mood.core);
        grad.addColorStop(0.28, star.mood.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, glowR, 0, Math.PI * 2);
        ctx.fill();

        if (stateRef.current.hoveredId === star.id) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2 / camera.zoom;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, star.size + 6, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      const nextId = hitStar ? hitStar.id : null;
      if (nextId !== stateRef.current.hoveredId) {
        stateRef.current.hoveredId = nextId;
        setHovered(hitStar);
      } else if (hitStar) {
        setHovered(hitStar);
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
  }, [articleStars, activeMap]);

  const switchToList = () => {
    try {
      sessionStorage.setItem('memory_galaxy_dismissed', '1');
    } catch {}
    if (onExitToHome) onExitToHome();
    else navigate('/');
  };

  const stepZoom = (delta) => {
    const next = clamp(stateRef.current.camera.targetZoom + delta, 0.45, 3.2);
    stateRef.current.camera.targetZoom = next;
    setZoomUi(Number(next.toFixed(2)));
  };

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', background: '#03050a', color: '#eef4ff' }}>
      <canvas ref={canvasRef} style={{ display: 'block', touchAction: 'none', cursor: hovered ? 'pointer' : 'grab' }} />

      {/* 顶部：双版本切换 + 星云地图选择 */}
      <div style={{ position: 'fixed', top: 16, left: 16, right: 16, display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', pointerEvents: 'none' }}>
        <div style={{ pointerEvents: 'auto', display: 'inline-flex', background: 'rgba(8,12,24,0.72)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 999, padding: 4 }}>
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
          {GALAXY_MAPS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMapId(m.id)}
              style={{
                padding: '7px 12px',
                borderRadius: 999,
                fontSize: 12,
                cursor: 'pointer',
                border: '1px solid rgba(255,255,255,0.15)',
                background: mapId === m.id ? 'rgba(247,201,92,0.22)' : 'rgba(8,12,24,0.72)',
                color: mapId === m.id ? '#FFE59E' : '#DCE7FF',
              }}
            >
              {m.name}
            </button>
          ))}
          <button type="button" onClick={() => stepZoom(0.25)} style={{ padding: 7, borderRadius: 999, border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(8,12,24,0.72)', color: '#fff', cursor: 'pointer' }}><ZoomIn size={14} /></button>
          <button type="button" onClick={() => stepZoom(-0.25)} style={{ padding: 7, borderRadius: 999, border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(8,12,24,0.72)', color: '#fff', cursor: 'pointer' }}><ZoomOut size={14} /></button>
          <button
            type="button"
            onClick={() => {
              stateRef.current.camera = { x: 0, y: 0, zoom: 1, targetZoom: 1 };
              setZoomUi(1);
            }}
            style={{ padding: '7px 10px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(8,12,24,0.72)', color: '#fff', cursor: 'pointer', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            <RotateCcw size={13} /> {zoomUi}x
          </button>
        </div>
      </div>

      {/* 底部：情绪星光筛选 + 文章星体计数 */}
      <div style={{ position: 'fixed', bottom: 16, left: 16, right: 16, display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', pointerEvents: 'none' }}>
        <div style={{ pointerEvents: 'auto', display: 'inline-flex', gap: 6, flexWrap: 'wrap', background: 'rgba(8,12,24,0.72)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.13)', borderRadius: 999, padding: '6px 12px', fontSize: 12 }}>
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
              <i style={{ width: 7, height: 7, borderRadius: '50%', background: m.color, boxShadow: `0 0 8px ${m.color}` }} />
              {m.label}
            </button>
          ))}
        </div>
        <div style={{ background: 'rgba(8,12,24,0.6)', borderRadius: 999, padding: '6px 12px', fontSize: 11, color: 'rgba(218,230,255,0.72)' }}>
          拖拽漫游 · 滚轮缩放 · 点击星体阅读
        </div>
      </div>

      {/* 悬停星体提示 */}
      {hovered && !landedEntry && (
        <div
          style={{
            position: 'fixed',
            left: Math.min(hovered.sx + 14, window.innerWidth - 240),
            top: Math.min(hovered.sy + 14, window.innerHeight - 86),
            background: 'rgba(7, 11, 22, 0.88)',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255,255,255,0.18)',
            borderRadius: 12,
            padding: '8px 12px',
            pointerEvents: 'none',
            maxWidth: 230,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 600 }}>{hovered.title || '未命名日记'}</div>
          <div style={{ fontSize: 11, color: 'rgba(218,229,255,0.72)', marginTop: 2 }}>
            {hovered.date_label || ''} · {hovered.mood?.label} · 点击阅读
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
