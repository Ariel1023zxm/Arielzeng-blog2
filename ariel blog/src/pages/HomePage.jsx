import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SectionBlock from '../components/sections/SectionBlock';
import FeaturedCarousel from '../components/home/FeaturedCarousel';
import { useSite } from '../context/SiteContext';
import { usePageMeta } from '../hooks/usePageMeta';

/**
 * 全屏满铺句子水波纹背景：
 * 1. 保留完整的首屏大标题与首屏说明句子，全屏交错排布、看得清句子内容
 * 2. 大小错落，未交互时随意自然流动
 * 3. 鼠标移动到句子/页面上或点击时，触发水波纹推散与弹性回弹
 */
function FullscreenRippleSentencesBg({ titleText, deckText }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const mainTitle = (titleText || '不被定义的自己').trim();
    const subDeck = (deckText || '只记录自己与世界相接的样子').trim();

    // 组合完整句子与核心短语，保证一眼能读出句子
    const phrases = [
      mainTitle,
      subDeck,
      `${mainTitle} · ${subDeck}`,
      subDeck,
      mainTitle
    ].filter(Boolean);

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let nodes = [];
    let ripples = [];
    let animId = null;

    const pointer = {
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
      lastX: null,
      lastY: null,
      active: false,
      lastRippleTime: 0
    };

    const getFillColor = () => {
      const computed = getComputedStyle(document.body).color;
      return computed || 'rgb(58, 46, 38)';
    };
    const baseColor = getFillColor();

    const createNodes = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(rect.width, window.innerWidth);
      height = Math.max(rect.height, window.innerHeight);

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 铺满全屏的多行多列交错排布，避免零散空洞
      const rowHeight = width < 640 ? 58 : 74;
      const rows = Math.ceil(height / rowHeight) + 2;
      const cols = width < 640 ? 2 : 3;
      const colWidth = width / cols;
      const sizeOptions = width < 640 ? [18, 24, 30] : [22, 30, 40, 48];

      nodes = [];
      for (let r = -1; r < rows; r++) {
        const staggerX = (r % 2) * (colWidth * 0.45);
        for (let c = -1; c <= cols; c++) {
          const idx = (r + 2) * (cols + 2) + (c + 1);
          const text = phrases[idx % phrases.length];
          const fontSize = sizeOptions[(idx * 3 + r) % sizeOptions.length];
          const x = c * colWidth + staggerX + colWidth * 0.5;
          const y = r * rowHeight + rowHeight * 0.5;

          const dirAngle = ((idx * 1.31) % (Math.PI * 2));
          const driftSpeed = 0.25 + ((idx * 7) % 6) * 0.04;

          nodes.push({
            text,
            fontSize,
            x,
            y,
            vx: Math.cos(dirAngle) * driftSpeed,
            vy: Math.sin(dirAngle) * driftSpeed,
            driftAngle: dirAngle,
            driftSpeed,
            angle: (((idx % 5) - 2) * 2.2 * Math.PI) / 180,
            vAngle: 0,
            baseAlpha: 0.085 + ((idx % 3) * 0.025),
            phase: idx * 0.85
          });
        }
      }
    };

    createNodes();

    const spawnRipple = (x, y, strength = 16, maxRadius = null) => {
      ripples.push({
        x,
        y,
        radius: 10,
        maxRadius: maxRadius || Math.max(width, height) * 0.45,
        strength
      });
      if (ripples.length > 10) ripples.shift();
    };

    const handlePointerMove = (e) => {
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;

      if (pointer.lastX !== null && pointer.lastY !== null) {
        pointer.vx
