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
    color: '#D9C5A2',
    glow: 'rgba(217,197,162,.28)',
    keywords: [],
  },
  {
    key: 'bright',
    label: '明亮',
    color: '#E9BD75',
    glow: 'rgba(233,189,117,.30)',
    keywords: ['开心', '快乐', '兴奋', '惊喜', '热爱', '期待', '幸福', '高兴', '成功', 'bright', 'joy'],
  },
  {
    key: 'quiet',
    label: '平静',
    color: '#A8B9A2',
    glow: 'rgba(168,185,162,.27)',
    keywords: ['平静', '日常', '生活', '散步', '治愈', '安静', '温柔', '松弛', 'quiet', 'calm'],
  },
  {
    key: 'blue',
    label: '低潮',
    color: '#91A6B8',
    glow: 'rgba(145,166,184,.28)',
    keywords: ['难过', '失落', '孤独', 'emo', '忧郁', '深夜', '遗憾', '疲惫', '焦虑', 'sad'],
  },
  {
    key: 'ember',
    label: '有棱角',
    color: '#C98768',
    glow: 'rgba(201,135,104,.28)',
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
  // 每颗星的位置只由文章自身的稳定 ID 决定；新增文章不会让旧星星换位。
  const seed = hashString(entry.id || entry.slug || entry.title || index);
  const arm = Math.floor(randomFrom(seed + 11) * 3);
  const radius = 34 + Math.sqrt(randomFrom(seed + 23)) * 520;
  const armAngle = (Math.PI * 2 * arm) / 3;
  const angleJitter = (randomFrom(seed + 29) - 0.5) * (0.22 + radius * 0.00042);
  const angle = armAngle + radius * 0.0062 + angleJitter;
  const radialJitter = 0.88 + randomFrom(seed + 37) * 0.24;
  const mood = resolveMood(entry);
  const length = (entry.body || entry.excerpt || '').length;
  return {
    ...entry,
    mood,
    x: Math.cos(angle) * radius * radialJitter,
    y: Math.sin(angle) * radius * 0.64 * radialJitter,
    size: clamp(2.0 + Math.sqrt(length) * 0.12, 2.2, 5.0),
    phase: randomFrom(seed + 51) * Math.PI * 2,
    twinkle: 0.55 + randomFrom(seed + 67) * 0.45,
    index,
  };
}

