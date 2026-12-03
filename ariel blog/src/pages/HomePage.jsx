import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SectionBlock from '../components/sections/SectionBlock';
import FeaturedCarousel from '../components/home/FeaturedCarousel';
import { useSite } from '../context/SiteContext';
import { usePageMeta } from '../hooks/usePageMeta';

/**
 * 全屏交互文字背景：
 * 1. 使用首屏大标题(tagline)与首屏说明(deck)拆分的字词/字符
 * 2. 大小错落、全屏渲染
 * 3. 未点击时随意自然漂浮流动
 * 4. 点击时激起水波纹将周围文字推散并弹性回弹
 */
function FullscreenRippleWordsBg({ titleText, deckText }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const combined = `${titleText || '不被定义的自己'} ${deckText || '只记录自己与世界相接的样子'}`.trim();
    // 优先按空格/标点拆词，若无空格或词太长则拆分为短语/单字，保证错落丰富
    const rawTokens = combined
      .split(/[\s,，。！？、；：·|\\/—-]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const tokens = [];
    rawTokens.forEach((word) => {
      if (word.length <= 4) {
        tokens.push(word);
      } else {
        // 长句拆成 2~3 字的小片段，错落更有层次
        for (let i = 0; i < word.length; i += 2) {
          tokens.push(word.slice(i, i + 2));
        }
      }
    });
    if (tokens.length === 0) {
      tokens.push('不被定义', '自己', '记录', '世界');
    }

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let items = [];
    let ripples = [];
    let animId = null;

    const getFillColor = () => {
      const computed = getComputedStyle(document.body).color;
      return computed || 'rgb(58, 46, 38)';
    };
    const baseColor = getFillColor();

    const createItems = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(rect.width, window.innerWidth);
      height = Math.max(rect.height, window.innerHeight);

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 根据屏幕面积生成错落分布的文字节点（大中小字号错落）
      const area = width * height;
      const count = Math.min(68, Math.max(24, Math.floor(area / 28000)));
      const sizePool = width < 640 ? [20, 26, 34, 42] : [26, 36, 48, 62, 74];

      items = Array.from({ length: count }, (_, idx) => {
        const text = tokens[idx % tokens.length];
        // 让一部分文字更大，形成明显的大小错落感
        const sizeWeight = (idx * 7 + 3) % sizePool.length;
        const baseSize = sizePool[sizeWeight];
        const homeX = ((idx * 137 + 53) % 100) / 100 * width;
        const homeY = ((idx * 211 + 89) % 100) / 100 * height;

        // 随意流动的漂移参数
        const angle = ((idx * 1.17) % (Math.PI * 2));
        const speed = 0.28 + ((idx * 19) % 10) * 0.035;

        return {
          text,
          baseSize,
          x: homeX,
          y: homeY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          wanderAngle: angle,
          wanderSpeed: speed,
          rotation: (((idx % 5) - 2) * 3 * Math.PI) / 180,
          vRot: 0,
          baseAlpha: 0.055 + ((idx % 4) * 0.015),
          pulseOffset: idx * 0.9
        };
      });
    };

    createItems();

    const handleClick = (e) => {
      const rect = canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      ripples.push({
        x: cx,
        y: cy,
        radius: 12,
        maxRadius: Math.max(width, height) * 0.55,
        strength: 18
      });
      if (ripples.length > 8) ripples.shift();
    };

    window.addEventListener('click', handleClick);
    window.addEventListener('resize', createItems);

    let tick = 0;

    const render = () => {
      tick += 0.016;
      ctx.clearRect(0, 0, width, height);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = baseColor;

      // 更新水波纹扩散环
      for (let r = ripples.length - 1; r >= 0; r--) {
        ripples[r].radius += 8.5;
        ripples[r].strength *= 0.962;
        if (ripples[r].radius > ripples[r].maxRadius || ripples[r].strength < 0.25) {
          ripples.splice(r, 1);
        }
      }

      for (let i = 0; i < items.length; i++) {
        const it = items[i];

        // 平时随意自然游走：转向角缓慢变化，像在水中自由漂流
        it.wanderAngle += Math.sin(tick * 0.9 + it.pulseOffset) * 0.035;
        const desiredVx = Math.cos(it.wanderAngle) * it.wanderSpeed;
        const desiredVy = Math.sin(it.wanderAngle) * it.wanderSpeed;

        it.vx += (desiredVx - it.vx) * 0.04;
        it.vy += (desiredVy - it.vy) * 0.04;

        let rippleBoost = 0;

        // 点击激起的水波纹推开效果
        for (let r = 0; r < ripples.length; r++) {
          const rp = ripples[r];
          const dx = it.x - rp.x;
          const dy = it.y - rp.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const waveWidth = 95;
          const distToWave = Math.abs(dist - rp.radius);

          if (distToWave < waveWidth) {
            const factor = (1 - distToWave / waveWidth) * (rp.strength / 18);
            const push = factor * 2.4;
            it.vx += (dx / dist) * push;
            it.vy += (dy / dist) * push;
            it.vRot += ((dx * it.vy - dy * it.vx) > 0 ? 1 : -1) * factor * 0.0025;
            rippleBoost = Math.max(rippleBoost, factor);
          }
        }

        // 轻微阻尼，让水波纹推开后的高速慢慢平复回随意漂流
        it.vx *= 0.965;
        it.vy *= 0.965;
        it.vRot *= 0.92;

        it.x += it.vx;
        it.y += it.vy;
        it.rotation += it.vRot;

        // 屏幕边缘平滑环绕，保证全屏始终错落有字
        const margin = 120;
        if (it.x < -margin) it.x = width + margin;
        if (it.x > width + margin) it.x = -margin;
        if (it.y < -margin) it.y = height + margin;
        if (it.y > height + margin) it.y = -margin;

        const breath = Math.sin(tick * 1.4 + it.pulseOffset) * 0.012;
        const alpha = Math.min(0.36, Math.max(0.035, it.baseAlpha + breath + rippleBoost * 0.22));
        const fontSize = it.baseSize * (1 + rippleBoost * 0.14);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `600 ${fontSize.toFixed(0)}px "PingFang SC", "Noto Serif SC", system-ui, sans-serif`;
        ctx.translate(it.x, it.y);
        ctx.rotate(it.rotation);
        ctx.fillText(it.text, 0, 0);
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('click', handleClick);
      window.removeEventListener('resize', createItems);
    };
  }, [titleText, deckText]);

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 0,
        overflow: 'hidden'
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
    <>
      <FullscreenRippleWordsBg
        titleText={siteProfile.tagline}
        deckText={siteProfile.deck}
      />

      <div className="wrap" data-component="home-page" style={{ position: 'relative', zIndex: 1 }}>
        <section className="home-hero" data-component="hero-section">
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
    </>
  );
}
