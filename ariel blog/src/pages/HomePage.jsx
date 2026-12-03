import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SectionBlock from '../components/sections/SectionBlock';
import FeaturedCarousel from '../components/home/FeaturedCarousel';
import { useSite } from '../context/SiteContext';
import { usePageMeta } from '../hooks/usePageMeta';

/**
 * 全屏高密度流动水波纹文字背景：
 * 1. 首屏大标题与说明完整呈现，字号大小错落，高密度铺满全屏无空洞
 * 2. 未悬停时：所有文字跟随流动轨道持续缓缓游走
 * 3. 鼠标滑动经过时（无需点击）：光标周围文字瞬间如水波纹般向四周弹开、荡漾，移开后立刻弹性回复归位
 */
function FullscreenRippleRiverBg({ titleText, deckText }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const mainTitle = (titleText || '不被定义的自己').trim();
    const subDeck = (deckText || '只记录自己与世界相接的样子').trim();

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let rowsData = [];
    let animId = null;

    const pointer = {
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
      lastX: null,
      lastY: null,
      active: false
    };

    const getFillColor = () => {
      const computed = getComputedStyle(document.body).color;
      return computed || 'rgb(58, 46, 38)';
    };
    const baseColor = getFillColor();

    const buildScene = () => {
      width = window.innerWidth;
      height = window.innerHeight;

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 紧凑行高，保证整屏高密度铺满，绝不留大块空白
      const rowStep = width < 640 ? 40 : 48;
      const rowCount = Math.ceil(height / rowStep) + 2;
      const sizeOptions = width < 640 ? [16, 22, 28, 34] : [20, 28, 38, 48];

      rowsData = [];

      for (let r = 0; r < rowCount; r++) {
        const y = r * rowStep + rowStep * 0.4;
        const fontSize = sizeOptions[(r * 3 + (r % 2)) % sizeOptions.length];
        const direction = r % 2 === 0 ? 1 : -1;
        const speed = (0.35 + (r % 4) * 0.14) * direction;
        const baseAlpha = 0.065 + (r % 3) * 0.022;

        // 每一行交替排列完整句子，确保看得清句子内容且紧密衔接
        const phrase = r % 2 === 0 ? `${mainTitle}   ·   ${subDeck}   ·   ` : `${subDeck}   ·   ${mainTitle}   ·   `;
        ctx.font = `600 ${fontSize}px "PingFang SC", "Noto Serif SC", "Microsoft YaHei", sans-serif`;

        // 将整行拆成按字符定位的节点，才能实现局部水波纹弹开与回弹
        const chars = Array.from(phrase);
        const charWidths = chars.map((ch) => Math.max(ctx.measureText(ch).width, fontSize * 0.35));
        const unitWidth = charWidths.reduce((a, b) => a + b, 0);
        const repeatCount = Math.ceil((width + unitWidth * 2) / unitWidth);
        const totalSpan = unitWidth * repeatCount;

        const items = [];
        let cursorX = -unitWidth;
        for (let rep = 0; rep < repeatCount; rep++) {
          for (let c = 0; c < chars.length; c++) {
            const w = charWidths[c];
            items.push({
              char: chars[c],
              anchorX: cursorX + w * 0.5,
              anchorY: y,
              dx: 0, // 相对流动锚点的弹性偏移 X
              dy: 0, // 相对流动锚点的弹性偏移 Y
              vx: 0,
              vy: 0,
              rot: 0,
              vRot: 0
            });
            cursorX += w;
          }
        }

        rowsData.push({
          y,
          fontSize,
          speed,
          baseAlpha,
          totalSpan,
          items,
          phase: r * 0.7
        });
      }
    };

    buildScene();

    const handlePointerMove = (e) => {
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;

      if (pointer.lastX !== null && pointer.lastY !== null) {
        pointer.vx = clientX - pointer.lastX;
        pointer.vy = clientY - pointer.lastY;
      }
      pointer.x = clientX;
      pointer.y = clientY;
      pointer.lastX = clientX;
      pointer.lastY = clientY;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
      pointer.x = -9999;
      pointer.y = -9999;
      pointer.lastX = null;
      pointer.lastY = null;
      pointer.vx = 0;
      pointer.vy = 0;
    };

    window.addEventListener('mousemove', handlePointerMove, { passive: true });
    window.addEventListener('touchmove', handlePointerMove, { passive: true });
    window.addEventListener('mouseleave', handlePointerLeave);
    window.addEventListener('resize', buildScene);

    let time = 0;
    const rippleRadius = width < 640 ? 120 : 175; // 鼠标滑过时水波纹感应半径

    const render = () => {
      time += 0.025;
      ctx.clearRect(0, 0, width, height);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = baseColor;

      for (let r = 0; r < rowsData.length; r++) {
        const row = rowsData[r];
        ctx.font = `600 ${row.fontSize}px "PingFang SC", "Noto Serif SC", "Microsoft YaHei", sans-serif`;

        for (let i = 0; i < row.items.length; i++) {
          const item = row.items[i];

          // 1. 锚点持续横向流动（没人碰的时候，文字自己平滑游走）
          item.anchorX += row.speed;
          if (row.speed > 0 && item.anchorX > width + 180) {
            item.anchorX -= row.totalSpan;
          } else if (row.speed < 0 && item.anchorX < -180) {
            item.anchorX += row.totalSpan;
          }

          // 带一点水波起伏感的基础位置
          const waveY = Math.sin(time + item.anchorX * 0.012 + row.phase) * 3.5;
          const curX = item.anchorX + item.dx;
          const curY = item.anchorY + waveY + item.dy;

          let energy = 0;

          // 2. 鼠标只要滑动到这里，周围字符瞬间被水波力场弹开（无需点击）
          if (pointer.active) {
            const distX = curX - pointer.x;
            const distY = curY - pointer.y;
            const dist = Math.hypot(distX, distY) || 0.001;

            if (dist < rippleRadius) {
              const force = Math.pow(1 - dist / rippleRadius, 1.5);
              // 径向弹开 + 随鼠标滑动方向的波纹波动
              const repel = force * 9.5;
              item.vx += (distX / dist) * repel + pointer.vx * force * 0.14;
              item.vy += (distY / dist) * repel + pointer.vy * force * 0.14;
              item.vRot += ((distX * item.vy - distY * item.vx) >= 0 ? 1 : -1) * force * 0.012;
              energy = force;
            }
          }

          // 3. 弹簧回复力：鼠标移走后，弹开的字立刻像水面恢复平静一样回弹到流动轨道上
          const springK = 0.095; // 回弹刚度
          const damping = 0.78;  // 阻尼（带一点水波余震回弹感）
          item.vx += -item.dx * springK;
          item.vy += -item.dy * springK;
          item.vRot += -item.rot * 0.1;

          item.vx *= damping;
          item.vy *= damping;
          item.vRot *= 0.8;

          item.dx += item.vx;
          item.dy += item.vy;
          item.rot += item.vRot;

          // 屏幕外的字符跳过绘制，保证满屏高密度也丝滑流畅
          if (curX < -80 || curX > width + 80) continue;

          const displacement = Math.hypot(item.dx, item.dy);
          const activeRatio = Math.min(1, displacement / 42 + energy * 0.5);
          const alpha = row.baseAlpha + activeRatio * 0.28;
          const scale = 1 + activeRatio * 0.18;

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(curX, curY);
          ctx.rotate(item.rot);
          ctx.scale(scale, scale);
          ctx.fillText(item.char, 0, 0);
          ctx.restore();
        }
      }

      pointer.vx *= 0.7;
      pointer.vy *= 0.7;
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('touchmove', handlePointerMove);
      window.removeEventListener('mouseleave', handlePointerLeave);
      window.removeEventListener('resize', buildScene);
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
      <FullscreenRippleRiverBg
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
