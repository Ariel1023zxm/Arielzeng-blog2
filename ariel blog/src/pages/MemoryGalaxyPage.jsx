import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Compass,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { entryKey, fetchPublicEntries } from '../lib/data';

const MOODS = [
  {
    key: 'all',
    label: '全部记忆',
    color: '#B9E9FF',
    glow: 'rgba(130,205,255,.30)',
    keywords: [],
  },
  {
    key: 'bright',
    label: '明亮',
    color: '#8FE4FF',
    glow: 'rgba(103,213,255,.32)',
    keywords: ['开心', '快乐', '兴奋', '惊喜', '热爱', '期待', '幸福', '高兴', '成功', 'bright', 'joy'],
  },
  {
    key: 'quiet',
    label: '平静',
    color: '#8EC9E8',
    glow: 'rgba(104,176,222,.28)',
    keywords: ['平静', '日常', '生活', '散步', '治愈', '安静', '温柔', '松弛', 'quiet', 'calm'],
  },
  {
    key: 'blue',
    label: '低潮',
    color: '#899CEB',
    glow: 'rgba(112,133,232,.30)',
    keywords: ['难过', '失落', '孤独', 'emo', '忧郁', '深夜', '遗憾', '疲惫', '焦虑', 'sad'],
  },
  {
    key: 'ember',
    label: '有棱角',
    color: '#B69BFF',
    glow: 'rgba(157,126,255,.28)',
    keywords: ['吐槽', '生气', '愤怒', '烦', '崩溃', '不满', '争论', '反思', 'rant'],
  },
];

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function hashString(value) {
  const text = String(value || 'memory');
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function randomFrom(seed) {
  let value = seed >>> 0;
  value = Math.imul(value ^ (value >>> 16), 2246822507);
  value = Math.imul(value ^ (value >>> 13), 3266489909);
  value ^= value >>> 16;
  return (value >>> 0) / 4294967295;
}

function gaussianFrom(seedA, seedB) {
  // Box–Muller：用文章自己的稳定种子生成自然的二维分布，不依赖固定轨道。
  const u = Math.max(randomFrom(seedA), 0.000001);
  const v = randomFrom(seedB);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(Math.PI * 2 * v);
}

function resolveMood(entry) {
  const source = `${entry.tag || ''} ${entry.title || ''} ${entry.excerpt || ''}`.toLowerCase();
  for (const mood of MOODS.slice(1)) {
    if (mood.keywords.some((word) => source.includes(word.toLowerCase()))) return mood;
  }
  return MOODS[2];
}

function formatDate(entry) {
  if (entry.date_label) return entry.date_label;
  if (entry.created_at) {
    const date = new Date(entry.created_at);
    if (!Number.isNaN(date.getTime())) {
      return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
    }
  }
  return '一段未标注日期的记忆';
}

function makeStar(entry, index) {
  // 每颗记忆星的位置只由文章自身的稳定标识决定；新增文章不会让旧星星移动。
  // 使用不规则的二维高斯散布，让星群自然聚集、疏密渐变，而不是沿预设旋臂或轨道排列。
  const stableKey = entry.id || entry.slug || entry.key || entry.title || index;
  const seed = hashString(stableKey);
  const mood = resolveMood(entry);
  const gx = gaussianFrom(seed + 13, seed + 29);
  const gy = gaussianFrom(seed + 41, seed + 67);
  const phase = randomFrom(seed + 83) * Math.PI * 2;
  const scale = 0.82 + randomFrom(seed + 97) * 0.34;
  const x0 = gx * 205 * scale;
  const y0 = gy * 142 * scale;
  // 极轻微的非线性扰动打破机械椭圆感，但不形成可见的固定轨道。
  const x = x0 + Math.sin(gy * 0.72 + phase) * 22 + Math.sin(gx * 0.31) * 9;
  const y = y0 + Math.sin(gx * 0.58 + phase) * 15;
  const length = (entry.body || entry.excerpt || '').length;
  return {
    ...entry,
    mood,
    x,
    y,
    size: clamp(1.45 + Math.sqrt(length) * 0.075, 1.7, 3.7),
    phase,
    twinkle: 0.58 + randomFrom(seed + 109) * 0.42,
    flare: randomFrom(seed + 127) > 0.91,
    index,
  };
}

const styles = `
.galaxy-page{--g-ink:#eaf4ff;--g-muted:#8194ad;--g-line:rgba(151,190,226,.18);position:relative;width:100%;height:100svh;min-height:620px;overflow:hidden;background:#030711;color:var(--g-ink);font-family:var(--sans,Arial,sans-serif);isolation:isolate}
.galaxy-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}.galaxy-canvas:active{cursor:grabbing}
.galaxy-vignette{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 48%,transparent 42%,rgba(0,3,10,.18) 76%,rgba(0,2,8,.55) 100%);z-index:1}
.galaxy-top{position:absolute;z-index:3;top:0;left:0;right:0;display:flex;align-items:flex-start;justify-content:space-between;gap:20px;padding:clamp(22px,4vw,48px) clamp(20px,5vw,66px);pointer-events:none}
.galaxy-brand,.galaxy-actions{pointer-events:auto}.galaxy-kicker{font:10px/1.4 var(--mono,monospace);letter-spacing:.22em;color:#668eb7;text-transform:uppercase}.galaxy-title{font-family:var(--serif,Georgia,serif);font-weight:400;font-size:clamp(28px,4vw,44px);letter-spacing:.045em;line-height:1.2;margin:10px 0 8px;color:#edf6ff}.galaxy-subtitle{font-size:13px;color:#93a9c1;letter-spacing:.04em;margin:0;max-width:350px}.galaxy-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:flex-end}
.galaxy-quiet-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:42px;padding:0 15px;border:1px solid rgba(151,190,226,.23);color:#d6e8f8;background:rgba(5,13,27,.58);font-size:12px;letter-spacing:.04em;text-decoration:none;backdrop-filter:blur(10px);transition:border-color .2s,background .2s}.galaxy-quiet-btn:hover{border-color:rgba(126,190,238,.65);background:rgba(9,24,43,.82)}
.galaxy-toolbar{position:absolute;z-index:3;left:clamp(20px,5vw,66px);bottom:clamp(22px,4.5vh,46px);display:flex;flex-direction:column;gap:14px;max-width:min(640px,calc(100vw - 40px))}.galaxy-filter-label{font:10px/1.4 var(--mono,monospace);letter-spacing:.2em;color:#7189a5;text-transform:uppercase;margin-bottom:8px}.galaxy-filters{display:flex;flex-wrap:wrap;gap:7px}.galaxy-chip{min-height:35px;padding:0 12px;border:1px solid rgba(132,166,202,.2);border-radius:2px;background:rgba(4,12,25,.72);color:#9eb2c9;font-size:12px;cursor:pointer;transition:all .18s}.galaxy-chip:hover,.galaxy-chip[aria-pressed=true]{border-color:var(--chip-color,#9bdcff);color:#edf7ff;background:rgba(12,29,49,.88)}.galaxy-chip-dot{display:inline-block;width:6px;height:6px;border-radius:50%;margin-right:7px;background:var(--chip-color,#9bdcff);vertical-align:1px;box-shadow:0 0 9px var(--chip-glow)}
.galaxy-count{font:10px/1.5 var(--mono,monospace);letter-spacing:.13em;color:#71859e}.galaxy-count strong{font-weight:500;color:#d9eaff}.galaxy-hint{font-size:11px;color:#657a94;letter-spacing:.035em;margin-top:0}
.galaxy-zoom{position:absolute;z-index:3;right:clamp(20px,5vw,66px);bottom:clamp(22px,4.5vh,46px);display:flex;align-items:center;gap:5px}.galaxy-zoom button{width:38px;height:38px;border:1px solid rgba(132,166,202,.2);border-radius:2px;background:rgba(4,12,25,.72);color:#c5d9ed;display:grid;place-items:center;cursor:pointer;transition:all .18s}.galaxy-zoom button:hover{border-color:#75b9eb;color:#fff;background:rgba(10,27,47,.9)}.galaxy-zoom span{font:10px var(--mono,monospace);color:#8da4bd;min-width:42px;text-align:center}
.galaxy-hover{position:absolute;z-index:4;pointer-events:none;max-width:230px;padding:11px 14px;border:1px solid rgba(139,184,224,.25);background:rgba(3,10,22,.92);backdrop-filter:blur(12px);box-shadow:0 12px 42px rgba(0,0,0,.35)}.galaxy-hover small{display:block;font:9px var(--mono,monospace);letter-spacing:.12em;color:#83b9e4;margin-bottom:5px}.galaxy-hover strong{display:block;font-family:var(--serif,Georgia,serif);font-weight:400;font-size:15px;line-height:1.45;color:#edf6ff}
.galaxy-panel-backdrop{position:absolute;z-index:5;inset:0;background:rgba(0,4,12,.58);backdrop-filter:blur(5px);display:flex;justify-content:flex-end}.galaxy-panel{width:min(470px,100%);height:100%;overflow:auto;background:#071222;border-left:1px solid rgba(139,184,224,.2);padding:clamp(24px,4vw,42px);box-shadow:-24px 0 80px rgba(0,0,0,.38);animation:galaxy-panel-in .24s ease-out}.galaxy-panel-close{display:flex;justify-content:space-between;align-items:center;color:#7f98b4;font:10px var(--mono,monospace);letter-spacing:.14em}.galaxy-panel-close button{width:38px;height:38px;display:grid;place-items:center;border:1px solid var(--g-line);color:#dcecff;background:transparent}.galaxy-panel-mood{display:flex;align-items:center;gap:8px;margin-top:54px;color:#91c9ee;font:10px var(--mono,monospace);letter-spacing:.15em}.galaxy-panel-mood i{width:7px;height:7px;border-radius:50%;background:var(--mood);box-shadow:0 0 12px var(--mood)}.galaxy-panel h2{font-family:var(--serif,Georgia,serif);font-size:clamp(27px,4vw,35px);font-weight:400;line-height:1.35;margin:16px 0;color:#eff7ff}.galaxy-panel-date{font:11px var(--mono,monospace);letter-spacing:.08em;color:#7890aa}.galaxy-panel-excerpt{font-family:var(--serif,Georgia,serif);font-size:18px;line-height:1.9;color:#b8cce0;margin:30px 0 26px;white-space:pre-wrap}.galaxy-panel-rule{height:1px;background:var(--g-line);margin:28px 0}.galaxy-panel-read{display:inline-flex;align-items:center;gap:10px;min-height:46px;padding:0 17px;background:#9bdcff;color:#061322;text-decoration:none;font-size:13px;transition:background .2s}.galaxy-panel-read:hover{background:#c4edff}.galaxy-panel-note{font-size:11px;line-height:1.8;color:#71869e;margin-top:18px}
.galaxy-loading,.galaxy-error{position:absolute;inset:0;z-index:6;display:grid;place-items:center;background:#030711;color:#c9def1;text-align:center;padding:24px}.galaxy-loading p,.galaxy-error p{font-family:var(--serif,Georgia,serif);font-size:19px;font-weight:400}.galaxy-error button{margin-top:12px;color:#8fcdf4;text-decoration:underline;text-underline-offset:4px}
@keyframes galaxy-panel-in{from{transform:translateX(18px);opacity:.6}to{transform:translateX(0);opacity:1}}
@media(max-width:640px){.galaxy-page{min-height:560px}.galaxy-top{padding:22px 18px}.galaxy-title{font-size:30px}.galaxy-subtitle{font-size:12px;max-width:230px}.galaxy-actions{gap:6px}.galaxy-quiet-btn{min-height:38px;padding:0 10px;font-size:11px}.galaxy-actions .galaxy-home-label{display:none}.galaxy-toolbar{bottom:22px;left:18px;right:18px;max-width:none;gap:10px}.galaxy-filter-label{margin-bottom:6px}.galaxy-filters{gap:6px;flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px;scrollbar-width:none}.galaxy-filters::-webkit-scrollbar{display:none}.galaxy-chip{flex:0 0 auto;min-height:33px;padding:0 10px;font-size:11px}.galaxy-zoom{right:18px;top:112px;bottom:auto}.galaxy-zoom button{width:34px;height:34px}.galaxy-hint{max-width:270px;line-height:1.6}.galaxy-panel{width:100%;border-left:0}.galaxy-panel-mood{margin-top:38px}}
@media(prefers-reduced-motion:reduce){.galaxy-panel{animation:none}.galaxy-quiet-btn,.galaxy-chip,.galaxy-zoom button{transition:none}}
`;

export default function MemoryGalaxyPage({ onExitToHome }) {
  const navigate = useNavigate();
  const initialZoom = typeof window !== 'undefined' && window.innerWidth < 640 ? 0.7 : 1;
  const canvasRef = useRef(null);
  const frameRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0, active: false });
  const cameraRef = useRef({ x: 0, y: 0, zoom: initialZoom, targetZoom: initialZoom, targetX: 0, targetY: 0 });
  const dragRef = useRef({ active: false, moved: false, x: 0, y: 0 });
  const hoverIdRef = useRef(null);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [moodFilter, setMoodFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [zoom, setZoom] = useState(initialZoom);

  useEffect(() => {
    let alive = true;
    fetchPublicEntries()
      .then((data) => {
        if (alive) setEntries(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        if (alive) setLoadError(error?.message || '暂时无法读取公开记忆。');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, []);

  const stars = useMemo(
    () => entries.map((entry, index) => makeStar(entry, index)),
    [entries]
  );
  const visibleStars = useMemo(
    () => moodFilter === 'all' ? stars : stars.filter((star) => star.mood.key === moodFilter),
    [stars, moodFilter]
  );
  const moodCounts = useMemo(() => {
    const counts = { all: stars.length };
    MOODS.slice(1).forEach((mood) => { counts[mood.key] = stars.filter((star) => star.mood.key === mood.key).length; });
    return counts;
  }, [stars]);

  const closePanel = useCallback(() => setSelected(null), []);

  useEffect(() => {
    if (!selected) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closePanel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected, closePanel]);

  const exitToBlog = useCallback(() => {
    if (onExitToHome) onExitToHome();
    else navigate('/');
  }, [navigate, onExitToHome]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let lastFrame = 0;
    let time = 0;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const findStar = (screenX, screenY) => {
      const camera = cameraRef.current;
      const cx = (screenX - width / 2) / camera.zoom + camera.x;
      const cy = (screenY - height / 2) / camera.zoom + camera.y;
      let nearest = null;
      let nearestDistance = 20 / camera.zoom;
      for (const star of visibleStars) {
        const distance = Math.hypot(star.x - cx, star.y - cy);
        if (distance < nearestDistance) {
          nearest = star;
          nearestDistance = distance;
        }
      }
      return nearest;
    };

    const onWheel = (event) => {
      event.preventDefault();
      const next = clamp(cameraRef.current.targetZoom * (event.deltaY > 0 ? .9 : 1.11), .55, 2.8);
      cameraRef.current.targetZoom = next;
      setZoom(Number(next.toFixed(2)));
    };
    const onPointerDown = (event) => {
      dragRef.current = { active: true, moved: false, x: event.clientX, y: event.clientY };
      pointerRef.current = { x: event.clientX, y: event.clientY, active: true };
      canvas.setPointerCapture?.(event.pointerId);
    };
    const onPointerMove = (event) => {
      pointerRef.current = { x: event.clientX, y: event.clientY, active: true };
      if (!dragRef.current.active) return;
      const dx = event.clientX - dragRef.current.x;
      const dy = event.clientY - dragRef.current.y;
      if (Math.hypot(dx, dy) > 5) dragRef.current.moved = true;
      if (dragRef.current.moved) {
        const camera = cameraRef.current;
        camera.targetX -= dx / camera.zoom;
        camera.targetY -= dy / camera.zoom;
        camera.x = camera.targetX;
        camera.y = camera.targetY;
      }
      dragRef.current.x = event.clientX;
      dragRef.current.y = event.clientY;
    };
    const onPointerUp = (event) => {
      const wasClick = dragRef.current.active && !dragRef.current.moved;
      dragRef.current.active = false;
      if (wasClick) {
        const hit = findStar(event.clientX, event.clientY);
        if (hit) setSelected(hit);
      }
    };
    const onPointerLeave = () => {
      pointerRef.current.active = false;
      hoverIdRef.current = null;
      setHovered(null);
      dragRef.current.active = false;
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerLeave);
    canvas.addEventListener('pointerleave', onPointerLeave);

    const draw = (timestamp) => {
      frameRef.current = requestAnimationFrame(draw);
      if (document.hidden) return;
      if (!reducedMotion && timestamp - lastFrame < 30) return;
      lastFrame = timestamp;
      time += reducedMotion ? 0 : .016;
      const camera = cameraRef.current;
      camera.x += (camera.targetX - camera.x) * .085;
      camera.y += (camera.targetY - camera.y) * .085;
      camera.zoom += (camera.targetZoom - camera.zoom) * .1;

      ctx.clearRect(0, 0, width, height);
      // 纯净的深空蓝黑底色；不铺固定银河图、不预画背景星点。
      // 画面中每一颗可见星体都来自一篇真实的公开文章。
      ctx.fillStyle = '#030711';
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x, -camera.y);

      for (const star of visibleStars) {
        const pulse = reducedMotion ? 1 : 1 + Math.sin(time * 1.35 + star.phase) * .11;
        const radius = star.size * pulse;
        // 星晕紧贴真实文章星点；文章越多，重叠的微光越自然地形成星群。
        const glow = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, radius * (star.flare ? 8.5 : 6.2));
        glow.addColorStop(0, 'rgba(236,250,255,.98)');
        glow.addColorStop(.12, star.mood.color);
        glow.addColorStop(.36, star.mood.glow);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = star.twinkle * .88;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(star.x, star.y, radius * (star.flare ? 8.5 : 6.2), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#eaf8ff';
        ctx.beginPath();
        ctx.arc(star.x, star.y, radius * .58, 0, Math.PI * 2);
        ctx.fill();
        if (star.flare) {
          ctx.globalAlpha = .48;
          ctx.strokeStyle = star.mood.color;
          ctx.lineWidth = .55 / camera.zoom;
          ctx.beginPath();
          ctx.moveTo(star.x - radius * 2.5, star.y);
          ctx.lineTo(star.x + radius * 2.5, star.y);
          ctx.moveTo(star.x, star.y - radius * 2.5);
          ctx.lineTo(star.x, star.y + radius * 2.5);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (hoverIdRef.current === star.id) {
          ctx.strokeStyle = 'rgba(206,239,255,.82)';
          ctx.lineWidth = 1 / camera.zoom;
          ctx.beginPath();
          ctx.arc(star.x, star.y, radius * 3.4, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
      ctx.globalAlpha = 1;

      if (pointerRef.current.active && !dragRef.current.active) {
        const hit = findStar(pointerRef.current.x, pointerRef.current.y);
        const nextId = hit?.id || null;
        if (nextId !== hoverIdRef.current) {
          hoverIdRef.current = nextId;
          setHovered(hit ? { ...hit, screenX: pointerRef.current.x, screenY: pointerRef.current.y } : null);
        }
      }
    };
    frameRef.current = requestAnimationFrame(draw);

    const onVisibility = () => {
      if (document.hidden) cancelAnimationFrame(frameRef.current);
      else frameRef.current = requestAnimationFrame(draw);
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelAnimationFrame(frameRef.current);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerLeave);
      canvas.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [visibleStars]);

  const changeZoom = (amount) => {
    const next = clamp(cameraRef.current.targetZoom + amount, .55, 2.8);
    cameraRef.current.targetZoom = next;
    setZoom(Number(next.toFixed(2)));
  };

  return (
    <main className="galaxy-page" aria-label="情绪星云图">
      <style>{styles}</style>
      <canvas ref={canvasRef} className="galaxy-canvas" aria-label="可拖动、缩放并点击星星查看文章的星云图" />
      <div className="galaxy-vignette" />

      <header className="galaxy-top">
        <div className="galaxy-brand">
          <div className="galaxy-kicker">A PERSONAL MEMORY UNIVERSE</div>
          <h1 className="galaxy-title">情绪星云图</h1>
          <p className="galaxy-subtitle">每一颗星，都来自一段真实写下的记忆。</p>
        </div>
        <div className="galaxy-actions">
          <button type="button" className="galaxy-quiet-btn" onClick={exitToBlog}>
            <ArrowLeft size={14} /> <span className="galaxy-home-label">返回普通 Blog</span>
          </button>
        </div>
      </header>

      <section className="galaxy-toolbar" aria-label="星云筛选">
        <div>
          <div className="galaxy-filter-label">MEMORIES IN THE UNIVERSE</div>
          <div className="galaxy-filters">
            {MOODS.map((mood) => (
              <button
                key={mood.key}
                type="button"
                className="galaxy-chip"
                aria-pressed={moodFilter === mood.key}
                style={{ '--chip-color': mood.color, '--chip-glow': mood.glow }}
                onClick={() => { setMoodFilter(mood.key); setHovered(null); hoverIdRef.current = null; }}
              >
                {mood.key !== 'all' && <i className="galaxy-chip-dot" />}
                {mood.label}<span style={{ opacity: .55, marginLeft: 6 }}>{moodCounts[mood.key] || 0}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="galaxy-count"><strong>{visibleStars.length}</strong> / {stars.length} MEMORIES</div>
        <div className="galaxy-hint">拖动探索 · 滚轮缩放 · 每颗星都对应一篇真实文章</div>
      </section>

      <div className="galaxy-zoom" aria-label="缩放控制">
        <button type="button" aria-label="缩小" onClick={() => changeZoom(-.15)}><ZoomOut size={15} /></button>
        <span>{Math.round(zoom * 100)}%</span>
        <button type="button" aria-label="放大" onClick={() => changeZoom(.15)}><ZoomIn size={15} /></button>
        <button type="button" aria-label="回到星云中心" onClick={() => { cameraRef.current.targetX = 0; cameraRef.current.targetY = 0; cameraRef.current.targetZoom = 1; setZoom(1); }}><Compass size={15} /></button>
      </div>

      {hovered && !selected && (
        <div className="galaxy-hover" style={{ left: clamp(hovered.screenX + 18, 12, window.innerWidth - 240), top: clamp(hovered.screenY + 18, 12, window.innerHeight - 90) }}>
          <small>{hovered.mood.label} · {formatDate(hovered)}</small>
          <strong>{hovered.title || '未命名的记忆'}</strong>
        </div>
      )}

      {selected && (
        <div className="galaxy-panel-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closePanel(); }}>
          <aside className="galaxy-panel" role="dialog" aria-modal="true" aria-labelledby="galaxy-entry-title">
            <div className="galaxy-panel-close">
              <span>MEMORY / {String(selected.index + 1).padStart(2, '0')}</span>
              <button type="button" aria-label="关闭文章预览" onClick={closePanel}><X size={17} /></button>
            </div>
            <div className="galaxy-panel-mood" style={{ '--mood': selected.mood.color }}><i />{selected.mood.label} · 一段记忆</div>
            <h2 id="galaxy-entry-title">{selected.title || '未命名的记忆'}</h2>
            <div className="galaxy-panel-date">{formatDate(selected)}{selected.tag ? `  ·  ${selected.tag}` : ''}</div>
            <p className="galaxy-panel-excerpt">{selected.excerpt || (selected.body || '').replace(/\n+/g, ' ').slice(0, 180) || '这颗星星暂时没有留下摘要。'}</p>
            <div className="galaxy-panel-rule" />
            <Link className="galaxy-panel-read" to={`/post/${entryKey(selected)}`} onClick={closePanel}>
              <BookOpen size={15} /> 阅读完整文章 <ArrowUpRight size={14} />
            </Link>
            <p className="galaxy-panel-note">星星只是这篇文章在星云中的另一种形态。它仍然属于普通 Blog 中的同一篇记录。</p>
          </aside>
        </div>
      )}

      {loading && <div className="galaxy-loading"><div><Sparkles size={22} strokeWidth={1.2} /><p>正在整理记忆星图……</p></div></div>}
      {!loading && loadError && <div className="galaxy-error"><div><p>星云暂时没有回应。</p><span>{loadError}</span><br /><button type="button" onClick={() => window.location.reload()}>重新尝试</button></div></div>}
      {!loading && !loadError && stars.length === 0 && <div className="galaxy-error"><div><p>宇宙还在等待第一颗星。</p><span>每发布一篇公开文章，这里就会多一颗属于你的记忆星。</span></div></div>}
    </main>
  );
}
