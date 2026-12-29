import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, List, Orbit, X, ArrowUpRight, RotateCcw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { entryKey } from '../lib/data';
import BodyBlocks from '../components/common/BodyBlocks';

const MOOD_PALETTE = [
  {
    key: 'excited',
    label: '亢奋',
    core: '#FFF3C4',
    color: '#F6C453',
    nebula: 'rgba(246, 196, 83, 0.14)',
    trail: 'rgba(246, 196, 83, 0.35)',
    anchor: { x: -240, y: -130 },
    match: ['亢奋', '开心', '爽', '燃', '兴奋', '惊喜', 'excited', 'joy'],
  },
  {
    key: 'calm',
    label: '平静',
    core: '#DCEEFF',
    color: '#67A8FF',
    nebula: 'rgba(72, 136, 235, 0.14)',
    trail: 'rgba(103, 168, 255, 0.32)',
    anchor: { x: 240, y: -110 },
    match: ['平静', '治愈', '安静', '日常', '放松', 'calm', 'peace'],
  },
  {
    key: 'emo',
    label: 'emo',
    core: '#F0E3FF',
    color: '#B47EFF',
    nebula: 'rgba(148, 88, 230, 0.15)',
    trail: 'rgba(180, 126, 255, 0.34)',
    anchor: { x: -190, y: 165 },
    match: ['emo', '暗紫', '忧郁', '深夜', '敏感', '孤独', 'sad'],
  },
  {
    key: 'rant',
    label: '吐槽',
    core: '#FFE0D8',
    color: '#FF725E',
    nebula: 'rgba(232, 92, 72, 0.14)',
    trail: 'rgba(255, 114, 94, 0.34)',
    anchor: { x: 230, y: 160 },
    match: ['吐槽', '愤怒', '烦', '崩溃', '骂', '碎碎念', 'rant'],
  },
];

