import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, Sparkles, X, ArrowUpRight, RotateCcw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { entryKey } from '../lib/data';
import BodyBlocks from '../components/common/BodyBlocks';

const MOOD_PALETTE = [
  { key: 'excited', label: '亢奋', color: '#F5B942', glow: 'rgba(245, 185, 66, 0.45)', match: ['亢奋', '开心', '爽', '燃', '兴奋', '惊喜', 'excited', 'joy'] },
  { key: 'calm', label: '平静', color: '#4B89DC', glow: 'rgba(75, 137, 220, 0.42)', match: ['平静', '治愈', '安静', '日常', '放松', 'calm', 'peace'] },
  { key: 'emo', label: 'emo', color: '#8E63CE', glow: 'rgba(142, 99, 206, 0.45)', match: ['emo', '暗紫', '忧郁', '深夜', '敏感', '孤独', 'sad'] },
  { key: 'rant', label: '吐槽', color: '#E05A47', glow: 'rgba(224, 90, 71, 0.45)', match: ['吐槽', '愤怒', '烦', '崩溃', '骂', '碎碎念', 'rant'] },
];

function resolveMood(entry) {
  const raw = `${entry.tag || ''} ${entry.title || ''}`.toLowerCase();
  for (const item of MOOD_PALETTE) {
    if (item.match.some((kw) => raw.includes(kw.toLowerCase()))) {
      return item;
    }
  }
  return MOOD_PALETTE[1]; // 默认平静深蓝
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export default function MemoryGalaxyPage({ onExitToHome }) {
  const canvasRef = useRef(null);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hoveredPlanet, setHoveredPlanet] = useState(null);
  const [landedEntry, setLandedEntry] = useState(null);
  const [pointerMode, setPointerMode] = useState('repel'); // 'repel' | 'attract'
  const [probeCoords, setProbeCoords] = useState({ x: 0, y: 0 });

  // 供 Canvas 动画循环读取的最新状态，避免每帧重绑 effect
  const stateRef = useRef({
    planets: [],
    stars: [],
    probe: { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2 },
    keys: new Set(),
    pointer: { x: -9999, y: -9999, active: false, draggingId: null },
    pointerMode: 'repel',
    hoveredId: null,
    landedId: null,
    camera: { x: 0, y: 0 },
  });

  useEffect(() => {
    stateRef.current.pointerMode = pointerMode;
  }, [pointerMode]);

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
        .limit(60);

      if (!active) return;
      if (!error && Array.isArray(data) && data.length > 0) {
        setEntries(data);
      } else {
        // 本地兜底样本，保证无数据或离线时也能体验星系
        setEntries([
          {
            id: 'demo-1',
            title: '深夜灵感火花',
            tag: '亢奋',
            date_label: '2026.12.26',
            body: '把日记变成会发光的星球，突然觉得写字像在发射信号。',
          },
          {
            id: 'demo-2',
            title: '雨后散步记录',
            tag: '平静',
            date_label: '2026.12.22',
            body: '空气很冷，但脚步很稳，什么都不想解释的一天。',
          },
          {
            id: 'demo-3',
            title: '为什么总在半夜敏感',
            tag: 'emo',
            date_label: '2026.12.18',
            body: '情绪像潮汐，涨起来的时候连一句普通话都会变重。',
          },
          {
            id: 'demo-4',
            title: '又一个离谱需求',
            tag: '吐槽',
            date_label: '2026.12.12',
            body: '先深呼吸，把火气写成一段短句，再关掉电脑。',
          },
        ]);
      }
      setLoading(false);
    }

    loadEntries();
    return () => {
      active = false;
    };
  }, []);

  const planetsSeed = useMemo(() => {
    return entries.map((entry, idx) => {
      const textLen = (entry.body || entry.excerpt || '').length;
      const radius = clamp(18 + Math.sqrt(textLen) * 1.45, 20, 54);
      const mood = resolveMood(entry);
      const angle = (idx / Math.max(entries.length, 1)) * Math.PI * 2;
      const dist = 110 + (idx % 4) * 75;
      return {
        ...entry,
        radius,
        mood,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.45,
        pulsePhase: Math.random() * Math.PI * 2,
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

    stateRef.current.planets = planetsSeed.map((p) => ({ ...p }));
    stateRef.current.stars = Array.from({ length: 160 }, () => ({
      x: (Math.random() - 0.5) * 2400,
      y: (Math.random() - 0.5) * 1800,
      r: 0.6 + Math.random() * 1.8,
      speed: 0.08 + Math.random() * 0.25,
      alpha: 0.25 + Math.random() * 0.7,
    }));
    stateRef.current.probe = { x: 0, y: 120, vx: 0, vy: 0, angle: -Math.PI / 2 };

    const screenToWorld = (clientX, clientY) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      return {
        x: clientX - w / 2 + stateRef.current.camera.x,
        y: clientY - h / 2 + stateRef.current.camera.y,
      };
    };

    const findPlanetAt = (wx, wy) => {
      const list = stateRef.current.planets;
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const p = list[i];
        const dx = wx - p.x;
        const dy = wy - p.y;
        if (dx * dx + dy * dy <= (p.radius + 8) * (p.radius + 8)) {
          return p;
        }
      }
      return null;
    };

    const handlePointerMove = (e) => {
      const world = screenToWorld(e.clientX, e.clientY);
      stateRef.current.pointer.x = world.x;
      stateRef.current.pointer.y = world.y;
      stateRef.current.pointer.active = true;

      if (stateRef.current.pointer.draggingId) {
        const target = stateRef.current.planets.find(
          (p) => p.id === stateRef.current.pointer.draggingId
        );
        if (target) {
          target.vx = (world.x - target.x) * 0.22;
          target.vy = (world.y - target.y) * 0.22;
          target.x = world.x;
          target.y = world.y;
        }
        return;
      }

      const hit = findPlanetAt(world.x, world.y);
      const nextId = hit ? hit.id : null;
      if (nextId !== stateRef.current.hoveredId) {
        stateRef.current.hoveredId = nextId;
        setHoveredPlanet(hit || null);
      }
    };

    const handlePointerDown = (e) => {
      const world = screenToWorld(e.clientX, e.clientY);
      const hit = findPlanetAt(world.x, world.y);
      if (hit) {
        stateRef.current.pointer.draggingId = hit.id;
        stateRef.current.pointer.dragStart = { x: e.clientX, y: e.clientY, moved: false };
      }
    };

    const handlePointerUp = (e) => {
      const drag = stateRef.current.pointer.dragStart;
      const draggingId = stateRef.current.pointer.draggingId;
      if (draggingId && drag) {
        const dist = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
        if (dist < 6) {
          const hit = stateRef.current.planets.find((p) => p.id === draggingId);
          if (hit) setLandedEntry(hit);
        }
      }
      stateRef.current.pointer.draggingId = null;
      stateRef.current.pointer.dragStart = null;
    };

    const handleKeyDown = (e) => {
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
        const { probe, planets } = stateRef.current;
        let nearest = null;
        let bestDist = 130;
        for (const p of planets) {
          const d = Math.hypot(p.x - probe.x, p.y - probe.y);
          if (d < bestDist) {
            bestDist = d;
            nearest = p;
          }
        }
        if (nearest) setLandedEntry(nearest);
      }
      if (e.key === 'Escape') {
        setLandedEntry(null);
      }
    };

    const handleKeyUp = (e) => {
      stateRef.current.keys.delete(e.key.toLowerCase());
    };

    window.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let rafId = 0;
    let tick = 0;

    const loop = () => {
      tick += 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const { planets, stars, probe, keys, pointer, camera } = stateRef.current;

      // 1. 探测器 WASD 推进
      let ax = 0;
      let ay = 0;
      if (keys.has('w') || keys.has('arrowup')) ay -= 0.34;
      if (keys.has('s') || keys.has('arrowdown')) ay += 0.34;
      if (keys.has('a') || keys.has('arrowleft')) ax -= 0.34;
      if (keys.has('d') || keys.has('arrowright')) ax += 0.34;

      probe.vx = (probe.vx + ax) * 0.94;
      probe.vy = (probe.vy + ay) * 0.94;
      probe.x += probe.vx;
      probe.y += probe.vy;
      if (Math.hypot(probe.vx, probe.vy) > 0.25) {
        probe.angle = Math.atan2(probe.vy, probe.vx);
      }

      // 镜头轻微跟随探测器
      camera.x += (probe.x * 0.22 - camera.x) * 0.05;
      camera.y += (probe.y * 0.22 - camera.y) * 0.05;

      if (tick % 12 === 0) {
        setProbeCoords({ x: Math.round(probe.x), y: Math.round(probe.y) });
      }

      // 2. 同情绪引力 + 鼠标力场
      for (let i = 0; i < planets.length; i += 1) {
        const a = planets[i];
        if (pointer.draggingId === a.id) continue;

        // 轻微向中心聚拢，避免飞出视野
        a.vx += -a.x * 0.00018;
        a.vy += -a.y * 0.00018;

        for (let j = i + 1; j < planets.length; j += 1) {
          const b = planets[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;

          // 同标签微弱引力
          if (a.mood.key === b.mood.key && dist > a.radius + b.radius + 45) {
            const pull = 0.012;
            a.vx += nx * pull;
            a.vy += ny * pull;
            if (pointer.draggingId !== b.id) {
              b.vx -= nx * pull;
              b.vy -= ny * pull;
            }
          }

          // 弹性碰撞
          const minDist = a.radius + b.radius + 4;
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
            const velAlongNormal = rvx * nx + rvy * ny;
            if (velAlongNormal < 0) {
              const restitution = 0.85;
              const impulse = (-(1 + restitution) * velAlongNormal) / 2;
              a.vx -= impulse * nx;
              a.vy -= impulse * ny;
              if (pointer.draggingId !== b.id) {
                b.vx += impulse * nx;
                b.vy += impulse * ny;
              }
            }
          }
        }

        // 鼠标排斥 / 引力拨动
        if (pointer.active) {
          const dx = a.x - pointer.x;
          const dy = a.y - pointer.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const radiusField = 190;
          if (dist < radiusField) {
            const strength = (1 - dist / radiusField) * 0.55;
            const dir = stateRef.current.pointerMode === 'attract' ? -1 : 1;
            a.vx += (dx / dist) * strength * dir;
            a.vy += (dy / dist) * strength * dir;
          }
        }

        a.vx = clamp(a.vx * 0.985, -4.5, 4.5);
        a.vy = clamp(a.vy * 0.985, -4.5, 4.5);
        a.x += a.vx;
        a.y += a.vy;
      }

      // 3. 绘制宇宙背景
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
      bg.addColorStop(0, '#14192b');
      bg.addColorStop(0.55, '#0b0e1a');
      bg.addColorStop(1, '#05070d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(w / 2 - camera.x, h / 2 - camera.y);

      // 星尘粒子
      for (const s of stars) {
        s.y -= s.speed;
        if (s.y < -900) s.y = 900;
        ctx.fillStyle = `rgba(226, 234, 255, ${s.alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 同情绪星光线
      ctx.lineWidth = 1;
      for (let i = 0; i < planets.length; i += 1) {
        for (let j = i + 1; j < planets.length; j += 1) {
          const a = planets[i];
          const b = planets[j];
          if (a.mood.key !== b.mood.key) continue;
          const dist = Math.hypot(b.x - a.x, b.y - a.y);
          if (dist < 320) {
            const alpha = (1 - dist / 320) * 0.28;
            ctx.strokeStyle = a.mood.glow.replace(/0\.\d+\)/, `${alpha.toFixed(2)})`);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // 星球与光晕
      let probeNearest = null;
      let probeBest = 130;

      for (const p of planets) {
        const pulse = 1 + Math.sin(tick * 0.04 + p.pulsePhase) * 0.06;
        const glowR = p.radius * 1.9 * pulse;
        const grad = ctx.createRadialGradient(p.x, p.y, p.radius * 0.2, p.x, p.y, glowR);
        grad.addColorStop(0, p.mood.glow);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = p.mood.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();

        const isHovered = stateRef.current.hoveredId === p.id;
        const dProbe = Math.hypot(p.x - probe.x, p.y - probe.y);
        if (dProbe < probeBest) {
          probeBest = dProbe;
          probeNearest = p;
        }

        if (isHovered || dProbe < 120) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = isHovered ? 2.2 : 1.2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius + 5, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#f5f7ff';
          ctx.font = '600 13px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(p.title || '未命名日记', p.x, p.y - p.radius - 14);
          ctx.fillStyle = 'rgba(220, 228, 255, 0.78)';
          ctx.font = '11px system-ui, -apple-system, sans-serif';
          ctx.fillText(`${p.date_label || ''} · ${p.mood.label}`, p.x, p.y + p.radius + 18);
        }
      }

      // 迷你像素探测器
      ctx.save();
      ctx.translate(probe.x, probe.y);
      ctx.rotate(probe.angle + Math.PI / 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-4, -8, 8, 12);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-2, -6, 4, 4);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-6, 2, 3, 4);
      ctx.fillRect(3, 2, 3, 4);
      if (keys.has('w') || keys.has('a') || keys.has('s') || keys.has('d')) {
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(-2, 5 + (tick % 4), 4, 5);
      }
      ctx.restore();

      if (probeNearest) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(probe.x - 74, probe.y - 42, 148, 22);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '11px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`按 Space 着陆：${(probeNearest.title || '').slice(0, 10)}`, probe.x, probe.y - 27);
      }

      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [planetsSeed]);

  const nudgeProbe = (dx, dy) => {
    stateRef.current.probe.vx += dx * 1.4;
    stateRef.current.probe.vy += dy * 1.4;
  };

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', background: '#070912', color: '#f8fafc' }}>
      <canvas ref={canvasRef} style={{ display: 'block', cursor: hoveredPlanet ? 'pointer' : 'grab' }} />

      {/* 顶部 HUD */}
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
        <div style={{ pointerEvents: 'auto', background: 'rgba(13, 18, 34, 0.72)', backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, padding: '10px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600 }}>
            <Sparkles size={15} color="#f5b942" />
            <span>个人情绪宇宙 · Memory Galaxy</span>
          </div>
          <div style={{ fontSize: 11, color: 'rgba(226,232,240,0.72)', marginTop: 4 }}>
            {loading ? '正在装载星球...' : `${entries.length} 颗星球 · 探测器 (${probeCoords.x}, ${probeCoords.y}) · WASD 飞行 · Space 着陆`}
          </div>
        </div>

        <div style={{ pointerEvents: 'auto', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setPointerMode((m) => (m === 'repel' ? 'attract' : 'repel'))}
            style={{ background: 'rgba(13,18,34,0.78)', color: '#e2e8f0', border: '1px solid rgba(255,255,255,0.16)', borderRadius: 10, padding: '8px 12px', fontSize: 12, cursor: 'pointer' }}
          >
            鼠标力场：{pointerMode === 'repel' ? '排斥拨动' : '引力聚拢'}
          </button>
          <button
            type="button"
            onClick={() => {
              stateRef.current.probe = { x: 0, y: 120, vx: 0, vy: 0, angle: -Math.PI / 2 };
            }}
            style={{ background: 'rgba(13,18,34,0.78)', color: '#e2e8f0', border: '1px solid rgba(255,255,255,0.16)', borderRadius: 10, padding: '8px 10px', fontSize: 12, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            <RotateCcw size={13} /> 复位
          </button>
          {onExitToHome ? (
            <button
              type="button"
              onClick={onExitToHome}
              style={{ background: '#f5b942', color: '#14192b', border: 'none', borderRadius: 10, padding: '8px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Compass size={14} /> 进入普通列表视图
            </button>
          ) : (
            <Link
              to="/"
              style={{ background: '#f5b942', color: '#14192b', borderRadius: 10, padding: '8px 14px', fontSize: 12, fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Compass size={14} /> 返回普通列表视图
            </Link>
          )}
        </div>
      </div>

      {/* 情绪图例 + 移动端虚拟摇杆 */}
      <div style={{ position: 'fixed', bottom: 18, left: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => nudgeProbe(0, -1)} style={{ width: 34, height: 34, borderRadius: 8, background: 'rgba(15,23,42,0.8)', color: '#fff', border: '1px solid rgba(255,255,255,0.18)' }}>W</button>
          <button type="button" onClick={() => nudgeProbe(-1, 0)} style={{ width: 34, height: 34, borderRadius: 8, background: 'rgba(15,23,42,0.8)', color: '#fff', border: '1px solid rgba(255,255,255,0.18)' }}>A</button>
          <button type="button" onClick={() => nudgeProbe(0, 1)} style={{ width: 34, height: 34, borderRadius: 8, background: 'rgba(15,23,42,0.8)', color: '#fff', border: '1px solid rgba(255,255,255,0.18)' }}>S</button>
          <button type="button" onClick={() => nudgeProbe(1, 0)} style={{ width: 34, height: 34, borderRadius: 8, background: 'rgba(15,23,42,0.8)', color: '#fff', border: '1px solid rgba(255,255,255,0.18)' }}>D</button>
        </div>
        <div style={{ display: 'flex', gap: 10, background: 'rgba(13,18,34,0.72)', padding: '7px 12px', borderRadius: 10, fontSize: 11, border: '1px solid rgba(255,255,255,0.1)' }}>
          {MOOD_PALETTE.map((m) => (
            <span key={m.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <i style={{ width: 8, height: 8, borderRadius: '50%', background: m.color, display: 'inline-block' }} />
              {m.label}
            </span>
          ))}
        </div>
      </div>

      {/* 着陆阅读卡片 */}
      {landedEntry && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(4, 6, 13, 0.65)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            zIndex: 40,
          }}
          onClick={() => setLandedEntry(null)}
        >
          <article
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(640px, 100%)',
              maxHeight: '80vh',
              overflowY: 'auto',
              background: '#FAF7F2',
              color: '#2F261F',
              borderRadius: 16,
              padding: 24,
              boxShadow: '0 24px 80px rgba(0,0,0,0.55)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div>
                <div style={{ fontSize: 12, color: '#8A7E72' }}>
                  {landedEntry.date_label || ''} · 情绪：{landedEntry.mood?.label || '平静'}
                </div>
                <h2 style={{ margin: '6px 0 0', fontSize: 22 }}>{landedEntry.title || '未命名日记'}</h2>
              </div>
              <button
                type="button"
                onClick={() => setLandedEntry(null)}
                aria-label="关闭阅读卡片"
                style={{ background: 'transparent', border: '1px solid #DDD3C5', borderRadius: 8, padding: 6, cursor: 'pointer', color: '#3E3328' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ marginTop: 16, lineHeight: 1.75, fontSize: 15 }}>
              <BodyBlocks text={landedEntry.body || landedEntry.excerpt || ''} />
            </div>

            <div style={{ marginTop: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <Link
                to={`/post/${entryKey(landedEntry)}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#4A3728', fontWeight: 600, fontSize: 13 }}
              >
                打开独立文章页 <ArrowUpRight size={15} />
              </Link>
              <button
                type="button"
                onClick={() => setLandedEntry(null)}
                style={{ background: '#4A3728', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 14px', fontSize: 13, cursor: 'pointer' }}
              >
                继续飞行（Esc）
              </button>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
