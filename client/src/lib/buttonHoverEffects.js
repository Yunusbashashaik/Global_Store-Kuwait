/*! Buddilov Drops · buddilov.com · License BD-43202E14F6 · For own and client projects.
 * Liquid surface, rainbow, ripple and bubble behavior adapted from the owner's supplied
 * liquid.js for GlobalStore.com. Do not redistribute as a standalone product (buddilov.com/offer).
 * The React storefront uses one delegated controller and animates only active buttons.
 */
import { normalizeButtonHover } from "@shared/buttonHover.js";

const ACTION = "button.btn, a.btn, button.hover-preview-action";
const EXCLUDED = ".site-header, nav, .theme-tabs, .theme-swatches, .button-hover-options, .admin-fs-header, .admin-service-list";
const COLS = 64, REST = .40, FULL = .90;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const disabled = el => el.matches(":disabled, [aria-disabled='true']");
const allowed = (el, preview) => el instanceof HTMLElement && el.matches(ACTION) &&
  !el.closest(EXCLUDED) && (preview ? Boolean(el.closest(".button-hover-preview")) : !el.closest(".button-hover-preview"));

function makeLiquid(btn) {
  const doc = btn.ownerDocument;
  const halo = doc.createElement("span"), clip = doc.createElement("span");
  const body = doc.createElement("canvas"), fx = doc.createElement("canvas");
  halo.className = "bd-liquid__halo"; clip.className = "bd-liquid__clip";
  body.className = "bd-liquid__body"; fx.className = "bd-liquid__fx";
  halo.setAttribute("aria-hidden", "true"); clip.setAttribute("aria-hidden", "true");
  clip.append(body, fx);
  const xL = body.getContext("2d"), xF = fx.getContext("2d");
  if (!xL || !xF) return null;
  const state = {
    btn, halo, clip, body, fx, xL, xF, W: 0, H: 0,
    h: new Float32Array(COLS), v: new Float32Array(COLS),
    level: REST, target: REST, energy: 1, energyTarget: 1,
    glow: 0, hueShift: 0, ptr: {x: 0, lastX: 0, inside: false},
    bubbles: [], t: 0, hoverTime: 0, pressed: false,
  };
  btn.prepend(halo, clip);
  btn.dataset.liquidActive = "true";
  resize(state);
  return state;
}
function resize(s) {
  s.W = s.btn.offsetWidth; s.H = s.btn.offsetHeight;
  if (!s.W || !s.H) return;
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  for (const [canvas, ctx] of [[s.body, s.xL], [s.fx, s.xF]]) {
    canvas.width = Math.max(1, Math.round(s.W * dpr));
    canvas.height = Math.max(1, Math.round(s.H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}
function pokeAt(s, x, force) {
  const i = clamp(Math.round(x / Math.max(1, s.W) * (COLS - 1)), 0, COLS - 1);
  for (let k = -2; k <= 2; k++) {
    const j = i + k;
    if (j >= 0 && j < COLS) s.v[j] += force * (1 - Math.abs(k) / 3);
  }
}
function spawnBubble(s, x, y, boost = 1) {
  if (s.bubbles.length >= 48) return;
  s.bubbles.push({ x, y, r: .8 + Math.random() * 2.4,
    vy: -(18 + Math.random() * 30) * boost, wob: Math.random() * 6.28, life: 1 });
}
function local(s, event) {
  const r = s.btn.getBoundingClientRect(), k = r.width / (s.W || 1) || 1;
  return clamp((event.clientX - r.left) / k, 0, s.W);
}
function fill(s) {
  s.target = FULL; s.energyTarget = 2.2; s.hoverTime = 0;
  s.btn.dataset.liquidFull = "true";
}
function drain(s) {
  s.target = REST; s.energyTarget = 1.6; s.hoverTime = 0;
  s.ptr.inside = false; s.pressed = false;
  delete s.btn.dataset.liquidFull; delete s.btn.dataset.liquidPressed;
}
function surfaceY(s, x, layer) {
  // Clamp the spring index, including the supplied shape's overscan vertices.
  const i = clamp(x / Math.max(1, s.W) * (COLS - 1), 0, COLS - 1);
  const i0 = Math.floor(i), i1 = Math.min(COLS - 1, i0 + 1), f = i - i0;
  const spring = s.h[i0] * (1 - f) + s.h[i1] * f;
  const a = 5.5 * s.energy * Math.min(1, s.H / 64), p = layer * 1.7;
  const wave = Math.sin(x * .018 + s.t * 1.1 + p) * a +
    Math.sin(x * .041 - s.t * 1.6 + p * 2) * a * .45 +
    Math.sin(x * .007 + s.t * .55 - p) * a * 1.2;
  return s.H * (1 - s.level) + wave + spring * .12 + layer * 7;
}
function rainbow(s, ctx, alpha, shift) {
  const g = ctx.createLinearGradient(-s.W * .2 + shift, 0, s.W * 1.2 + shift, 0);
  for (const [stop, rgb] of [[0,"255,120,40"],[.20,"255,214,60"],[.38,"90,255,140"],
    [.55,"50,200,255"],[.75,"110,80,255"],[1,"220,70,255"]]) {
    g.addColorStop(stop, `rgba(${rgb},${alpha})`);
  }
  return g;
}
function drawLiquid(s, dt) {
  const { W, H, xL, xF, h, v } = s;
  if (!W || !H) return;
  s.t += dt; s.hoverTime += dt;
  if (s.hoverTime > (s.target === FULL ? .7 : .9)) s.energyTarget = s.target === FULL ? 1.1 : 1;
  s.level += (s.target - s.level) * (s.target > s.level ? 1.6 : 2.2) * dt;
  s.energy += (s.energyTarget - s.energy) * 2.5 * dt;
  s.glow += ((s.target === FULL ? 1 : 0) - s.glow) * 3 * dt;
  s.hueShift = Math.sin(s.t * .35) * W * .18;
  // The supplied 64-column spring solver, advanced at a bounded frame step.
  for (let i = 0; i < COLS; i++) v[i] += -.09 * h[i] * 60 * dt - .035 * v[i] * 60 * dt;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < COLS; i++) {
    const l = i > 0 ? h[i-1] : h[i], r = i < COLS-1 ? h[i+1] : h[i];
    v[i] += (l + r - 2 * h[i]) * .25 * 60 * dt;
  }
  for (let i = 0; i < COLS; i++) h[i] = clamp(h[i] + v[i] * 60 * dt * .016 * 60, -160, 160);
  for (const c of [xL,xF]) c.clearRect(0,0,W,H);
  for (let layer = 2; layer >= 0; layer--) {
    xL.beginPath(); xL.moveTo(-10,H+10);
    for (let x = -10; x <= W+10; x+=6) xL.lineTo(x,surfaceY(s,x,layer));
    xL.lineTo(W+10,H+10); xL.closePath();
    xL.fillStyle = rainbow(s,xL,layer===0?.95:layer===1?.55:.35,s.hueShift*(layer===1?-1:1)+layer*40);
    xL.fill();
  }
  const milk = xL.createLinearGradient(0, H*(1-s.level)+10, 0,H);
  milk.addColorStop(0,"rgba(255,255,255,0)");
  milk.addColorStop(.55,`rgba(240,238,255,${.35-s.glow*.3})`);
  milk.addColorStop(1,`rgba(255,255,255,${.85-s.glow*.7})`);
  xL.globalCompositeOperation="source-atop";xL.fillStyle=milk;xL.fillRect(0,0,W,H);
  if(s.glow>.01){
    const gx=s.ptr.inside?s.ptr.x:W/2, lg=xL.createRadialGradient(gx,H*.55,0,gx,H*.55,W*.6);
    lg.addColorStop(0,`rgba(255,255,255,${s.glow*.16})`);lg.addColorStop(1,"rgba(255,255,255,0)");
    xL.globalCompositeOperation="lighter";xL.fillStyle=lg;xL.fillRect(0,0,W,H);
  }
  xL.globalCompositeOperation="source-over";
  xF.beginPath();
  for(let x=0;x<=W;x+=4){const y=surfaceY(s,x,0);if(x===0)xF.moveTo(x,y);else xF.lineTo(x,y);}
  xF.strokeStyle=`rgba(255,255,255,${.18+s.glow*.35})`;xF.lineWidth=1.2;xF.stroke();
  if(Math.random()<(.6+s.glow*10)*dt)spawnBubble(s,Math.random()*W,H+3);
  for(const b of s.bubbles){
    b.y+=b.vy*dt;b.vy*=Math.pow(.6,dt);b.vy=Math.min(b.vy,-12);
    b.x+=Math.sin(s.t*3+b.wob)*8*dt;if(b.y<surfaceY(s,b.x,0)+2)b.life-=dt*6;
    const a=Math.max(0,b.life)*.7;xF.strokeStyle=`rgba(255,255,255,${a})`;xF.lineWidth=.8;
    xF.beginPath();xF.arc(b.x,b.y,b.r,0,6.283);xF.stroke();
    xF.fillStyle=`rgba(255,255,255,${a*.5})`;xF.beginPath();xF.arc(b.x-b.r*.35,b.y-b.r*.35,b.r*.3,0,6.283);xF.fill();
  }
  s.bubbles=s.bubbles.filter(b=>b.life>0&&b.y>-10);
}

export function installButtonHoverEffects(root, value, { preview = false } = {}) {
  const mode = normalizeButtonHover(value);
  if (!root || mode === "existing") return () => {};
  const marked = new Set(), active = new Map();
  let frame = 0, previous = 0, disposed = false;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  function mark(el) {
    if (!allowed(el,preview) || marked.has(el)) return;
    marked.add(el); el.dataset.buttonHover = mode;
  }
  function scan(node) {
    if (node instanceof Element) mark(node);
    node.querySelectorAll?.(ACTION).forEach(mark);
  }
  function remove(s) {
    if (!s) return;
    active.delete(s.btn); viewport?.unobserve(s.btn); sizing?.unobserve(s.btn);
    s.halo.remove(); s.clip.remove();
    delete s.btn.dataset.liquidActive; delete s.btn.dataset.liquidFull; delete s.btn.dataset.liquidPressed;
  }
  const viewport = typeof IntersectionObserver === "function" ? new IntersectionObserver(entries=>{
    for (const entry of entries) if (!entry.isIntersecting) remove(active.get(entry.target));
  }) : null;
  const sizing = typeof ResizeObserver === "function" ? new ResizeObserver(entries=>{
    for (const entry of entries) { const s=active.get(entry.target); if(s)resize(s); }
  }) : null;
  function sweepRemoved() {
    for (const btn of marked) if (!btn.isConnected || !root.contains(btn) || !allowed(btn,preview)) {
      remove(active.get(btn)); marked.delete(btn); delete btn.dataset.buttonHover;
    }
  }
  scan(root);
  const mutation = new MutationObserver(records=>{
    let removed=false;
    for (const m of records) {
      if (m.type==="childList") { for (const node of m.addedNodes) if (node.nodeType===1) scan(node); if(m.removedNodes.length)removed=true; }
      if(m.type==="attributes"&&disabled(m.target))remove(active.get(m.target));
    }
    if(removed)sweepRemoved();
  });
  mutation.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:["disabled","aria-disabled"]});
  function target(event) {
    const btn=event.target?.closest?.("[data-button-hover]");
    return btn && marked.has(btn) && !disabled(btn) ? btn : null;
  }
  function tick(now) {
    frame=0;
    if (disposed || document.hidden || motion.matches) { for(const s of [...active.values()])remove(s); return; }
    // Shared, capped 30fps scheduler. An idle storefront has no running liquid frames.
    if(previous && now-previous<30){frame=requestAnimationFrame(tick);return;}
    const dt=previous?Math.min((now-previous)/1000,1/30):1/30;previous=now;
    for(const s of active.values()){
      if(!s.btn.isConnected||disabled(s.btn)||!s.clip.isConnected){remove(s);continue;}
      drawLiquid(s,dt);
      if(s.target===REST&&Math.abs(s.level-REST)<.014&&s.glow<.04&&s.hoverTime>1.35)remove(s);
    }
    if(active.size)frame=requestAnimationFrame(tick);else previous=0;
  }
  function begin(btn,event) {
    if(mode!=="liquid"||motion.matches)return null;
    let s=active.get(btn);
    if(!s){
      s=makeLiquid(btn);if(!s)return null;
      active.set(btn,s);viewport?.observe(btn);sizing?.observe(btn);
    }
    if(event?.clientX!==undefined){s.ptr.x=s.ptr.lastX=local(s,event);s.ptr.inside=true;}
    fill(s);
    if(!frame){previous=0;frame=requestAnimationFrame(tick);}
    return s;
  }
  const over=e=>{const b=target(e);if(b&&!b.contains(e.relatedTarget)){const s=begin(b,e);if(s)pokeAt(s,s.ptr.x,-90);}};
  const out=e=>{const b=target(e);if(b&&!b.contains(e.relatedTarget)&&active.has(b))drain(active.get(b));};
  const move=e=>{const b=target(e),s=active.get(b);if(!s||s.target!==FULL)return;const x=local(s,e);pokeAt(s,x,clamp(Math.abs(x-s.ptr.lastX)*-3,-60,60));s.ptr.x=s.ptr.lastX=x;s.ptr.inside=true;};
  const down=e=>{const b=target(e);if(!b)return;const s=begin(b,e);if(!s)return;s.pressed=true;b.dataset.liquidPressed="true";pokeAt(s,s.ptr.x,220);for(let i=0;i<26;i++)spawnBubble(s,s.ptr.x+(Math.random()-.5)*60,s.H+4,1.6);};
  const up=e=>{for(const s of active.values()){s.pressed=false;delete s.btn.dataset.liquidPressed;if(e.pointerType==="touch"||e.type==="pointercancel")drain(s);}};
  const focus=e=>{const b=target(e);if(b?.matches(":focus-visible"))begin(b);};
  const blur=e=>{const b=target(e);if(b&&active.has(b))drain(active.get(b));};
  const stop=()=>{if(frame)cancelAnimationFrame(frame);frame=0;previous=0;for(const s of [...active.values()])remove(s);};
  const particleMove = e => { const b=target(e); if(!b)return; const r=b.getBoundingClientRect(); if(!r.width||!r.height)return; b.style.setProperty("--bd-px",clamp((e.clientX-r.left)/r.width*100,8,92)+"%"); b.style.setProperty("--bd-py",clamp((e.clientY-r.top)/r.height*100,12,88)+"%"); };
  const handlers={pointerover:over,pointerout:out,pointermove:move,pointerdown:down,pointerup:up,pointercancel:up,focusin:focus,focusout:blur};
  if(mode==="particles")root.addEventListener("pointermove",particleMove,{passive:true});
  if(mode==="liquid"){
    for(const [key,fn] of Object.entries(handlers))root.addEventListener(key,fn,{passive:true});
    document.addEventListener("visibilitychange",stop);motion.addEventListener("change",stop);
  }
  return ()=>{
    disposed=true;mutation.disconnect();stop();viewport?.disconnect();sizing?.disconnect();
    for(const [key,fn] of Object.entries(handlers))root.removeEventListener(key,fn);
    document.removeEventListener("visibilitychange",stop);motion.removeEventListener("change",stop);
    root.removeEventListener("pointermove",particleMove);
    for(const btn of marked){delete btn.dataset.buttonHover;btn.style.removeProperty("--bd-px");btn.style.removeProperty("--bd-py");}marked.clear();
  };
}