const styles = `
.galaxy-page{--g-ink:#eee7dc;--g-muted:#aaa193;--g-line:rgba(226,213,193,.16);position:relative;width:100%;height:100svh;min-height:620px;overflow:hidden;background:#11110f;color:var(--g-ink);font-family:var(--sans,Arial,sans-serif);isolation:isolate}
.galaxy-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}.galaxy-canvas:active{cursor:grabbing}
.galaxy-vignette{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 48%,transparent 25%,rgba(10,10,9,.18) 68%,rgba(10,10,9,.72) 100%);z-index:1}
.galaxy-top{position:absolute;z-index:3;top:0;left:0;right:0;display:flex;align-items:flex-start;justify-content:space-between;gap:20px;padding:clamp(20px,4vw,46px) clamp(20px,5vw,64px);pointer-events:none}
.galaxy-brand,.galaxy-actions{pointer-events:auto}.galaxy-kicker{font:10px/1.4 var(--mono,monospace);letter-spacing:.2em;color:#b99a73;text-transform:uppercase}.galaxy-title{font-family:var(--serif,Georgia,serif);font-weight:400;font-size:clamp(27px,4vw,43px);letter-spacing:.035em;line-height:1.2;margin:10px 0 8px;color:#f1e9dc}.galaxy-subtitle{font-size:13px;color:#b7ad9e;letter-spacing:.04em;margin:0;max-width:340px}.galaxy-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:flex-end}
.galaxy-quiet-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:42px;padding:0 15px;border:1px solid rgba(222,207,183,.25);color:#e4dacb;background:rgba(23,22,19,.54);font-size:12px;letter-spacing:.04em;text-decoration:none;backdrop-filter:blur(8px);transition:border-color .2s,background .2s}.galaxy-quiet-btn:hover{border-color:rgba(216,178,127,.65);background:rgba(38,32,25,.78)}
.galaxy-toolbar{position:absolute;z-index:3;left:clamp(20px,5vw,64px);bottom:clamp(24px,5vh,48px);display:flex;flex-direction:column;gap:16px;max-width:min(580px,calc(100vw - 40px))}.galaxy-filter-label{font:10px/1.4 var(--mono,monospace);letter-spacing:.18em;color:#9c9284;text-transform:uppercase;margin-bottom:2px}.galaxy-filters{display:flex;flex-wrap:wrap;gap:7px}.galaxy-chip{min-height:34px;padding:0 12px;border:1px solid rgba(220,207,187,.19);background:rgba(22,22,20,.62);color:#bfb6a8;font-size:12px;cursor:pointer;transition:all .18s}.galaxy-chip:hover,.galaxy-chip[aria-pressed=true]{border-color:var(--chip-color,#d9c5a2);color:#f2e7d6;background:rgba(44,39,32,.78)}.galaxy-chip-dot{display:inline-block;width:6px;height:6px;border-radius:50%;margin-right:7px;background:var(--chip-color,#d9c5a2);vertical-align:1px;box-shadow:0 0 9px var(--chip-glow)}
.galaxy-count{font:11px/1.5 var(--mono,monospace);letter-spacing:.1em;color:#958c7e}.galaxy-count strong{font-weight:500;color:#e5d8c5}.galaxy-hint{font-size:11px;color:#837c70;letter-spacing:.04em;margin-top:0}
.galaxy-zoom{position:absolute;z-index:3;right:clamp(20px,5vw,64px);bottom:clamp(24px,5vh,48px);display:flex;align-items:center;gap:5px}.galaxy-zoom button{width:38px;height:38px;border:1px solid rgba(220,207,187,.18);background:rgba(22,22,20,.58);color:#d8cebf;display:grid;place-items:center;cursor:pointer}.galaxy-zoom button:hover{border-color:#b99a73;color:#f4e4cb}.galaxy-zoom span{font:10px var(--mono,monospace);color:#a49a8b;min-width:42px;text-align:center}
.galaxy-hover{position:absolute;z-index:4;pointer-events:none;max-width:220px;padding:10px 13px;border:1px solid rgba(223,206,178,.24);background:rgba(20,19,17,.88);backdrop-filter:blur(10px);box-shadow:0 10px 40px rgba(0,0,0,.2)}.galaxy-hover small{display:block;font:9px var(--mono,monospace);letter-spacing:.12em;color:#b99a73;margin-bottom:4px}.galaxy-hover strong{display:block;font-family:var(--serif,Georgia,serif);font-weight:400;font-size:15px;line-height:1.45;color:#f0e7d9}
.galaxy-panel-backdrop{position:absolute;z-index:5;inset:0;background:rgba(5,5,4,.42);backdrop-filter:blur(3px);display:flex;justify-content:flex-end}.galaxy-panel{width:min(470px,100%);height:100%;overflow:auto;background:#1c1b18;border-left:1px solid rgba(223,206,178,.2);padding:clamp(24px,4vw,42px);box-shadow:-24px 0 80px rgba(0,0,0,.24);animation:galaxy-panel-in .24s ease-out}.galaxy-panel-close{display:flex;justify-content:space-between;align-items:center;color:#a79d8e;font:10px var(--mono,monospace);letter-spacing:.14em}.galaxy-panel-close button{width:38px;height:38px;display:grid;place-items:center;border:1px solid var(--g-line);color:#e8dece}.galaxy-panel-mood{display:flex;align-items:center;gap:8px;margin-top:54px;color:#c5a77e;font:10px var(--mono,monospace);letter-spacing:.15em}.galaxy-panel-mood i{width:7px;height:7px;border-radius:50%;background:var(--mood);box-shadow:0 0 12px var(--mood)}.galaxy-panel h2{font-family:var(--serif,Georgia,serif);font-size:clamp(27px,4vw,35px);font-weight:400;line-height:1.35;margin:16px 0;color:#f0e7da}.galaxy-panel-date{font:11px var(--mono,monospace);letter-spacing:.08em;color:#958b7c}.galaxy-panel-excerpt{font-family:var(--serif,Georgia,serif);font-size:18px;line-height:1.9;color:#c9bdab;margin:30px 0 26px;white-space:pre-wrap}.galaxy-panel-rule{height:1px;background:var(--g-line);margin:28px 0}.galaxy-panel-read{display:inline-flex;align-items:center;gap:10px;min-height:46px;padding:0 17px;background:#b9875e;color:#17130f;text-decoration:none;font-size:13px}.galaxy-panel-read:hover{background:#d0a477}.galaxy-panel-note{font-size:11px;line-height:1.8;color:#81796d;margin-top:18px}
.galaxy-loading,.galaxy-error{position:absolute;inset:0;z-index:6;display:grid;place-items:center;background:#11110f;color:#d5c8b5;text-align:center;padding:24px}.galaxy-loading p,.galaxy-error p{font-family:var(--serif,Georgia,serif);font-size:19px;font-weight:400}.galaxy-error button{margin-top:12px;color:#d2a477;text-decoration:underline;text-underline-offset:4px}
@keyframes galaxy-panel-in{from{transform:translateX(18px);opacity:.6}to{transform:translateX(0);opacity:1}}
@media(max-width:640px){.galaxy-page{min-height:560px}.galaxy-top{padding:22px 20px}.galaxy-title{font-size:30px}.galaxy-subtitle{font-size:12px;max-width:230px}.galaxy-actions{gap:6px}.galaxy-quiet-btn{min-height:38px;padding:0 10px;font-size:11px}.galaxy-actions .galaxy-home-label{display:none}.galaxy-toolbar{bottom:26px;left:20px;right:20px;max-width:none;gap:12px}.galaxy-filters{gap:6px}.galaxy-chip{min-height:32px;padding:0 9px;font-size:11px}.galaxy-zoom{right:20px;bottom:118px}.galaxy-zoom button{width:34px;height:34px}.galaxy-hint{max-width:260px;line-height:1.6}.galaxy-panel{width:100%;border-left:0}.galaxy-panel-mood{margin-top:38px}}
@media(prefers-reduced-motion:reduce){.galaxy-panel{animation:none}.galaxy-quiet-btn,.galaxy-chip{transition:none}}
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
    const background = Array.from({ length: 300 }, (_, index) => {
      const seed = index + 8100;
      return {
        x: (randomFrom(seed + 1) - .5) * 1900,
        y: (randomFrom(seed + 2) - .5) * 1300,
        r: .35 + randomFrom(seed + 3) * .85,
        alpha: .12 + randomFrom(seed + 4) * .42,
        phase: randomFrom(seed + 5) * Math.PI * 2,
      };
    });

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
      ctx.fillStyle = '#11100e';
      ctx.fillRect(0, 0, width, height);
      const bg = ctx.createRadialGradient(width * .51, height * .48, 20, width * .51, height * .48, Math.max(width, height) * .72);
      bg.addColorStop(0, '#29231b');
      bg.addColorStop(.55, '#191713');
      bg.addColorStop(1, '#100f0d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x, -camera.y);

      // 中心星核与三条柔和旋臂：四类情绪共同组成同一个完整星系。
      const core = ctx.createRadialGradient(0, 0, 2, 0, 0, 230);
      core.addColorStop(0, 'rgba(220,181,126,.14)');
      core.addColorStop(.28, 'rgba(174,137,94,.07)');
      core.addColorStop(1, 'rgba(174,137,94,0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(0, 0, 230, 0, Math.PI * 2);
      ctx.fill();

      for (let arm = 0; arm < 3; arm += 1) {
        ctx.beginPath();
        for (let step = 0; step <= 90; step += 1) {
          const radius = 24 + step * 6.0;
          const angle = (Math.PI * 2 * arm) / 3 + radius * 0.0062;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius * 0.64;
          if (step === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(190,151,108,.075)';
        ctx.lineWidth = 26;
        ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(190,151,108,.08)';
        ctx.shadowBlur = 24;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // 极淡的星云尘埃，不绘制网格，给星体留下呼吸空间。
      for (let i = 0; i < 5; i += 1) {
        const x = Math.cos(i * 1.7) * 90;
        const y = Math.sin(i * 1.7) * 55;
        const haze = ctx.createRadialGradient(x, y, 4, x, y, 300 + i * 28);
        haze.addColorStop(0, 'rgba(164,126,83,.045)');
        haze.addColorStop(1, 'rgba(164,126,83,0)');
        ctx.fillStyle = haze;
        ctx.beginPath();
        ctx.arc(x, y, 300 + i * 28, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const star of background) {
        const pulse = reducedMotion ? 1 : .72 + Math.sin(time * 1.2 + star.phase) * .28;
        ctx.globalAlpha = star.alpha * pulse;
        ctx.fillStyle = '#e7d8bd';
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const star of visibleStars) {
        const pulse = reducedMotion ? 1 : 1 + Math.sin(time * 1.6 + star.phase) * .12;
        const radius = star.size * pulse;
        const glow = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, radius * 5.2);
        glow.addColorStop(0, star.mood.color);
        glow.addColorStop(.2, star.mood.glow);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = .9;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(star.x, star.y, radius * 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = star.mood.color;
        ctx.beginPath();
        ctx.arc(star.x, star.y, radius * .72, 0, Math.PI * 2);
        ctx.fill();
        if (hoverIdRef.current === star.id) {
          ctx.strokeStyle = 'rgba(245,226,194,.78)';
          ctx.lineWidth = 1 / camera.zoom;
          ctx.beginPath();
          ctx.arc(star.x, star.y, radius * 3.1, 0, Math.PI * 2);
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
          <p className="galaxy-subtitle">每一颗星，都是某个时刻真实存在过的我。</p>
        </div>
        <div className="galaxy-actions">
          <button type="button" className="galaxy-quiet-btn" onClick={exitToBlog}>
            <ArrowLeft size={14} /> <span className="galaxy-home-label">返回普通 Blog</span>
          </button>
        </div>
      </header>

      <section className="galaxy-toolbar" aria-label="星云筛选">
        <div>
          <div className="galaxy-filter-label">MOOD CONSTELLATIONS</div>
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
        <div className="galaxy-hint">拖动星空探索 · 滚轮缩放 · 点击星星，重新打开那段记忆</div>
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
      {!loading && !loadError && stars.length === 0 && <div className="galaxy-error"><div><p>这里还没有星星。</p><span>当你在普通 Blog 发布公开文章，它们就会慢慢聚集在这里。</span></div></div>}
    </main>
  );
}