function resolveMood(entry) {
  const raw = `${entry.tag || ''} ${entry.title || ''}`.toLowerCase();
  for (const item of MOOD_PALETTE) {
    if (item.match.some((kw) => raw.includes(kw.toLowerCase()))) {
      return item;
    }
  }
  return MOOD_PALETTE[1];
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export default function MemoryGalaxyPage({ onExitToHome, activeMode = 'galaxy' }) {
  const navigate = useNavigate();
  const canvasRef = useRef(null);

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hoveredPlanet, setHoveredPlanet] = useState(null);
  const [landedEntry, setLandedEntry] = useState(null);
  const [pointerMode, setPointerMode] = useState('repel');
  const [activeMoodFilter, setActiveMoodFilter] = useState('all');

  const stateRef = useRef({
    bodies: [],
    nebulae: [],
    dustLayers: [],
    probe: { x: 0, y: 110, vx: 0, vy: 0, angle: -Math.PI / 2, trail: [] },
    keys: new Set(),
    pointer: { x: -9999, y: -9999, sx: -9999, sy: -9999, active: false, draggingId: null },
    pointerMode: 'repel',
    activeMoodFilter: 'all',
    hoveredId: null,
    landedId: null,
    camera: { x: 0, y: 0 },
  });

  useEffect(() => {
    stateRef.current.pointerMode = pointerMode;
  }, [pointerMode]);

  useEffect(() => {
    stateRef.current.activeMoodFilter = activeMoodFilter;
  }, [activeMoodFilter]);

  useEffect(() => {
    stateRef.current.landedId = landedEntry?.id || null;
  }, [landedEntry]);

  useEffect(() => {
    let active = true;
    async function loadEntries() {
      setLoading(true);
      const { data, error } = await supabase
        .from('page_entries')
        .select('id, slug, title, body, excerpt, tag, date_label, created_at')
        .order('created_at', { ascending: false })
        .limit(70);

      if (!active) return;
      if (!error && Array.isArray(data) && data.length > 0) {
        setEntries(data);
      } else {
        setEntries([
          { id: 'd1', title: '深夜灵感火花', tag: '亢奋', date_label: '2026.12.26', body: '把日记变成会发光的星体，像在深空里留下一串坐标。' },
          { id: 'd2', title: '雨后散步记录', tag: '平静', date_label: '2026.12.22', body: '风很轻，云层像洗过一样，不用急着回答任何问题。' },
          { id: 'd3', title: '半夜敏感时刻', tag: 'emo', date_label: '2026.12.18', body: '有些话没说出口，就在暗紫色的星云里慢慢沉淀。' },
          { id: 'd4', title: '又一次离谱返工', tag: '吐槽', date_label: '2026.12.12', body: '先写完这段吐槽，再把火气交还给宇宙。' },
          { id: 'd5', title: '咖啡与晨光', tag: '平静', date_label: '2026.12.08', body: '安静地待在自己的轨道里也很好。' },
        ]);
      }
      setLoading(false);
    }
    loadEntries();
    return () => {
      active = false;
    };
  }, []);

  const seed = useMemo(() => {
    const moodCount = {};
    return entries.map((entry) => {
      const mood = resolveMood(entry);
      const idx = moodCount[mood.key] || 0;
      moodCount[mood.key] = idx + 1;

      const len = (entry.body || entry.excerpt || '').length;
      const radius = clamp(6.5 + Math.sqrt(len) * 0.62, 7, 19);
      const orbitRadius = 48 + (idx % 5) * 34 + (Math.random() - 0.5) * 16;
      const orbitAngle = idx * 1.45 + Math.random() * 0.6;
      const orbitSpeed = (0.0022 + (idx % 3) * 0.0007) * (idx % 2 === 0 ? 1 : -1);

      return {
        ...entry,
        mood,
        radius,
        orbitRadius,
        orbitAngle,
        orbitSpeed,
        x: mood.anchor.x + Math.cos(orbitAngle) * orbitRadius,
        y: mood.anchor.y + Math.sin(orbitAngle) * orbitRadius,
        vx: 0,
        vy: 0,
        trail: [],
        twinkle: Math.random() * Math.PI * 2,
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

    stateRef.current.bodies = seed.map((b) => ({ ...b, trail: [] }));
    stateRef.current.nebulae = MOOD_PALETTE.flatMap((m) => [
      { x: m.anchor.x, y: m.anchor.y, r: 340, color: m.nebula, phase: Math.random() * 6.28 },
      { x: m.anchor.x * 0.55, y: m.anchor.y * 0.65, r: 260, color: m.nebula, phase: Math.random() * 6.28 },
    ]);
    stateRef.current.dustLayers = [0.22, 0.45, 0.78].map((parallax, layerIdx) =>
      Array.from({ length: 95 }, () => ({
        x: (Math.random() - 0.5) * 2600,
        y: (Math.random() - 0.5) * 2000,
        r: 0.45 + layerIdx * 0.55 + Math.random() * 0.8,
        alpha: 0.16 + layerIdx * 0.16 + Math.random() * 0.25,
        parallax,
        drift: (Math.random() - 0.5) * 0.08,
      }))
    );
    stateRef.current.probe = { x: 0, y: 90, vx: 0, vy: 0, angle: -Math.PI / 2, trail: [] };

    const toWorld = (cx, cy) => ({
      x: cx - window.innerWidth / 2 + stateRef.current.camera.x,
      y: cy - window.innerHeight / 2 + stateRef.current.camera.y,
    });

    const hitBody = (wx, wy) => {
      const list = stateRef.current.bodies;
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const b = list[i];
        const hitR = Math.max(b.radius + 16, 24);
        if ((wx - b.x) ** 2 + (wy - b.y) ** 2 <= hitR * hitR) return b;
      }
      return null;
    };

    const onPointerMove = (e) => {
      const world = toWorld(e.clientX, e.clientY);
      stateRef.current.pointer.x = world.x;
      stateRef.current.pointer.y = world.y;
      stateRef.current.pointer.sx = e.clientX;
      stateRef.current.pointer.sy = e.clientY;
      stateRef.current.pointer.active = true;

      if (stateRef.current.pointer.draggingId) {
        const target = stateRef.current.bodies.find((b) => b.id === stateRef.current.pointer.draggingId);
        if (target) {
          target.vx = (world.x - target.x) * 0.25;
          target.vy = (world.y - target.y) * 0.25;
          target.x = world.x;
          target.y = world.y;
        }
        return;
      }

      const hit = hitBody(world.x, world.y);
      const nextId = hit ? hit.id : null;
      if (nextId !== stateRef.current.hoveredId) {
        stateRef.current.hoveredId = nextId;
        setHoveredPlanet(hit ? { ...hit, sx: e.clientX, sy: e.clientY } : null);
      } else if (hit) {
        setHoveredPlanet((prev) => (prev ? { ...prev, sx: e.clientX, sy: e.clientY } : null));
      }
    };

    const onPointerDown = (e) => {
      const world = toWorld(e.clientX, e.clientY);
      const hit = hitBody(world.x, world.y);
      if (hit) {
        stateRef.current.pointer.draggingId = hit.id;
        stateRef.current.pointer.dragStart = { x: e.clientX, y: e.clientY };
      }
    };

    const onPointerUp = (e) => {
      const drag = stateRef.current.pointer.dragStart;
      const id = stateRef.current.pointer.draggingId;
      if (id && drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) {
        const hit = stateRef.current.bodies.find((b) => b.id === id);
        if (hit) setLandedEntry(hit);
      }
      stateRef.current.pointer.draggingId = null;
      stateRef.current.pointer.dragStart = null;
    };

    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        stateRef.current.keys.add(k);
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (stateRef.current.landedId) {
          setLandedEntry(null);
          return;
        }
        const { probe, bodies } = stateRef.current;
        let best = null;
        let bestD = 120;
        for (const b of bodies) {
          const d = Math.hypot(b.x - probe.x, b.y - probe.y);
          if (d < bestD) {
            bestD = d;
            best = b;
          }
        }
        if (best) setLandedEntry(best);
      }
      if (e.key === 'Escape') setLandedEntry(null);
    };

    const onKeyUp = (e) => stateRef.current.keys.delete(e.key.toLowerCase());

    window.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let tick = 0;

    const loop = () => {
      tick += 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const { bodies, nebulae, dustLayers, probe, keys, pointer, camera } = stateRef.current;

      // 探测器飞行
      let ax = 0;
      let ay = 0;
      if (keys.has('w') || keys.has('arrowup')) ay -= 0.32;
      if (keys.has('s') || keys.has('arrowdown')) ay += 0.32;
      if (keys.has('a') || keys.has('arrowleft')) ax -= 0.32;
      if (keys.has('d') || keys.has('arrowright')) ax += 0.32;
      probe.vx = (probe.vx + ax) * 0.945;
      probe.vy = (probe.vy + ay) * 0.945;
      probe.x += probe.vx;
      probe.y += probe.vy;
      if (Math.hypot(probe.vx, probe.vy) > 0.2) probe.angle = Math.atan2(probe.vy, probe.vx);
      probe.trail.push({ x: probe.x, y: probe.y });
      if (probe.trail.length > 26) probe.trail.shift();

      camera.x += (probe.x * 0.16 - camera.x) * 0.04;
      camera.y += (probe.y * 0.16 - camera.y) * 0.04;

      // 星体轨道缠绕 + 弹性碰撞 + 鼠标星云拨动
      for (let i = 0; i < bodies.length; i += 1) {
        const a = bodies[i];
        if (pointer.draggingId !== a.id) {
          a.orbitAngle += a.orbitSpeed;
          const targetX = a.mood.anchor.x + Math.cos(a.orbitAngle) * a.orbitRadius;
          const targetY = a.mood.anchor.y + Math.sin(a.orbitAngle) * a.orbitRadius;
          a.vx += (targetX - a.x) * 0.0022;
          a.vy += (targetY - a.y) * 0.0022;
        }

        for (let j = i + 1; j < bodies.length; j += 1) {
          const b = bodies[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;

          if (a.mood.key === b.mood.key && dist < 240) {
            a.vx += nx * 0.006;
            a.vy += ny * 0.006;
            if (pointer.draggingId !== b.id) {
              b.vx -= nx * 0.006;
              b.vy -= ny * 0.006;
            }
          }

          const minDist = a.radius + b.radius + 14;
          if (dist < minDist) {
            const overlap = (minDist - dist) * 0.5;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            if (pointer.draggingId !== b.id) {
              b.x += nx * overlap;
              b.y += ny * overlap;
            }
            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const imp = -0.92 * vn * 0.5;
              a.vx -= imp * nx;
              a.vy -= imp * ny;
              if (pointer.draggingId !== b.id) {
                b.vx += imp * nx;
                b.vy += imp * ny;
              }
            }
          }
        }

        if (pointer.active) {
          const dx = a.x - pointer.x;
          const dy = a.y - pointer.y;
          const d = Math.hypot(dx, dy) || 0.001;
          if (d < 180) {
            const f = (1 - d / 180) * 0.45 * (stateRef.current.pointerMode === 'attract' ? -1 : 1);
            a.vx += (dx / d) * f;
            a.vy += (dy / d) * f;
          }
        }

        a.vx = clamp(a.vx * 0.96, -3.5, 3.5);
        a.vy = clamp(a.vy * 0.96, -3.5, 3.5);
        a.x += a.vx;
        a.y += a.vy;
        a.trail.push({ x: a.x, y: a.y });
        if (a.trail.length > 18) a.trail.shift();
      }

      // 深空底色
      const sky = ctx.createRadialGradient(w * 0.5, h * 0.42, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
      sky.addColorStop(0, '#0d1326');
      sky.addColorStop(0.55, '#060913');
      sky.addColorStop(1, '#020409');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 多层视差星尘
      for (const layer of dustLayers) {
        for (const s of layer) {
          s.x += s.drift;
          const sx = ((s.x - camera.x * layer[0].parallax + w * 1.5) % (w * 1.4)) - w * 0.2;
          const sy = ((s.y - camera.y * layer[0].parallax + h * 1.5) % (h * 1.4)) - h * 0.2;
          ctx.fillStyle = `rgba(214, 228, 255, ${s.alpha})`;
          ctx.beginPath();
          ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.translate(w / 2 - camera.x, h / 2 - camera.y);

      // 软焦星云气团
      for (const n of nebulae) {
        const pulse = 1 + Math.sin(tick * 0.008 + n.phase) * 0.09;
        const grad = ctx.createRadialGradient(n.x, n.y, 10, n.x, n.y, n.r * pulse);
        grad.addColorStop(0, n.color);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      // 同情绪星桥连线
      const filterKey = stateRef.current.activeMoodFilter;
      ctx.lineWidth = 0.8;
      for (let i = 0; i < bodies.length; i += 1) {
        for (let j = i + 1; j < bodies.length; j += 1) {
          const a = bodies[i];
          const b = bodies[j];
          if (a.mood.key !== b.mood.key) continue;
          const d = Math.hypot(b.x - a.x, b.y - a.y);
          if (d < 260) {
            const dim = filterKey !== 'all' && filterKey !== a.mood.key ? 0.12 : 1;
            const alpha = (1 - d / 260) * 0.22 * dim;
            ctx.strokeStyle = a.mood.trail.replace(/0\.\d+\)/, `${alpha.toFixed(2)})`);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.quadraticCurveTo((a.x + b.x) * 0.5 + 14, (a.y + b.y) * 0.5 - 14, b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // 星体尾迹 + 柔焦光晕 + 星核
      let nearest = null;
      let nearestD = 115;

      for (const b of bodies) {
        const dimmed = filterKey !== 'all' && filterKey !== b.mood.key;
        const alphaScale = dimmed ? 0.2 : 1;

        if (b.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(b.trail[0].x, b.trail[0].y);
          for (let k = 1; k < b.trail.length; k += 1) ctx.lineTo(b.trail[k].x, b.trail[k].y);
          ctx.strokeStyle = b.mood.trail.replace(/0\.\d+\)/, `${(0.28 * alphaScale).toFixed(2)})`);
          ctx.lineWidth = Math.max(1.2, b.radius * 0.24);
          ctx.stroke();
        }

        const glowR = b.radius * (3.6 + Math.sin(tick * 0.035 + b.twinkle) * 0.35);
        const grad = ctx.createRadialGradient(b.x, b.y, b.radius * 0.15, b.x, b.y, glowR);
        grad.addColorStop(0, b.mood.color);
        grad.addColorStop(0.35, b.mood.nebula.replace(/0\.\d+\)/, `${(0.32 * alphaScale).toFixed(2)})`));
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(b.x, b.y, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = b.mood.core;
        ctx.globalAlpha = alphaScale;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius * 0.52, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        const dProbe = Math.hypot(b.x - probe.x, b.y - probe.y);
        if (dProbe < nearestD) {
          nearestD = dProbe;
          nearest = b;
        }
      }

      // 探测器光尾与星标
      if (probe.trail.length > 1) {
        ctx.beginPath();
        ctx.moveTo(probe.trail[0].x, probe.trail[0].y);
        for (let k = 1; k < probe.trail.length; k += 1) ctx.lineTo(probe.trail[k].x, probe.trail[k].y);
        ctx.strokeStyle = 'rgba(165, 224, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(probe.x, probe.y);
      ctx.rotate(probe.angle + Math.PI / 2);
      ctx.fillStyle = '#E8F6FF';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(6, 7);
      ctx.lineTo(0, 3);
      ctx.lineTo(-6, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (nearest) {
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(nearest.x, nearest.y, nearest.radius + 10, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [seed]);

  const switchToList = () => {
    try {
      sessionStorage.setItem('memory_galaxy_dismissed', '1');
    } catch {}
    if (onExitToHome) onExitToHome();
    else navigate('/');
  };

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', background: '#03050b', color: '#eef3ff' }}>
      <canvas ref={canvasRef} style={{ display: 'block', cursor: hoveredPlanet ? 'pointer' : 'crosshair' }} />

      {/* 顶部双版本切换器 */}
      <div
        style={{
          position: 'fixed',
          top: 18,
          left: 18,
          right: 18,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            pointerEvents: 'auto',
            display: 'inline-flex',
            background: 'rgba(10, 15, 30, 0.68)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(255,255,255,0.14)',
            borderRadius: 999,
            padding: 4,
          }}
        >
          <button
            type="button"
            onClick={() => navigate('/galaxy')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 14px',
              borderRadius: 999,
              border: 'none',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              background: activeMode === 'galaxy' ? 'rgba(148, 186, 255, 0.22)' : 'transparent',
              color: '#f5f8ff',
            }}
          >
            <Orbit size={14} /> 情绪星河
          </button>
          <button
            type="button"
            onClick={switchToList}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 14px',
              borderRadius: 999,
              border: 'none',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              background: 'transparent',
              color: 'rgba(226, 234, 255, 0.78)',
            }}
          >
            <List size={14} /> 列表主页
          </button>
        </div>

        <div style={{ pointerEvents: 'auto', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setPointerMode((m) => (m === 'repel' ? 'attract' : 'repel'))}
            style={{
              background: 'rgba(10,15,30,0.68)',
              color: '#dce6ff',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: 999,
              padding: '7px 13px',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            星云拨动：{pointerMode === 'repel' ? '排斥' : '聚拢'}
          </button>
          <button
            type="button"
            onClick={() => {
              stateRef.current.probe = { x: 0, y: 90, vx: 0, vy: 0, angle: -Math.PI / 2, trail: [] };
            }}
            style={{
              background: 'rgba(10,15,30,0.68)',
              color: '#dce6ff',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: 999,
              padding: '7px 12px',
              fontSize: 12,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <RotateCcw size={12} /> 归位
          </button>
        </div>
      </div>

      {/* 情绪星云筛选条 */}
      <div
        style={{
          position: 'fixed',
          bottom: 18,
          left: 18,
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap',
          background: 'rgba(10,15,30,0.65)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: 999,
          padding: '6px 12px',
          fontSize: 12,
        }}
      >
        <Sparkles size={13} color="#a9c8ff" style={{ alignSelf: 'center' }} />
        <button
          type="button"
          onClick={() => setActiveMoodFilter('all')}
          style={{
            background: activeMoodFilter === 'all' ? 'rgba(255,255,255,0.16)' : 'transparent',
            color: '#fff',
            border: 'none',
            borderRadius: 999,
            padding: '3px 9px',
            cursor: 'pointer',
          }}
        >
          全部 ({loading ? '…' : entries.length})
        </button>
        {MOOD_PALETTE.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => setActiveMoodFilter((prev) => (prev === m.key ? 'all' : m.key))}
            style={{
              background: activeMoodFilter === m.key ? 'rgba(255,255,255,0.16)' : 'transparent',
              color: '#eef3ff',
              border: 'none',
              borderRadius: 999,
              padding: '3px 9px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <i style={{ width: 7, height: 7, borderRadius: '50%', background: m.color, boxShadow: `0 0 8px ${m.color}` }} />
            {m.label}
          </button>
        ))}
      </div>

      {/* 悬停星标浮层 */}
      {hoveredPlanet && !landedEntry && (
        <div
          style={{
            position: 'fixed',
            left: Math.min(hoveredPlanet.sx + 16, window.innerWidth - 250),
            top: Math.min(hoveredPlanet.sy + 16, window.innerHeight - 90),
            background: 'rgba(9, 14, 28, 0.84)',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255,255,255,0.16)',
            borderRadius: 12,
            padding: '9px 13px',
            pointerEvents: 'none',
            maxWidth: 240,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 600 }}>{hoveredPlanet.title || '未命名日记'}</div>
          <div style={{ fontSize: 11, color: 'rgba(218,228,255,0.72)', marginTop: 3 }}>
            {hoveredPlanet.date_label || ''} · {hoveredPlanet.mood?.label} · 点击着陆
          </div>
        </div>
      )}

      {/* 着陆阅读卡片 */}
      {landedEntry && (
        <div
          onClick={() => setLandedEntry(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(3, 6, 15, 0.68)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            zIndex: 40,
          }}
        >
          <article
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(620px, 100%)',
              maxHeight: '80vh',
              overflowY: 'auto',
              background: '#FAF7F2',
              color: '#2F261F',
              borderRadius: 18,
              padding: 24,
              boxShadow: '0 28px 90px rgba(0,0,0,0.65)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div>
                <div style={{ fontSize: 12, color: '#8A7E72' }}>
                  {landedEntry.date_label || ''} · 情绪星团：{landedEntry.mood?.label || '平静'}
                </div>
                <h2 style={{ margin: '6px 0 0', fontSize: 22 }}>{landedEntry.title || '未命名日记'}</h2>
              </div>
              <button
                type="button"
                onClick={() => setLandedEntry(null)}
                style={{ background: 'transparent', border: '1px solid #DDD3C5', borderRadius: 8, padding: 6, cursor: 'pointer', color: '#3E3328' }}
              >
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
                继续遨游（Esc）
              </button>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
