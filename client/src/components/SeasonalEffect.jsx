import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useSettings } from "../context/SettingsContext.jsx";
import { normalizeSeasonalSettings, SPEED_FACTORS, SIZE_FACTORS, seasonalParticleCount, winterSnowflakeCount } from "@shared/seasonal.js";

const PROFILES = {
  spring: { count: 32, minSize: 7, maxSize: 13, minVelocity: 31, maxVelocity: 58, glyphs: ["🌸"] },
  summer: { count: 45, minSize: 1.5, maxSize: 4, minVelocity: 8, maxVelocity: 22 },
  autumn: { count: 26, minSize: 8, maxSize: 15, minVelocity: 31, maxVelocity: 58, glyphs: ["🍂", "🍁"] },
  winter: { count: 78, minSize: 1, maxSize: 4, minVelocity: 22, maxVelocity: 65, snowflakeMinSize: 8, snowflakeMaxSize: 12 },
};
const random = (min, max) => min + Math.random() * (max - min);

function makeSprite(glyph) {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 64;
  const ctx = sprite.getContext("2d");
  if (!ctx) return null;
  ctx.font = '48px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(glyph, 32, 33);
  return sprite;
}

// A white, six-armed flake rather than an OS-dependent colored emoji.
// Render once into a small sprite and reuse it every frame.
function makeSnowflakeSprite() {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 64;
  const ctx = sprite.getContext("2d");
  if (!ctx) return null;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let arm = 0; arm < 6; arm++) {
    const angle = arm * Math.PI / 3;
    const u = Math.cos(angle);
    const v = Math.sin(angle);
    const tipX = 32 + u * 26;
    const tipY = 32 + v * 26;
    const forkX = 32 + u * 17;
    const forkY = 32 + v * 17;
    ctx.moveTo(32, 32);
    ctx.lineTo(tipX, tipY);
    ctx.moveTo(forkX - 7 * u - 7 * v, forkY - 7 * v + 7 * u);
    ctx.lineTo(forkX, forkY);
    ctx.lineTo(forkX - 7 * u + 7 * v, forkY - 7 * v - 7 * u);
  }
  // A subtle cool-gray edge also keeps the white flakes visible on pale pages.
  ctx.strokeStyle = "rgba(117, 145, 166, 0.45)";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3.2;
  ctx.stroke();
  return sprite;
}

export default function SeasonalEffect() {
  const canvasRef = useRef(null);
  const { settings } = useSettings();
  const { enabled, season, speed, size, density } = normalizeSeasonalSettings(settings.seasonal);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const profile = PROFILES[season];
    const sprites = profile.glyphs?.map(makeSprite).filter(Boolean) || [];
    const snowflakeSprite = season === "winter" ? makeSnowflakeSprite() : null;
    const factor = SPEED_FACTORS[speed];
    const sizeFactor = SIZE_FACTORS[size];
    const margin = Math.ceil(Math.max(profile.maxSize, profile.snowflakeMaxSize || 0) * sizeFactor) + 20;
    let width = 0;
    let height = 0;
    let particles = [];
    let frame = null;
    let previous = null;

    function spawn(initial = false, snowflake = false) {
      const size = (snowflake
        ? random(profile.snowflakeMinSize, profile.snowflakeMaxSize)
        : random(profile.minSize, profile.maxSize)) * sizeFactor;
      return {
        x: random(-margin, width + margin),
        y: initial ? random(-margin, height + margin) : (season === "summer" ? height + margin : -margin),
        size,
        velocity: random(profile.minVelocity, profile.maxVelocity) * (snowflake ? 0.7 : 1),
        phase: random(0, Math.PI * 2),
        frequency: random(0.45, 1.15),
        sway: random(9, 22),
        rotation: random(-0.45, 0.45),
        angle: random(0, Math.PI * 2),
        alpha: random(0.46, 0.8),
        snowflake,
        sprite: snowflake ? snowflakeSprite : sprites[Math.floor(Math.random() * sprites.length)],
      };
    }

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = seasonalParticleCount(profile.count, width, density);
      // Keep the mixture stable on every screen and when particles respawn.
      const snowflakeCount = snowflakeSprite ? winterSnowflakeCount(count) : 0;
      particles = Array.from({ length: count }, (_, index) => spawn(true, index < snowflakeCount));
    }

    function draw(now) {
      frame = null;
      if (document.hidden || motion.matches || document.documentElement.hasAttribute("data-ui-scrolling")) return;
      // Decorative flakes only need 30fps; throttle full-canvas clears without
      // changing the saved particle speed/density or the motion calculation.
      if (previous !== null && now - previous < 30) {
        frame = window.requestAnimationFrame(draw);
        return;
      }
      // Frame-rate-independent animation; never jump after a stalled/background tab.
      const dt = previous === null ? 0 : Math.min((now - previous) / 1000, 0.05) * factor;
      previous = now;
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i++) {
        let p = particles[i];
        p.phase += p.frequency * dt;
        p.angle += p.rotation * dt;
        p.x += (5 + Math.cos(p.phase) * p.sway * p.frequency) * dt;
        p.y += (season === "summer" ? -1 : 1) * p.velocity * dt;
        if ((season === "summer" && p.y < -margin) || (season !== "summer" && p.y > height + margin)) {
          p = particles[i] = spawn(false, p.snowflake);
        }
        // Re-enter only outside the viewport so no visible snapping occurs.
        if (p.x > width + margin) p.x = -margin;
        if (p.x < -margin) p.x = width + margin;
        ctx.globalAlpha = p.alpha;
        if (p.sprite) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle + 0.25 * Math.sin(p.phase));
          const flutter = p.snowflake ? 1 : 0.86 + 0.14 * Math.sin(p.phase);
          ctx.scale(flutter, 1);
          ctx.drawImage(p.sprite, -p.size / 2, -p.size / 2, p.size, p.size);
          ctx.restore();
        } else {
          const radius = p.size / 2;
          ctx.beginPath();
          ctx.fillStyle = season === "summer" ? "#f5cb67" : "#ffffff";
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      frame = window.requestAnimationFrame(draw);
    }

    function syncMotion() {
      if (frame !== null) window.cancelAnimationFrame(frame);
      frame = null;
      previous = null;
      if (document.hidden || motion.matches) ctx.clearRect(0, 0, width, height);
      else if (!document.documentElement.hasAttribute("data-ui-scrolling")) frame = window.requestAnimationFrame(draw);
    }

    resize();
    syncMotion();
    window.addEventListener("resize", resize);
    window.addEventListener("gs:scrollstate", syncMotion);
    document.addEventListener("visibilitychange", syncMotion);
    motion.addEventListener("change", syncMotion);
    return () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("gs:scrollstate", syncMotion);
      document.removeEventListener("visibilitychange", syncMotion);
      motion.removeEventListener("change", syncMotion);
      ctx.clearRect(0, 0, width, height);
    };
  }, [enabled, season, speed, size, density]);

  // Mount outside routing and modal stacking contexts. One non-interactive canvas
  // covers the storefront, login dialog, admin dashboard and other overlays.
  return enabled ? createPortal(
    <canvas ref={canvasRef} className="seasonal-effect" aria-hidden="true" />,
    document.body,
  ) : null;
}
