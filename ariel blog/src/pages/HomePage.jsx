import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SectionBlock from '../components/sections/SectionBlock';
import FeaturedCarousel from '../components/home/FeaturedCarousel';
import { useSite } from '../context/SiteContext';
import { usePageMeta } from '../hooks/usePageMeta';

/** 交互式水波纹文字背景：鼠标滑过时周围字符像水波一样推开并弹性回弹（保留原有页面配色） */
function RippleTextBg({ profile }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const rawText = `${profile.latin || 'ARIELZENG'} · 不被定义的自己 · UNDEFINED · ARCHIVE · JOURNAL · NOTES · `;
    const chars = Array.from(rawText);

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles = [];
    let ripples = []; // 点击或快速划过时产生的扩散波纹环
    let animId = null;

    const pointer = {
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
      lastX: -9999,
      lastY: -9999,
      active: false
    };

    const buildGrid = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = rect.width;
      height = rect.height;

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      particles = [];
      const colGap = width < 640 ? 34 : 44;
      const rowGap = width < 640 ? 38 : 48;
      const cols = Math.ceil(width / colGap) + 2;
      const rows = Math.ceil(height / rowGap) + 2;

      let idx = 0;
      for (let r = 0; r < rows; r++) {
        const offsetX = (r % 2) * (colGap * 0.5);
        for (let c = 0; c < cols; c++) {
          const baseX = c * colGap + offsetX - colGap * 0.5;
          const baseY = r * rowGap + rowGap * 0.35;
          particles.push({
            char: chars[idx % chars.length],
            baseX,
            baseY,
            x: baseX,
            y: baseY,
            vx: 0,
            vy: 0,
            phase: (r * 0.55 + c * 0.35) % (Math.PI * 2)
          });
          idx++;
        }
      }
    };

    buildGrid();

    const getFillColor = () => {
      const computed = getComputedStyle(document.body).color;
      return computed || 'rgb(58, 46, 38)';
    };
    const baseColor = getFillColor();

    const handlePointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const nx = clientX - rect.left;
      const ny = clientY - rect.top;

      if (pointer.active) {
        pointer.vx = nx - pointer.lastX;
        pointer.vy = ny - pointer.lastY;
        const speed = Math.hypot(pointer.vx, pointer.vy);
        // 鼠标滑动较快时自动激发一圈水波纹
        if (speed > 18 && ripples.length < 6) {
          ripples.push({ x: nx, y: ny, radius: 10, maxRadius: 240, strength: Math.min(speed * 0.25, 10) });
        }
      }

      pointer.x = nx;
      pointer.y = ny;
      pointer.lastX = nx;
      pointer.lastY = ny;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
      pointer.x = -9999;
      pointer.y = -9999;
      pointer.vx = 0;
      pointer.vy = 0;
    };

    const handleClick = (e) => {
      const rect = canvas.getBoundingClientRect();
      ripples.push({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        radius: 8,
        maxRadius: 320,
        strength: 14
      });
    };

    window.addEventListener('mousemove', handlePointerMove, { passive: true });
    window.addEventListener('touchmove', handlePointerMove, { passive: true });
    window.addEventListener('mouseout', handlePointerLeave);
    window.addEventListener('click', handleClick);
    window.addEventListener('resize', buildGrid);

    let time = 0;
    const influenceRadius = 155; // 鼠标周围水波推开的范围半径

    const render = () => {
      time += 0.02;
      ctx.clearRect(0, 0, width, height);

      // 更新扩散水波纹环
      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].radius += 5.5;
        ripples[i].strength *= 0.96;
        if (ripples[i].radius > ripples[i].maxRadius || ripples[i].strength < 0.2) {
          ripples.splice(i, 1);
        }
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = baseColor;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        // 平时极轻微的呼吸漂浮
        const idleX = Math.sin(time + p.phase) * 2.2;
        const idleY = Math.cos(time * 0.85 + p.phase) * 2.2;
        const targetX = p.baseX + idleX;
        const targetY = p.baseY + idleY;

        // 1. 鼠标直接推开排斥力
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        let boost = 0;

        if (dist < influenceRadius && dist > 0.01) {
          const force = Math.pow(1 - dist / influenceRadius, 2);
          const angle = Math.atan2(dy, dx);
          // 径向推开 + 顺着鼠标滑动方向的轻微水波拖曳
          p.vx += Math.cos(angle) * force * 4.2 + pointer.vx * force * 0.06;
          p.vy += Math.sin(angle) * force * 4.2 + pointer.vy * force * 0.06;
          boost = force;
        }

        // 2. 扩散水波纹环的波动推力
        for (let r = 0; r < ripples.length; r++) {
          const rp = ripples[r];
          const rdx = p.x - rp.x;
          const rdy = p.y - rp.y;
          const rdist = Math.hypot(rdx, rdy);
          const band = Math.abs(rdist - rp.radius);
          if (band < 36 && rdist > 0.01) {
            const wave = (1 - band / 36) * rp.strength * 0.35;
            p.vx += (rdx / rdist) * wave;
            p.vy += (rdy / rdist) * wave;
            boost = Math.max(boost, (1 - band / 36) * 0.6);
          }
        }

        // 弹簧拉力（回弹归位）与阻尼
        p.vx += (targetX - p.x) * 0.075;
        p.vy += (targetY - p.y) * 0.075;
        p.vx *= 0.82;
        p.vy *= 0.82;

        p.x += p.vx;
        p.y += p.vy;

        // 根据被水波扰动的程度，动态调整透明度和字号
        const displacement = Math.hypot(p.x - targetX, p.y - targetY);
        const energy = Math.min(1, displacement / 26 + boost * 0.6);
        const alpha = 0.075 + energy * 0.24; // 平时淡雅(0.075)，波纹散开处变清晰(最高0.315)
        const fontSize = (width < 640 ? 14 : 16) + energy * 5;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `600 ${fontSize.toFixed(1)}px system-ui, -apple-system, sans-serif`;
        ctx.translate(p.x, p.y);
        // 散开时带有轻微旋转水波感
        ctx.rotate((p.vx - p.vy) * 0.035);
        ctx.fillText(p.char, 0, 0);
        ctx.restore();
      }

      pointer.vx *= 0.8;
      pointer.vy *= 0.8;
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('touchmove', handlePointerMove);
      window.removeEventListener('mouseout', handlePointerLeave);
      window.removeEventListener('click', handleClick);
      window.removeEventListener('resize', buildGrid);
    };
  }, [profile.latin, profile.name]);

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: '-32px -50vw',
        pointerEvents: 'none',
        zIndex: 0,
        overflow: 'hidden',
        maskImage: 'linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)'
      }}
    >
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
    </div>
  );
}

