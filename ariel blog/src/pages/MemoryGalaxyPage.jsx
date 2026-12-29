import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, BookOpen, X, ZoomIn, ZoomOut } from 'lucide-react';
import { entryKey, fetchPublicEntries } from '../lib/data';

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const hash = (s = '') => { let h = 2166136261; for (let i = 0; i < String(s).length; i += 1) { h ^= String(s).charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rand = (n) => { let x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const PALETTES = [
  { key: 'bright', label: '明亮', color: '#ff9fc9', light: '#ffe5f1', words: ['开心','快乐','高兴','幸福','惊喜','兴奋','喜欢','爱','bright','joy','happy'], tint: 'rgba(255,115,177,.23)' },
  { key: 'calm', label: '平静', color: '#78d9bd', light: '#d7fff1', words: ['平静','安静','散步','温柔','治愈','生活','日常','自然','calm','quiet'], tint: 'rgba(86,220,186,.2)' },
  { key: 'low', label: '低潮', color: '#779dff', light: '#dce6ff', words: ['难过','失落','孤独','忧郁','遗憾','疲惫','焦虑','伤心','sad','blue'], tint: 'rgba(92,126,255,.24)' },
  { key: 'edge', label: '有棱角', color: '#b18aff', light: '#eadfff', words: ['生气','愤怒','吐槽','烦','崩溃','不满','反思','争论','angry'], tint: 'rgba(177,138,255,.22)' },
];
const OBJECTS = [
  { words: ['花','花朵','玫瑰','樱花','植物'], icon: '🌸', name: '花朵' },
  { words: ['树','森林','树林','草地','草原'], icon: '🌳', name: '树木与草地' },
  { words: ['云','天空','天气'], icon: '☁️', name: '云朵与天空' },
  { words: ['海','海边','海洋','湖','河'], icon: '🌊', name: '水域' },
  { words: ['猫','狗','小狗','小猫','宠物'], icon: '🐈', name: '动物' },
  { words: ['蛋糕','甜点','面包','咖啡','奶茶','吃','美食','火锅','饭'], icon: '🍰', name: '食物与日常' },
  { words: ['朋友','同学','家人','妈妈','爸爸','人','我们'], icon: '🧑‍🤝‍🧑', name: '重要的人' },
  { words: ['山','爬山','旅行','远方'], icon: '⛰️', name: '山峦' },
  { words: ['雨','下雨','雨天','雪','冬天'], icon: '🌧️', name: '天气' },
  { words: ['书','阅读','写作','文字'], icon: '📖', name: '书与文字' },
  { words: ['音乐','歌','演唱会'], icon: '🎵', name: '音乐' },
  { words: ['太阳','阳光','日出','日落'], icon: '☀️', name: '阳光' },
];
function getText(e) { return `${e.title || ''} ${e.tag || ''} ${e.excerpt || ''} ${e.body || ''}`; }
function moodOf(e) { const t = getText(e).toLowerCase(); return PALETTES.find(p => p.words.some(w => t.includes(w))) || PALETTES[1]; }
function objectsOf(e) { const t = getText(e).toLowerCase(); const found = OBJECTS.filter(o => o.words.some(w => t.includes(w))); return found.length ? found.slice(0, 7) : [{ icon: '✦', name: '未命名的风景' }]; }
function dateOf(e) { if (e.date_label) return e.date_label; if (e.created_at) return new Date(e.created_at).toLocaleDateString('zh-CN'); return '一段记忆'; }
function seedPlanet(e, i) {
  const h = hash(e.id || e.slug || e.title || i);
  // Stable, organic scatter with mild deterministic clustering. No prescribed arms/orbits.
  const angle = rand(h + 7) * Math.PI * 2;
  const radius = 55 + Math.sqrt(rand(h + 13)) * 285;
  const clusterPull = 0.72 + rand(h + 19) * 0.56;
  return { ...e, mood: moodOf(e), objects: objectsOf(e), x: Math.cos(angle) * radius * clusterPull, y: Math.sin(angle) * radius * .72 * clusterPull, r: 29 + rand(h + 23) * 17, spin: rand(h + 29) * Math.PI * 2, speed: .16 + rand(h + 31) * .2, seed: h };
}
const CSS = `
.universe{position:relative;height:100svh;min-height:620px;overflow:hidden;background:radial-gradient(ellipse at 48% 48%,#0b1b31 0%,#050d1b 48%,#020611 100%);color:#eaf2ff;font-family:var(--sans,Arial,sans-serif)}
.universe canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:default}.universe canvas:active{cursor:grabbing}
.u-head{position:absolute;z-index:2;top:0;left:0;right:0;padding:28px clamp(20px,4vw,54px);display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none}.u-head>*{pointer-events:auto}.u-kicker{font:10px monospace;letter-spacing:.2em;color:#8caed5}.u-title{font:400 clamp(26px,3vw,38px)/1.2 Georgia,serif;margin:9px 0 5px;color:#f0f6ff}.u-sub{font-size:12px;color:#91a7c2;margin:0}.u-btn{display:inline-flex;align-items:center;gap:8px;border:1px solid #29405d;background:#081528d9;color:#dceaff;padding:10px 13px;text-decoration:none;font-size:12px;cursor:pointer}.u-count{position:absolute;z-index:2;left:clamp(20px,4vw,54px);bottom:28px;color:#7892b2;font:11px monospace;letter-spacing:.1em}.u-zoom{position:absolute;z-index:2;right:24px;bottom:24px;display:flex;gap:6px;align-items:center}.u-zoom button{width:38px;height:38px;display:grid;place-items:center;background:#081528d9;border:1px solid #29405d;color:#dceaff}.u-zoom span{font:10px monospace;color:#91a7c2;min-width:38px;text-align:center}
.u-panel-wrap{position:absolute;z-index:5;inset:0;display:flex;background:#02061180;backdrop-filter:blur(5px)}.u-panel{width:min(430px,100%);height:100%;overflow:auto;padding:30px clamp(22px,4vw,42px);background:linear-gradient(155deg,#0c1d34f5,#050d1bf7);border-right:1px solid #29415d;box-shadow:20px 0 80px #0008}.u-panel-top{display:flex;justify-content:space-between;align-items:center;color:#88a6ca;font:10px monospace;letter-spacing:.16em}.u-panel-top button{background:transparent;border:1px solid #29415d;color:#dceaff;width:36px;height:36px}.u-planet-preview{height:205px;display:grid;place-items:center;margin:20px 0 14px;position:relative}.u-planet-preview:before{content:'';position:absolute;width:190px;height:190px;border-radius:50%;background:var(--mood-glow);filter:blur(32px)}.u-planet-preview canvas{position:relative;width:190px;height:190px}.u-mood{font:10px monospace;letter-spacing:.16em;color:var(--mood)}.u-panel h2{font:400 28px/1.35 Georgia,serif;color:#f0f6ff;margin:12px 0}.u-date{font:11px monospace;color:#7892b2}.u-excerpt{font:16px/1.9 Georgia,serif;color:#c0d0e5;white-space:pre-wrap;margin:24px 0}.u-objects{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 24px}.u-object{padding:7px 10px;border:1px solid #29415d;border-radius:20px;color:#c9d9ec;font-size:12px}.u-read{display:inline-flex;gap:9px;align-items:center;background:#d7eaff;color:#071326;padding:12px 16px;text-decoration:none;font-size:13px}.u-empty{position:absolute;inset:0;display:grid;place-items:center;text-align:center;color:#9bb1cc;pointer-events:none}.u-empty strong{display:block;font:26px Georgia,serif;color:#e5efff;margin-bottom:10px}.u-empty p{font-size:12px;line-height:1.8;max-width:300px}
@media(max-width:640px){.universe{min-height:560px}.u-head{padding:20px}.u-sub{max-width:220px;line-height:1.6}.u-head .u-btn span{display:none}.u-count{left:20px;bottom:22px}.u-zoom{right:16px;bottom:16px}.u-panel{width:100%;border-right:0}.u-planet-preview{height:180px}}
`;

function paintPlanet(ctx, x, y, radius, mood, objects, spin, selected = false) {
  ctx.save(); ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, radius * .65, 0, 0, radius * 2.5); glow.addColorStop(0, mood.color + '55'); glow.addColorStop(1, mood.color + '00'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, radius * 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.clip();
  const base = ctx.createLinearGradient(-radius, -radius, radius, radius); base.addColorStop(0, mood.light); base.addColorStop(.38, mood.color); base.addColorStop(1, '#101d39'); ctx.fillStyle = base; ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  // Procedural continents / terrain patches, clipped to the sphere.
  for (let i = 0; i < 7; i += 1) { const a = i * 2.399 + spin * .18; const px = Math.cos(a) * radius * (.25 + (i % 3) * .18); const py = Math.sin(a) * radius * .35; ctx.fillStyle = i % 2 ? 'rgba(5,35,54,.34)' : 'rgba(235,255,255,.18)'; ctx.beginPath(); ctx.ellipse(px, py, radius * (.2 + (i % 3) * .07), radius * (.09 + (i % 2) * .05), a, 0, Math.PI * 2); ctx.fill(); }
  // Content motifs rotate with the planet, representing detected article imagery.
  const visible = objects.slice(0, 5); visible.forEach((o, i) => { const a = spin + (i / Math.max(visible.length, 1)) * Math.PI * 2; const rr = radius * (.48 + (i % 2) * .13); const px = Math.cos(a) * rr; const py = Math.sin(a) * rr * .72; ctx.font = `${Math.max(11, radius * .42)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.icon, px, py); });
  const shade = ctx.createRadialGradient(-radius * .38, -radius * .42, radius * .06, radius * .1, radius * .1, radius * 1.35); shade.addColorStop(0, 'rgba(255,255,255,.48)'); shade.addColorStop(.42, 'rgba(255,255,255,.04)'); shade.addColorStop(1, 'rgba(0,3,14,.82)'); ctx.fillStyle = shade; ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = selected ? '#eaf6ff' : mood.color + '99'; ctx.lineWidth = selected ? 1.5 : .8; ctx.beginPath(); ctx.arc(0, 0, radius + 1, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
}

export default function MemoryGalaxyPage() {
  const navigate = useNavigate(); const canvasRef = useRef(null); const previewRef = useRef(null); const frameRef = useRef(0); const camera = useRef({ x: 0, y: 0, zoom: 1, targetZoom: 1 }); const drag = useRef(null); const [entries, setEntries] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [selected, setSelected] = useState(null); const [zoom, setZoom] = useState(1);
  useEffect(() => { let alive = true; fetchPublicEntries().then(data => { if (alive) setEntries(Array.isArray(data) ? data : []); }).catch(err => { if (alive) setError(err?.message || '读取公开文章失败'); }).finally(() => { if (alive) setLoading(false); }); return () => { alive = false; }; }, []);
  const planets = useMemo(() => entries.map(seedPlanet), [entries]);
  const selectedPlanet = selected ? planets.find(p => String(p.id ?? p.slug ?? p.title) === String(selected)) : null;
  const drawPreview = useCallback(() => { const c = previewRef.current; if (!c || !selectedPlanet) return; const ctx = c.getContext('2d'); ctx.clearRect(0,0,190,190); paintPlanet(ctx,95,95,66,selectedPlanet.mood,selectedPlanet.objects,performance.now()*.00025,true); }, [selectedPlanet]);
  useEffect(() => {
    let raf = 0;
    const animate = () => { drawPreview(); raf = requestAnimationFrame(animate); };
    if (selectedPlanet) raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [drawPreview, selectedPlanet]);
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return; const ctx = canvas.getContext('2d'); if (!ctx) return; let w=0,h=0,last=0,elapsed=0; const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const resize=()=>{ const dpr=Math.min(window.devicePixelRatio||1,1.6); w=canvas.clientWidth; h=canvas.clientHeight; canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr); ctx.setTransform(dpr,0,0,dpr,0,0); }; resize(); window.addEventListener('resize',resize);
    const onDown=e=>{
      if(e.button!==undefined && e.button!==0)return;
      drag.current={pointerId:e.pointerId,x:e.clientX,y:e.clientY,cx:camera.current.x,cy:camera.current.y,moved:false};
      try{canvas.setPointerCapture(e.pointerId);}catch{}
    };
    const onMove=e=>{
      const d=drag.current;if(!d || d.pointerId!==e.pointerId)return;
      const dx=e.clientX-d.x,dy=e.clientY-d.y;
      if(Math.hypot(dx,dy)>7)d.moved=true;
      if(d.moved){camera.current.x=d.cx-dx/camera.current.zoom;camera.current.y=d.cy-dy/camera.current.zoom;}
    };
    const onUp=e=>{
      const d=drag.current;if(!d || d.pointerId!==e.pointerId)return;drag.current=null;
      if(d.moved)return;
      const rect=canvas.getBoundingClientRect();
      // Hit-test in the same CSS-pixel coordinate space used to draw the canvas.
      const sx=e.clientX-rect.left,sy=e.clientY-rect.top,cam=camera.current;
      let best=null,bestDistance=Infinity;
      planets.forEach(p=>{
        const px=(p.x-cam.x)*cam.zoom+w/2,py=(p.y-cam.y)*cam.zoom+h/2;
        const hitRadius=Math.max(p.r*cam.zoom+15,34);
        const distance=Math.hypot(sx-px,sy-py);
        if(distance<=hitRadius && distance<bestDistance){best=p;bestDistance=distance;}
      });
      if(best)setSelected(String(best.id ?? best.slug ?? best.title));
    };
    const onCancel=e=>{if(drag.current?.pointerId===e.pointerId)drag.current=null;};
    const onWheel=e=>{e.preventDefault();camera.current.targetZoom=clamp(camera.current.targetZoom*(e.deltaY>0?.9:1.1),.45,2.5);setZoom(Number(camera.current.targetZoom.toFixed(2)));};
    canvas.addEventListener('pointerdown',onDown);canvas.addEventListener('pointermove',onMove);canvas.addEventListener('pointerup',onUp);canvas.addEventListener('pointercancel',onCancel);canvas.addEventListener('wheel',onWheel,{passive:false});
    const render=ts=>{if(last)elapsed=Math.min((ts-last)/1000,.04);last=ts;if(!reduced)frameRef.current+=elapsed;const t=frameRef.current;ctx.clearRect(0,0,w,h);const cam=camera.current;cam.zoom+=(cam.targetZoom-cam.zoom)*.12;
      // Sparse depth stars are ambient navigation cues, not a pre-rendered galaxy backdrop.
      for(let i=0;i<95;i++){const sx=((rand(i+501)*w*1.4-w*.2));const sy=((rand(i+901)*h*1.4-h*.2));ctx.fillStyle=`rgba(165,198,235,${.035+rand(i+1301)*.09})`;ctx.beginPath();ctx.arc(sx,sy,.35+rand(i+1701)*.65,0,Math.PI*2);ctx.fill();}
      planets.forEach(p=>{const x=(p.x-cam.x)*cam.zoom+w/2,y=(p.y-cam.y)*cam.zoom+h/2,r=p.r*cam.zoom;if(x<-r*3||x>w+r*3||y<-r*3||y>h+r*3)return;paintPlanet(ctx,x,y,r,p.mood,p.objects,t*p.speed+p.spin,String(p.id ?? p.slug ?? p.title)===selected);});
      if(!reduced)frameRef.current+=0;frameRef.current=t;frameId=requestAnimationFrame(render);};
    let frameId=requestAnimationFrame(render);return()=>{cancelAnimationFrame(frameId);window.removeEventListener('resize',resize);canvas.removeEventListener('pointerdown',onDown);canvas.removeEventListener('pointermove',onMove);canvas.removeEventListener('pointerup',onUp);canvas.removeEventListener('pointercancel',onCancel);canvas.removeEventListener('wheel',onWheel);};
  },[planets,selected]);
  useEffect(()=>{const key=e=>{if(e.key==='Escape')setSelected(null);};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[]);
  const visibleDate = selectedPlanet ? dateOf(selectedPlanet) : '';
  return <><style>{CSS}</style><main className="universe"><canvas ref={canvasRef} aria-label="可点击探索的记忆星球宇宙"/>
    <header className="u-head"><div><div className="u-kicker">THE UNIVERSE WITHIN</div><h1 className="u-title">内心宇宙</h1><p className="u-sub">每一段记忆，都有自己的星球。</p></div><button className="u-btn" onClick={()=>navigate('/')}><ArrowLeft size={15}/><span>返回 Blog</span></button></header>
    <div className="u-count">{planets.length} MEMORY PLANETS · DRAG TO EXPLORE</div><div className="u-zoom"><button aria-label="缩小" onClick={()=>{camera.current.targetZoom=clamp(camera.current.targetZoom*.82,.45,2.5);setZoom(Number(camera.current.targetZoom.toFixed(2)));}}><ZoomOut size={16}/></button><span>{Math.round(zoom*100)}%</span><button aria-label="放大" onClick={()=>{camera.current.targetZoom=clamp(camera.current.targetZoom*1.2,.45,2.5);setZoom(Number(camera.current.targetZoom.toFixed(2)));}}><ZoomIn size={16}/></button></div>
    {planets.length===0&&!loading&&!error&&<div className="u-empty"><div><strong>你的第一颗记忆星球，正在等待诞生。</strong><p>当你发布公开文章，它就会来到这里。<br/>每一颗星球，都来自真实发生过的故事。</p></div></div>}
    {loading&&<div className="u-empty"><div><strong>正在整理记忆……</strong></div></div>}{error&&<div className="u-empty"><div><strong>暂时无法读取记忆</strong><p>{error}</p></div></div>}
    {selectedPlanet&&<div className="u-panel-wrap" onClick={()=>setSelected(null)}><aside className="u-panel" onClick={e=>e.stopPropagation()}><div className="u-panel-top"><span>MEMORY PLANET / {selectedPlanet.mood.label}</span><button onClick={()=>setSelected(null)} aria-label="关闭"><X size={17}/></button></div><div className="u-planet-preview" style={{'--mood-glow':selectedPlanet.mood.tint}}><canvas ref={previewRef} width="190" height="190"/></div><div className="u-mood" style={{'--mood':selectedPlanet.mood.color,color:selectedPlanet.mood.color}}>● {selectedPlanet.mood.label} · 情绪星球</div><h2>{selectedPlanet.title || '未命名的记忆'}</h2><div className="u-date">{visibleDate}</div><div className="u-excerpt">{selectedPlanet.excerpt || String(selectedPlanet.body||'').replace(/<[^>]*>/g,' ').slice(0,520) || '这颗星球来自一段尚未写下摘要的记忆。'}</div><div className="u-date">这颗星球上的元素</div><div className="u-objects">{selectedPlanet.objects.map(o=><span className="u-object" key={o.name}>{o.icon} {o.name}</span>)}</div><a className="u-read" href={`/post/${entryKey(selectedPlanet)}`} onClick={e=>{e.preventDefault();navigate(`/post/${entryKey(selectedPlanet)}`);}}><BookOpen size={15}/> 阅读这段记忆 <ArrowUpRight size={14}/></a></aside></div>}
  </main></>;
}
