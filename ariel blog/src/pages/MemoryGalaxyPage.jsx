import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, BookOpen, Orbit, X, ZoomIn, ZoomOut } from 'lucide-react';
import { entryKey, fetchPublicEntries } from '../lib/data';

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const hash = (s = '') => {
  let h = 2166136261;
  for (let i = 0; i < String(s).length; i += 1) {
    h ^= String(s).charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
const rand = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const PALETTES = [
  { key: 'bright', label: '明亮', color: '#ff9fc9', light: '#ffe8f2', deep: '#3b1631', words: ['开心', '快乐', '高兴', '幸福', '惊喜', '兴奋', '喜欢', '爱', 'bright', 'joy', 'happy'], tint: 'rgba(255,132,188,.18)' },
  { key: 'calm', label: '平静', color: '#78d9bd', light: '#dcfff3', deep: '#0e2c33', words: ['平静', '安静', '散步', '温柔', '治愈', '生活', '日常', '自然', 'calm', 'quiet'], tint: 'rgba(92,216,184,.16)' },
  { key: 'low', label: '低潮', color: '#779dff', light: '#e1eaff', deep: '#121d3d', words: ['难过', '失落', '孤独', '忧郁', '遗憾', '疲惫', '焦虑', '伤心', 'sad', 'blue'], tint: 'rgba(104,142,255,.18)' },
  { key: 'edge', label: '有棱角', color: '#b18aff', light: '#efe5ff', deep: '#24143d', words: ['生气', '愤怒', '吐槽', '烦', '崩溃', '不满', '反思', '争论', 'angry'], tint: 'rgba(177,138,255,.17)' },
];

const OBJECTS = [
  { words: ['花', '花朵', '玫瑰', '樱花', '植物'], icon: '🌸', name: '花朵' },
  { words: ['树', '森林', '树林', '草地', '草原'], icon: '🌳', name: '树木与草地' },
  { words: ['云', '天空', '天气'], icon: '☁️', name: '云朵与天空' },
  { words: ['海', '海边', '海洋', '湖', '河'], icon: '🌊', name: '水域' },
  { words: ['猫', '狗', '小狗', '小猫', '宠物'], icon: '🐈', name: '动物' },
  { words: ['蛋糕', '甜点', '面包', '咖啡', '奶茶', '吃', '美食', '火锅', '饭'], icon: '🍰', name: '食物与日常' },
  { words: ['朋友', '同学', '家人', '妈妈', '爸爸', '人', '我们'], icon: '🧑‍🤝‍🧑', name: '重要的人' },
  { words: ['山', '爬山', '旅行', '远方'], icon: '⛰️', name: '山峦' },
  { words: ['雨', '下雨', '雨天', '雪', '冬天'], icon: '🌧️', name: '天气' },
  { words: ['书', '阅读', '写作', '文字'], icon: '📖', name: '书与文字' },
  { words: ['音乐', '歌', '演唱会'], icon: '🎵', name: '音乐' },
  { words: ['太阳', '阳光', '日出', '日落'], icon: '☀️', name: '阳光' },
];

function getText(e) {
  return `${e.title || ''} ${e.tag || ''} ${e.excerpt || ''} ${e.body || ''}`;
}

function moodOf(e) {
  const t = getText(e).toLowerCase();
  const scores = PALETTES.map((p) => ({
    palette: p,
    score: p.words.reduce((acc, w) => acc + (t.includes(w) ? 1 : 0), 0),
  }));
  scores.sort((a, b) => b.score - a.score);
  return scores[0]?.score > 0 ? scores[0].palette : PALETTES[1];
}

function objectsOf(e) {
  const t = getText(e).toLowerCase();
  const found = OBJECTS.filter((o) => o.words.some((w) => t.includes(w)));
  return found.length ? found.slice(0, 7) : [{ icon: '✦', name: '未命名的风景' }];
}

function dateOf(e) {
  if (e.date_label) return e.date_label;
  if (e.created_at) return new Date(e.created_at).toLocaleDateString('zh-CN');
  return '一段记忆';
}

function seedPlanet(e, i) {
  const h = hash(e.id || e.slug || e.title || i);
  const angle = rand(h + 7) * Math.PI * 2;
  const radius = 55 + Math.sqrt(rand(h + 13)) * 285;
  const clusterPull = 0.72 + rand(h + 19) * 0.56;
  return {
    ...e,
    mood: moodOf(e),
    objects: objectsOf(e),
    x: Math.cos(angle) * radius * clusterPull,
    y: Math.sin(angle) * radius * 0.72 * clusterPull,
    r: 29 + rand(h + 23) * 17,
    spin: rand(h + 29) * Math.PI * 2,
    speed: 0.14 + rand(h + 31) * 0.18,
    tilt: (rand(h + 37) - 0.5) * 0.55,
    seed: h,
  };
}

/** 离屏预渲染细腻云气层（无硬边折线与椭圆拼图） */
function buildNebulaDeposit(planets) {
  if (!planets.length) return null;
  const size = 1600;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  ctx.save();
  ctx.translate(size / 2, size / 2);

  ctx.globalCompositeOperation = 'lighter';
  planets.forEach((p, idx) => {
    const layers = 3;
    for (let l = 0; l < layers; l += 1) {
      const a = rand(p.seed + l * 19 + idx) * Math.PI * 2;
      const dist = (l * 0.55) * p.r;
      const cx = p.x + Math.cos(a) * dist;
      const cy = p.y + Math.sin(a) * dist * 0.75;
      const rad = 85 + p.r * (2.2 + l * 0.85);
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      g.addColorStop(0, p.mood.tint);
      g.addColorStop(0.48, 'rgba(62, 118, 210, 0.045)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 暗尘丝带，制造深空纵深
  ctx.globalCompositeOperation = 'source-over';
  planets.forEach((p, idx) => {
    if (idx % 2 !== 0) return;
    const g = ctx.createRadialGradient(p.x - 14, p.y + 8, 2, p.x - 14, p.y + 8, p.r * 2.6);
    g.addColorStop(0, 'rgba(2, 5, 13, 0.14)');
    g.addColorStop(1, 'rgba(2, 5, 13, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x - 14, p.y + 8, p.r * 2.6, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
  return off;
}

const CSS = `
.universe{position:relative;height:100svh;min-height:620px;overflow:hidden;background:radial-gradient(ellipse at 50% 46%,#0d203a 0%,#050d1b 52%,#02050e 100%);color:#eaf2ff;font-family:var(--sans,Arial,sans-serif)}
.universe canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:default}.universe canvas:active{cursor:grabbing}
.u-head{position:absolute;z-index:2;top:0;left:0;right:0;padding:24px clamp(20px,4vw,54px);display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;pointer-events:none}.u-head>*{pointer-events:auto}.u-kicker{font:10px monospace;letter-spacing:.2em;color:#8caed5}.u-title{font:400 clamp(26px,3vw,38px)/1.2 Georgia,serif;margin:8px 0 5px;color:#f0f6ff}.u-sub{font-size:12px;color:#91a7c2;margin:0}
.u-switch{display:inline-flex;border:1px solid #29405d;background:#081528d9;border-radius:999px;padding:3px}
.u-switch button{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;color:#9cb5d6;padding:7px 12px;border-radius:999px;font-size:12px;cursor:pointer}
.u-switch button.is-active{background:#183152;color:#eef6ff;font-weight:600}
.u-filters{position:absolute;z-index:2;left:clamp(20px,4vw,54px);bottom:54px;display:flex;gap:6px;flex-wrap:wrap}
.u-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;border:1px solid #263d5a;background:#081528c4;color:#c9d9ec;font-size:11px;cursor:pointer}
.u-chip.is-active{border-color:#8ec5ff;color:#fff;background:#152c4a}
.u-chip i{width:7px;height:7px;border-radius:50%}
.u-count{position:absolute;z-index:2;left:clamp(20px,4vw,54px);bottom:24px;color:#7892b2;font:11px monospace;letter-spacing:.1em}
.u-zoom{position:absolute;z-index:2;right:24px;bottom:24px;display:flex;gap:6px;align-items:center}.u-zoom button{width:38px;height:38px;display:grid;place-items:center;background:#081528d9;border:1px solid #29405d;color:#dceaff;cursor:pointer}.u-zoom span{font:10px monospace;color:#91a7c2;min-width:38px;text-align:center}
.u-panel-wrap{position:absolute;z-index:5;inset:0;display:flex;background:#02061180;backdrop-filter:blur(5px)}.u-panel{width:min(430px,100%);height:100%;overflow:auto;padding:30px clamp(22px,4vw,42px);background:linear-gradient(155deg,#0c1d34f5,#050d1bf7);border-right:1px solid #29415d;box-shadow:20px 0 80px #0008}.u-panel-top{display:flex;justify-content:space-between;align-items:center;color:#88a6ca;font:10px monospace;letter-spacing:.16em}.u-panel-top button{background:transparent;border:1px solid #29415d;color:#dceaff;width:36px;height:36px;cursor:pointer}.u-planet-preview{height:205px;display:grid;place-items:center;margin:20px 0 14px;position:relative}.u-planet-preview:before{content:'';position:absolute;width:190px;height:190px;border-radius:50%;background:var(--mood-glow);filter:blur(32px)}.u-planet-preview canvas{position:relative;width:190px;height:190px}.u-mood{font:10px monospace;letter-spacing:.16em;color:var(--mood)}.u-panel h2{font:400 28px/1.35 Georgia,serif;color:#f0f6ff;margin:12px 0}.u-date{font:11px monospace;color:#7892b2}.u-excerpt{font:16px/1.9 Georgia,serif;color:#c0d0e5;white-space:pre-wrap;margin:24px 0}.u-objects{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 24px}.u-object{padding:7px 10px;border:1px solid #29415d;border-radius:20px;color:#c9d9ec;font-size:12px}.u-read{display:inline-flex;gap:9px;align-items:center;background:#d7eaff;color:#071326;padding:12px 16px;text-decoration:none;font-size:13px}.u-empty{position:absolute;inset:0;display:grid;place-items:center;text-align:center;color:#9bb1cc;pointer-events:none}.u-empty strong{display:block;font:26px Georgia,serif;color:#e5efff;margin-bottom:10px}.u-empty p{font-size:12px;line-height:1.8;max-width:300px}
@media(max-width:640px){.universe{min-height:560px}.u-head{padding:18px}.u-sub{max-width:220px;line-height:1.6}.u-filters{bottom:48px;left:18px}.u-count{left:18px;bottom:18px}.u-zoom{right:16px;bottom:16px}.u-panel{width:100%;border-right:0}.u-planet-preview{height:180px}}
`;

function paintPlanet(ctx, x, y, radius, mood, objects, spin, selected = false, dimmed = false, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = dimmed ? 0.24 : 1;

  // 1. 大气层外围散射（无硬边描边）
  const atmo = ctx.createRadialGradient(0, 0, radius * 0.72, 0, 0, radius * 2.35);
  atmo.addColorStop(0, `${mood.color}44`);
  atmo.addColorStop(0.5, `${mood.color}14`);
  atmo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = atmo;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 2.35, 0, Math.PI * 2);
  ctx.fill();

  // 2. 球体内部流体云带（替代拼图式椭圆）
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();

  const base = ctx.createRadialGradient(-radius * 0.35, -radius * 0.38, radius * 0.08, 0, 0, radius * 1.15);
  base.addColorStop(0, mood.light);
  base.addColorStop(0.45, mood.color);
  base.addColorStop(1, mood.deep);
  ctx.fillStyle = base;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

  ctx.save();
  ctx.rotate(tilt);
  for (let band = -2; band <= 2; band += 1) {
    const by = band * radius * 0.24 + Math.sin(spin * 1.4 + band) * radius * 0.05;
    const bandGrad = ctx.createLinearGradient(-radius, by, radius, by);
    bandGrad.addColorStop(0, 'rgba(255,255,255,0)');
    bandGrad.addColorStop(0.35, band % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(6,12,28,0.22)');
    bandGrad.addColorStop(0.75, 'rgba(255,255,255,0.08)');
    bandGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = bandGrad;
    ctx.beginPath();
    ctx.moveTo(-radius, by);
    for (let sx = -radius; sx <= radius; sx += radius * 0.25) {
      const wave = Math.sin(sx * 0.045 + spin * 2.1 + band * 1.7) * (radius * 0.075);
      ctx.lineTo(sx, by + wave);
    }
    ctx.lineTo(radius, by + radius * 0.22);
    ctx.lineTo(-radius, by + radius * 0.22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 3. 极微弱星标光点（代表意象，不贴大号 emoji 破坏质感）
  const moteCount = Math.min(objects.length, 4);
  for (let i = 0; i < moteCount; i += 1) {
    const a = spin * 0.9 + (i * Math.PI * 2) / moteCount;
    const dist = radius * (0.28 + (i % 2) * 0.22);
    const mx = Math.cos(a) * dist;
    const my = Math.sin(a) * dist * 0.65;
    const mg = ctx.createRadialGradient(mx, my, 0, mx, my, radius * 0.24);
    mg.addColorStop(0, 'rgba(255,255,255,0.55)');
    mg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. 3D 球面明暗终止线与高光
  const shade = ctx.createRadialGradient(-radius * 0.42, -radius * 0.42, radius * 0.05, radius * 0.18, radius * 0.18, radius * 1.28);
  shade.addColorStop(0, 'rgba(255,255,255,0.34)');
  shade.addColorStop(0.45, 'rgba(255,255,255,0.02)');
  shade.addColorStop(0.82, 'rgba(2,6,18,0.56)');
  shade.addColorStop(1, 'rgba(1,3,10,0.92)');
  ctx.fillStyle = shade;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();

  // 5. 仅在选中时显示细腻光环
  if (selected) {
    ctx.strokeStyle = 'rgba(230, 244, 255, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 3.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export default function MemoryGalaxyPage({ onExitToHome }) {
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const previewRef = useRef(null);
  const frameRef = useRef(0);
  const camera = useRef({ x: 0, y: 0, zoom: 1, targetZoom: 1 });
  const drag = useRef(null);

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [moodFilter, setMoodFilter] = useState('all');
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let alive = true;
    fetchPublicEntries()
      .then((data) => {
        if (alive) setEntries(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (alive) setError(err?.message || '读取公开文章失败');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const planets = useMemo(() => entries.map(seedPlanet), [entries]);
  const selectedPlanet = selected
    ? planets.find((p) => String(p.id ?? p.slug ?? p.title) === String(selected))
    : null;

  const drawPreview = useCallback(() => {
    const c = previewRef.current;
    if (!c || !selectedPlanet) return;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 190, 190);
    paintPlanet(ctx, 95, 95, 66, selectedPlanet.mood, selectedPlanet.objects, performance.now() * 0.00025, true, false, selectedPlanet.tilt);
  }, [selectedPlanet]);

  useEffect(() => {
    let raf = 0;
    const animate = () => {
      drawPreview();
      raf = requestAnimationFrame(animate);
    };
    if (selectedPlanet) raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [drawPreview, selectedPlanet]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let last = 0;
    let elapsed = 0;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const bgStars = Array.from({ length: 180 }, (_, i) => ({
      nx: rand(i + 501),
      ny: rand(i + 901),
      alpha: 0.05 + rand(i + 1301) * 0.18,
      r: 0.35 + rand(i + 1701) * 0.95,
      phase: rand(i + 2101) * Math.PI * 2,
    }));
    const deposit = buildNebulaDeposit(planets);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const onDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      drag.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, cx: camera.current.x, cy: camera.current.y, moved: false };
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
    };

    const onMove = (e) => {
      const d = drag.current;
      if (!d || d.pointerId !== e.pointerId) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (Math.hypot(dx, dy) > 7) d.moved = true;
      if (d.moved) {
        camera.current.x = d.cx - dx / camera.current.zoom;
        camera.current.y = d.cy - dy / camera.current.zoom;
      }
    };

    const onUp = (e) => {
      const d = drag.current;
      if (!d || d.pointerId !== e.pointerId) return;
      drag.current = null;
      if (d.moved) return;
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const cam = camera.current;
      let best = null;
      let bestDistance = Infinity;
      planets.forEach((p) => {
        if (moodFilter !== 'all' && p.mood.key !== moodFilter) return;
        const px = (p.x - cam.x) * cam.zoom + w / 2;
        const py = (p.y - cam.y) * cam.zoom + h / 2;
        const hitRadius = Math.max(p.r * cam.zoom + 15, 34);
        const distance = Math.hypot(sx - px, sy - py);
        if (distance <= hitRadius && distance < bestDistance) {
          best = p;
          bestDistance = distance;
        }
      });
      if (best) setSelected(String(best.id ?? best.slug ?? best.title));
    };

    const onCancel = (e) => {
      if (drag.current?.pointerId === e.pointerId) drag.current = null;
    };

    const onWheel = (e) => {
      e.preventDefault();
      camera.current.targetZoom = clamp(camera.current.targetZoom * (e.deltaY > 0 ? 0.9 : 1.1), 0.45, 2.5);
      setZoom(Number(camera.current.targetZoom.toFixed(2)));
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    const render = (ts) => {
      if (last) elapsed = Math.min((ts - last) / 1000, 0.04);
      last = ts;
      if (!reduced) frameRef.current += elapsed;
      const t = frameRef.current;

      ctx.clearRect(0, 0, w, h);
      const cam = camera.current;
      cam.zoom += (cam.targetZoom - cam.zoom) * 0.12;

      for (const s of bgStars) {
        const tw = 0.72 + Math.sin(t * 1.1 + s.phase) * 0.28;
        ctx.fillStyle = `rgba(175,206,242,${(s.alpha * tw).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.nx * w, s.ny * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (deposit) {
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.scale(cam.zoom, cam.zoom);
        ctx.translate(-cam.x, -cam.y);
        ctx.globalAlpha = clamp(0.28 + planets.length / 24, 0.28, 0.96);
        ctx.drawImage(deposit, -deposit.width / 2, -deposit.height / 2);
        ctx.restore();
      }

      planets.forEach((p) => {
        const driftX = Math.sin(t * 0.28 + p.phase) * 3.5;
        const driftY = Math.cos(t * 0.22 + p.phase) * 2.5;
        const x = (p.x + driftX - cam.x) * cam.zoom + w / 2;
        const y = (p.y + driftY - cam.y) * cam.zoom + h / 2;
        const r = p.r * cam.zoom;
        if (x < -r * 3 || x > w + r * 3 || y < -r * 3 || y > h + r * 3) return;
        const dimmed = moodFilter !== 'all' && p.mood.key !== moodFilter;
        paintPlanet(ctx, x, y, r, p.mood, p.objects, t * p.speed + p.spin, String(p.id ?? p.slug ?? p.title) === selected, dimmed, p.tilt);
      });

      frameId = requestAnimationFrame(render);
    };

    let frameId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [planets, selected, moodFilter]);

  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const goList = () => {
    try {
      sessionStorage.setItem('memory_galaxy_dismissed', '1');
    } catch {}
    if (onExitToHome) onExitToHome();
    else navigate('/');
  };

  const visibleDate = selectedPlanet ? dateOf(selectedPlanet) : '';

  return (
    <>
      <style>{CSS}</style>
      <main className="universe">
        <canvas ref={canvasRef} aria-label="可点击探索的记忆星球宇宙" />

        <header className="u-head">
          <div>
            <div className="u-kicker">THE UNIVERSE WITHIN</div>
            <h1 className="u-title">内心宇宙</h1>
            <p className="u-sub">每一段记忆，都有自己的星球。</p>
          </div>
          <div className="u-switch" role="group" aria-label="视图切换">
            <button type="button" className="is-active">
              <Orbit size={14} /> 内心宇宙
            </button>
            <button type="button" onClick={goList}>
              <ArrowLeft size={14} /> 返回 Blog
            </button>
          </div>
        </header>

        <div className="u-filters">
          <button type="button" className={`u-chip ${moodFilter === 'all' ? 'is-active' : ''}`} onClick={() => setMoodFilter('all')}>
            全部
          </button>
          {PALETTES.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`u-chip ${moodFilter === p.key ? 'is-active' : ''}`}
              onClick={() => setMoodFilter((prev) => (prev === p.key ? 'all' : p.key))}
            >
              <i style={{ background: p.color }} />
              {p.label}
            </button>
          ))}
        </div>

        <div className="u-count">{planets.length} MEMORY PLANETS · DRAG TO EXPLORE</div>

        <div className="u-zoom">
          <button
            aria-label="缩小"
            onClick={() => {
              camera.current.targetZoom = clamp(camera.current.targetZoom * 0.82, 0.45, 2.5);
              setZoom(Number(camera.current.targetZoom.toFixed(2)));
            }}
          >
            <ZoomOut size={16} />
          </button>
          <span>{Math.round(zoom * 100)}%</span>
          <button
            aria-label="放大"
            onClick={() => {
              camera.current.targetZoom = clamp(camera.current.targetZoom * 1.2, 0.45, 2.5);
              setZoom(Number(camera.current.targetZoom.toFixed(2)));
            }}
          >
            <ZoomIn size={16} />
          </button>
        </div>

        {planets.length === 0 && !loading && !error && (
          <div className="u-empty">
            <div>
              <strong>你的第一颗记忆星球，正在等待诞生。</strong>
              <p>
                当你发布公开文章，它就会来到这里。
                <br />
                每一颗星球，都来自真实发生过的故事。
              </p>
            </div>
          </div>
        )}
        {loading && <div className="u-empty"><div><strong>正在整理记忆……</strong></div></div>}
        {error && <div className="u-empty"><div><strong>暂时无法读取记忆</strong><p>{error}</p></div></div>}

        {selectedPlanet && (
          <div className="u-panel-wrap" onClick={() => setSelected(null)}>
            <aside className="u-panel" onClick={(e) => e.stopPropagation()}>
              <div className="u-panel-top">
                <span>MEMORY PLANET / {selectedPlanet.mood.label}</span>
                <button onClick={() => setSelected(null)} aria-label="关闭">
                  <X size={17} />
                </button>
              </div>
              <div className="u-planet-preview" style={{ '--mood-glow': selectedPlanet.mood.tint }}>
                <canvas ref={previewRef} width="190" height="190" />
              </div>
              <div className="u-mood" style={{ '--mood': selectedPlanet.mood.color, color: selectedPlanet.mood.color }}>
                ● {selectedPlanet.mood.label} · 情绪星球
              </div>
              <h2>{selectedPlanet.title || '未命名的记忆'}</h2>
              <div className="u-date">{visibleDate}</div>
              <div className="u-excerpt">
                {selectedPlanet.excerpt || String(selectedPlanet.body || '').replace(/<[^>]*>/g, ' ').slice(0, 520) || '这颗星球来自一段尚未写下摘要的记忆。'}
              </div>
              <div className="u-date">这颗星球上的元素</div>
              <div className="u-objects">
                {selectedPlanet.objects.map((o) => (
                  <span className="u-object" key={o.name}>
                    {o.icon} {o.name}
                  </span>
                ))}
              </div>
              <a
                className="u-read"
                href={`/post/${entryKey(selectedPlanet)}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/post/${entryKey(selectedPlanet)}`);
                }}
              >
                <BookOpen size={15} /> 阅读这段记忆 <ArrowUpRight size={14} />
              </a>
            </aside>
          </div>
        )}
      </main>
    </>
  );
}