export default function HomePage() {
  const { data, loading, error } = useSite();
  const siteProfile = (data && data.profile) || { name: '我的主页', tagline: '', deck: '' };

  usePageMeta(siteProfile.name, { description: siteProfile.deck });

  if (loading) {
    return (
      <div className="wrap" style={{ padding: '96px 0' }}>
        <p className="caption">正在读取内容…</p>
      </div>
    );
  }

  return (
    <div className="wrap" data-component="home-page">
      <section
        className="home-hero"
        data-component="hero-section"
        style={{ position: 'relative' }}
      >
        <RippleTextBg profile={siteProfile} />

        <div style={{ position: 'relative', zIndex: 1 }}>
          <p className="eyebrow">{siteProfile.location || 'Personal site'}</p>
          <h1 className="display hero-title">{siteProfile.tagline || '这里是我的主页'}</h1>
          {siteProfile.deck && <p className="deck hero-deck">{siteProfile.deck}</p>}
          <div className="hero-actions">
            <a href="#blocks" className="btn btn-primary">
              看我在做什么
              <ArrowUpRight size={16} strokeWidth={1.5} />
            </a>
            <Link to="/access" className="btn btn-quiet">
              站长登录
            </Link>
          </div>
          {data && data.isDemo && (
            <p className="demo-note">
              当前显示的是示例排版。站长登录后在后台点「生成默认板块」，这里就会换成你自己的内容。
            </p>
          )}
          {error && <p className="field-error">读取数据库失败：{error}（当前显示示例排版）</p>}
        </div>
      </section>

      <FeaturedCarousel
        items={(data ? data.sections : []).flatMap((section) =>
          (section.entries || []).filter((entry) => entry.featured)
        )}
      />

      <div className="blocks" id="blocks">
        {(data ? data.sections : []).map((section) => (
          <SectionBlock key={section.id} section={section} />
        ))}
      </div>

      {data && data.socials && data.socials.length > 0 && (
        <section className="block" data-component="social-block">
          <div className="section-head">
            <div>
              <p className="eyebrow">Elsewhere</p>
              <h2 className="h3" style={{ marginTop: 8 }}>
                其他入口
              </h2>
            </div>
          </div>
          <div className="social-list">
            {data.socials.map((item) =>
              item.url ? (
                <a
                  key={item.id}
                  className="social-row"
                  href={item.url}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  <span className="social-name">{item.platform}</span>
                  <span className="social-note">{item.note}</span>
                </a>
              ) : (
                <div key={item.id} className="social-row">
                  <span className="social-name">{item.platform}</span>
                  <span className="social-note">{item.note || '待填链接'}</span>
                </div>
              )
            )}
          </div>
        </section>
      )}
    </div>
  );
}
