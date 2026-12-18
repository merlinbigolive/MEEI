import React, { useEffect, useRef } from 'react';

export type PkDragonFireMode = 'gentle' | 'calm' | 'attack';

interface PkDragonCanvasProps {
  /** Clockwise (1) or counter-clockwise (-1) perimeter travel */
  direction?: 1 | -1;
  /** Starting normalized perimeter progress (0..1) */
  initialProgress?: number;
  /** Fire behavior: 'gentle' during active PK, 'calm' for winner/draw, 'attack' for losing host burst */
  fireMode: PkDragonFireMode;
  /** Whether the PK timer/motion is actively running (pauses perimeter travel if false during PK) */
  activeMotion?: boolean;
  /** Timestamp (ms) when losing fire attack began */
  attackStartedAtMs?: number | null;
}

interface FireParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  kind: 'flame' | 'spark' | 'ring';
  hueMix: number;
}

interface PerimeterSample {
  x: number;
  y: number;
  nx: number;
  ny: number;
}

function sampleRoundedRectPerimeter(
  sRaw: number,
  w: number,
  h: number,
  inset: number,
  radius: number
): PerimeterSample {
  const left = inset;
  const top = inset;
  const right = Math.max(left + 20, w - inset);
  const bottom = Math.max(top + 20, h - inset);
  const rw = right - left;
  const rh = bottom - top;
  const r = Math.min(radius, rw * 0.25, rh * 0.25);

  const topLen = Math.max(1, rw - 2 * r);
  const rightLen = Math.max(1, rh - 2 * r);
  const bottomLen = topLen;
  const leftLen = rightLen;
  const arcLen = 0.5 * Math.PI * r;
  const total = topLen + rightLen + bottomLen + leftLen + 4 * arcLen;

  let s = ((sRaw % total) + total) % total;

  // 1. Top edge (left -> right)
  if (s < topLen) {
    return { x: left + r + s, y: top, nx: 0, ny: -1 };
  }
  s -= topLen;

  // 2. Top-right arc
  if (s < arcLen) {
    const a = -Math.PI / 2 + (s / arcLen) * (Math.PI / 2);
    return {
      x: right - r + Math.cos(a) * r,
      y: top + r + Math.sin(a) * r,
      nx: Math.cos(a),
      ny: Math.sin(a),
    };
  }
  s -= arcLen;

  // 3. Right edge (top -> bottom)
  if (s < rightLen) {
    return { x: right, y: top + r + s, nx: 1, ny: 0 };
  }
  s -= rightLen;

  // 4. Bottom-right arc
  if (s < arcLen) {
    const a = (s / arcLen) * (Math.PI / 2);
    return {
      x: right - r + Math.cos(a) * r,
      y: bottom - r + Math.sin(a) * r,
      nx: Math.cos(a),
      ny: Math.sin(a),
    };
  }
  s -= arcLen;

  // 5. Bottom edge (right -> left)
  if (s < bottomLen) {
    return { x: right - r - s, y: bottom, nx: 0, ny: 1 };
  }
  s -= bottomLen;

  // 6. Bottom-left arc
  if (s < arcLen) {
    const a = Math.PI / 2 + (s / arcLen) * (Math.PI / 2);
    return {
      x: left + r + Math.cos(a) * r,
      y: bottom - r + Math.sin(a) * r,
      nx: Math.cos(a),
      ny: Math.sin(a),
    };
  }
  s -= arcLen;

  // 7. Left edge (bottom -> top)
  if (s < leftLen) {
    return { x: left, y: bottom - r - s, nx: -1, ny: 0 };
  }
  s -= leftLen;

  // 8. Top-left arc
  const a = Math.PI + (s / Math.max(0.001, arcLen)) * (Math.PI / 2);
  return {
    x: left + r + Math.cos(a) * r,
    y: top + r + Math.sin(a) * r,
    nx: Math.cos(a),
    ny: Math.sin(a),
  };
}

function getTotalPerimeter(w: number, h: number, inset: number, radius: number): number {
  const rw = Math.max(20, w - 2 * inset);
  const rh = Math.max(20, h - 2 * inset);
  const r = Math.min(radius, rw * 0.25, rh * 0.25);
  return 2 * (rw - 2 * r) + 2 * (rh - 2 * r) + 2 * Math.PI * r;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export const PkDragonCanvas: React.FC<PkDragonCanvasProps> = ({
  direction = 1,
  initialProgress = 0,
  fireMode,
  activeMotion = true,
  attackStartedAtMs = null,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    direction,
    fireMode,
    activeMotion,
    attackStartedAtMs,
  });

  propsRef.current = {
    direction,
    fireMode,
    activeMotion,
    attackStartedAtMs,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = canvas.clientWidth || 180;
    let height = canvas.clientHeight || 280;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const syncCanvasSize = () => {
      if (!canvas) return;
      width = Math.max(80, canvas.clientWidth || 180);
      height = Math.max(120, canvas.clientHeight || 280);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };

    syncCanvasSize();

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            syncCanvasSize();
          })
        : null;
    if (ro) ro.observe(canvas);

    const inset = 6.5;
    const cornerRadius = 7;
    const totalInit = getTotalPerimeter(width, height, inset, cornerRadius);
    let headDistance = initialProgress * totalInit;
    let headTurnProgress = 0;
    let lastTs = performance.now();
    let emitAccum = 0;
    let ringAccum = 0;
    const particles: FireParticle[] = [];
    let rafId = 0;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const {
        direction: dir,
        fireMode: mode,
        activeMotion: motionOn,
        attackStartedAtMs: atkStart,
      } = propsRef.current;

      const perimeter = getTotalPerimeter(width, height, inset, cornerRadius);

      // Determine attack envelope (dramatic burst for ~4.2s then smooth fade out by ~5.2s)
      let attackEnvelope = 0;
      if (mode === 'attack') {
        const elapsedSec = atkStart ? Math.max(0, (Date.now() - atkStart) / 1000) : 0.6;
        if (elapsedSec < 0.35) {
          attackEnvelope = elapsedSec / 0.35;
        } else if (elapsedSec < 4.1) {
          attackEnvelope = 1;
        } else if (elapsedSec < 5.3) {
          attackEnvelope = Math.max(0, 1 - (elapsedSec - 4.1) / 1.2);
        } else {
          attackEnvelope = 0;
        }
      }

      // Advance snake-like perimeter travel
      if (!prefersReducedMotion) {
        if (mode === 'attack') {
          // Slow down gently as dragon locks onto the losing host window
          const slowFactor = Math.max(0.08, 1 - headTurnProgress * 0.92);
          headDistance += dir * (perimeter * 0.14) * slowFactor * dt;
          headTurnProgress = Math.min(1, headTurnProgress + dt * 2.8);
        } else {
          headTurnProgress = Math.max(0, headTurnProgress - dt * 3.5);
          if (motionOn) {
            const speed = mode === 'calm' ? perimeter * 0.12 : perimeter * 0.185;
            headDistance += dir * speed * dt;
          }
        }
      }

      headDistance = ((headDistance % perimeter) + perimeter) % perimeter;

      // Build articulated spine segments from tail -> head
      const segCount = 38;
      const segSpacing = Math.max(2.6, Math.min(3.4, perimeter / 290));
      const spine: Array<{ x: number; y: number; nx: number; ny: number; r: number }> = [];
      const waveTime = now * 0.0062;

      for (let i = 0; i < segCount; i += 1) {
        const s = headDistance - dir * i * segSpacing;
        const base = sampleRoundedRectPerimeter(s, width, height, inset, cornerRadius);
        const t = i / (segCount - 1);
        // Sinusoidal snake undulation: minimal right at head neck, rich S-wave across body, tapers at tail
        const waveMask = Math.sin(Math.min(1, t * 1.45) * Math.PI) * (1 - t * 0.35);
        const slitherAmp = mode === 'attack' ? 1.4 : 2.55;
        const waveOffset = Math.sin(waveTime - i * 0.42) * slitherAmp * waveMask;

        // Taper body radius from thick armored neck/torso to whip-like tail
        let radiusAtSeg: number;
        if (i < 4) {
          radiusAtSeg = 4.2 + i * 0.55;
        } else if (i < 16) {
          radiusAtSeg = 6.0 - ((i - 4) / 12) * 0.7;
        } else {
          radiusAtSeg = Math.max(1.0, 5.3 * (1 - (i - 16) / (segCount - 16)));
        }

        spine.push({
          x: base.x + base.nx * waveOffset,
          y: base.y + base.ny * waveOffset,
          nx: base.nx,
          ny: base.ny,
          r: radiusAtSeg,
        });
      }

      const head = spine[0];
      const neck = spine[2];
      const forwardAngle = Math.atan2(head.y - neck.y, head.x - neck.x);
      const inwardAngle = Math.atan2(height * 0.48 - head.y, width * 0.5 - head.x);
      const headAngle =
        headTurnProgress > 0.001
          ? lerpAngle(forwardAngle, inwardAngle, headTurnProgress)
          : forwardAngle;

      // Mouth world coordinate at snout tip
      const mouthX = head.x + Math.cos(headAngle) * 10.5;
      const mouthY = head.y + Math.sin(headAngle) * 10.5;

      // Spawn blue fire breath particles from dragon's mouth
      if (!prefersReducedMotion) {
        if (mode === 'gentle') {
          emitAccum += dt;
          if (emitAccum >= 0.042) {
            emitAccum = 0;
            const spread = (Math.random() - 0.5) * 0.44;
            const speed = 42 + Math.random() * 34;
            // Angle slightly along forward + subtle outer bias so faces stay clear
            const breathAngle = headAngle + spread;
            particles.push({
              x: mouthX,
              y: mouthY,
              vx: Math.cos(breathAngle) * speed,
              vy: Math.sin(breathAngle) * speed,
              size: 2.6 + Math.random() * 2.8,
              life: 0,
              maxLife: 0.42 + Math.random() * 0.25,
              kind: 'flame',
              hueMix: Math.random(),
            });
            if (Math.random() < 0.6) {
              const sparkAngle = headAngle + (Math.random() - 0.5) * 0.8;
              const sparkSpeed = 58 + Math.random() * 44;
              particles.push({
                x: mouthX,
                y: mouthY,
                vx: Math.cos(sparkAngle) * sparkSpeed,
                vy: Math.sin(sparkAngle) * sparkSpeed,
                size: 1.1 + Math.random() * 1.4,
                life: 0,
                maxLife: 0.35 + Math.random() * 0.3,
                kind: 'spark',
                hueMix: Math.random(),
              });
            }
          }
        } else if (mode === 'attack' && attackEnvelope > 0.02) {
          emitAccum += dt;
          ringAccum += dt;
          // Powerful multi-particle blue flame torrent aimed directly into losing window
          const burstStep = 0.014;
          while (emitAccum >= burstStep) {
            emitAccum -= burstStep;
            const count = Math.ceil(3 * attackEnvelope);
            for (let k = 0; k < count; k += 1) {
              const spread = (Math.random() - 0.5) * 0.52;
              const jetAngle = headAngle + spread;
              const speed = (145 + Math.random() * 155) * (0.55 + 0.45 * attackEnvelope);
              particles.push({
                x: mouthX + (Math.random() - 0.5) * 3,
                y: mouthY + (Math.random() - 0.5) * 3,
                vx: Math.cos(jetAngle) * speed,
                vy: Math.sin(jetAngle) * speed,
                size: (5.5 + Math.random() * 7.5) * (0.6 + 0.4 * attackEnvelope),
                life: 0,
                maxLife: 0.55 + Math.random() * 0.45,
                kind: 'flame',
                hueMix: Math.random(),
              });
            }
            if (Math.random() < 0.85) {
              const sparkAngle = headAngle + (Math.random() - 0.5) * 0.9;
              const sparkSpeed = 190 + Math.random() * 170;
              particles.push({
                x: mouthX,
                y: mouthY,
                vx: Math.cos(sparkAngle) * sparkSpeed,
                vy: Math.sin(sparkAngle) * sparkSpeed,
                size: 1.5 + Math.random() * 2.2,
                life: 0,
                maxLife: 0.45 + Math.random() * 0.4,
                kind: 'spark',
                hueMix: Math.random(),
              });
            }
          }
          if (ringAccum >= 0.24) {
            ringAccum = 0;
            particles.push({
              x: mouthX + Math.cos(headAngle) * 14,
              y: mouthY + Math.sin(headAngle) * 14,
              vx: Math.cos(headAngle) * 95,
              vy: Math.sin(headAngle) * 95,
              size: 8,
              life: 0,
              maxLife: 0.55,
              kind: 'ring',
              hueMix: 1,
            });
          }
        }
      }

      // Update particles
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'flame') {
          p.vx *= 0.96;
          p.vy *= 0.96;
          p.vy -= 14 * dt; // subtle flame rise
        } else if (p.kind === 'ring') {
          p.size += 110 * dt;
        }
      }
      if (particles.length > 240) {
        particles.splice(0, particles.length - 240);
      }

      // ==================== RENDER ====================
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // 0. Losing-host dramatic blue flame aura wash inside losing frame during attack
      if (mode === 'attack' && attackEnvelope > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const auraGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.5,
          8,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.65
        );
        auraGrad.addColorStop(0, `rgba(56, 189, 248, ${0.22 * attackEnvelope})`);
        auraGrad.addColorStop(0.55, `rgba(37, 99, 235, ${0.26 * attackEnvelope})`);
        auraGrad.addColorStop(1, `rgba(15, 23, 42, 0)`);
        ctx.fillStyle = auraGrad;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // 1. Render fire particles behind/around mouth
      if (particles.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          const prog = p.life / p.maxLife;
          const alpha = Math.sin(Math.min(1, prog * 3.2) * (Math.PI / 2)) * (1 - prog);
          if (alpha <= 0.01) continue;

          if (p.kind === 'ring') {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.55})`;
            ctx.lineWidth = 2.2;
            ctx.stroke();
          } else if (p.kind === 'spark') {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fillStyle =
              p.hueMix > 0.45
                ? `rgba(224, 242, 254, ${alpha})`
                : `rgba(56, 189, 248, ${alpha})`;
            ctx.fill();
          } else {
            const rad = p.size * (1 + prog * 0.75);
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
            g.addColorStop(0, `rgba(224, 242, 254, ${alpha * 0.92})`);
            g.addColorStop(0.35, `rgba(56, 189, 248, ${alpha * 0.85})`);
            g.addColorStop(0.75, `rgba(29, 78, 216, ${alpha * 0.52})`);
            g.addColorStop(1, 'rgba(15, 23, 42, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 2. Render Dragon Tail Plume (at tail tip)
      const tailTip = spine[segCount - 1];
      const tailPrev = spine[segCount - 3];
      const tailAngle = Math.atan2(tailTip.y - tailPrev.y, tailTip.x - tailPrev.x);
      ctx.save();
      ctx.translate(tailTip.x, tailTip.y);
      ctx.rotate(tailAngle);
      const tailGrad = ctx.createLinearGradient(0, 0, 13, 0);
      tailGrad.addColorStop(0, '#2563EB');
      tailGrad.addColorStop(0.6, '#38BDF8');
      tailGrad.addColorStop(1, 'rgba(186, 230, 253, 0.15)');
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(0, -1.5);
      ctx.quadraticCurveTo(7, -5.5, 13, -2.5);
      ctx.quadraticCurveTo(8, 0, 13, 2.5);
      ctx.quadraticCurveTo(7, 5.5, 0, 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 3. Render Dragon Claws / Limbs at segments 8 & 22
      [8, 22].forEach((limbIdx, idxPos) => {
        const seg = spine[limbIdx];
        const prev = spine[limbIdx - 1];
        const segAng = Math.atan2(prev.y - seg.y, prev.x - seg.x);
        const stride = Math.sin(waveTime * 1.1 + idxPos * 2.2) * 0.32;

        [-1, 1].forEach((side) => {
          ctx.save();
          ctx.translate(seg.x, seg.y);
          ctx.rotate(segAng + side * (1.05 + stride));
          ctx.strokeStyle = '#1D4ED8';
          ctx.lineWidth = 2.1;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(5.5, side * 1.8);
          ctx.lineTo(8.5, side * 0.4);
          ctx.stroke();

          // Tiny metallic claw tips
          ctx.strokeStyle = '#BAE6FD';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(8.5, side * 0.4);
          ctx.lineTo(10.5, side * 1.8);
          ctx.moveTo(8.5, side * 0.4);
          ctx.lineTo(10.8, -side * 0.6);
          ctx.stroke();
          ctx.restore();
        });
      });

      // 4. Render Metallic Blue Body Spine (Tail -> Neck so closer segments overlap cleanly)
      for (let i = segCount - 1; i >= 1; i -= 1) {
        const seg = spine[i];
        const prev = spine[i - 1];
        const segAng = Math.atan2(prev.y - seg.y, prev.x - seg.x);
        const r = seg.r;

        // Subtle sapphire shadow/glow halo
        ctx.beginPath();
        ctx.arc(seg.x, seg.y, r + 1.8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(29, 78, 216, 0.24)';
        ctx.fill();

        // Dorsal metallic blue spine fin every 2nd segment
        if (i % 2 === 0 && i < segCount - 4) {
          ctx.save();
          ctx.translate(seg.x, seg.y);
          ctx.rotate(segAng);
          ctx.fillStyle = i % 4 === 0 ? '#7DD3FC' : '#38BDF8';
          ctx.beginPath();
          ctx.moveTo(-r * 0.4, -r * 0.75);
          ctx.lineTo(-r * 1.05, -r * 1.48);
          ctx.lineTo(r * 0.45, -r * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Cylindrical metallic blue segment gradient
        const lightX = seg.x - Math.sin(segAng) * (r * 0.35);
        const lightY = seg.y + Math.cos(segAng) * (r * 0.35);
        const bodyGrad = ctx.createRadialGradient(
          lightX,
          lightY,
          r * 0.12,
          seg.x,
          seg.y,
          r * 1.05
        );
        bodyGrad.addColorStop(0, '#E0F2FE'); // Chrome ice specular
        bodyGrad.addColorStop(0.28, '#38BDF8'); // Bright metallic cyan-blue highlight
        bodyGrad.addColorStop(0.65, '#1D4ED8'); // Rich cobalt metallic blue
        bodyGrad.addColorStop(1, '#0A1E54'); // Deep sapphire metallic edge

        ctx.beginPath();
        ctx.arc(seg.x, seg.y, r, 0, Math.PI * 2);
        ctx.fillStyle = bodyGrad;
        ctx.fill();

        // Glossy metallic scale arc across segment
        if (r >= 2.2) {
          ctx.save();
          ctx.translate(seg.x, seg.y);
          ctx.rotate(segAng);
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(-r * 0.12, 0, r * 0.76, -Math.PI * 0.48, Math.PI * 0.48);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 5. Render Sculpted Metallic Blue Dragon Head
      ctx.save();
      ctx.translate(head.x, head.y);
      ctx.rotate(headAngle);

      const jawAngle =
        mode === 'attack'
          ? 0.56 * Math.max(0.25, attackEnvelope)
          : mode === 'gentle'
            ? 0.16 + Math.sin(now * 0.008) * 0.06
            : 0.05;

      // Flowing blue dragon whiskers (barbels)
      const whiskerWave = Math.sin(now * 0.009) * 2.2;
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(7, side * 3.5);
        ctx.quadraticCurveTo(2, side * (8 + whiskerWave * 0.4), -6, side * (9.5 + whiskerWave));
        ctx.stroke();
      });

      // Lower Jaw
      ctx.save();
      ctx.rotate(jawAngle);
      const jawGrad = ctx.createLinearGradient(-2, 0, 11, 4);
      jawGrad.addColorStop(0, '#0F296E');
      jawGrad.addColorStop(0.5, '#1D4ED8');
      jawGrad.addColorStop(1, '#60A5FA');
      ctx.fillStyle = jawGrad;
      ctx.beginPath();
      ctx.moveTo(-1, 1);
      ctx.lineTo(10.5, 1.5);
      ctx.lineTo(8.5, 4.5);
      ctx.lineTo(-1, 3.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Swept-back Metallic Horns
      [-1, 1].forEach((side) => {
        const hornGrad = ctx.createLinearGradient(-1, 0, -10, side * 6);
        hornGrad.addColorStop(0, '#1E40AF');
        hornGrad.addColorStop(0.55, '#38BDF8');
        hornGrad.addColorStop(1, '#E0F2FE');
        ctx.fillStyle = hornGrad;
        ctx.beginPath();
        ctx.moveTo(-1.5, side * 3.2);
        ctx.quadraticCurveTo(-6.5, side * 6.5, -10.5, side * 5.2);
        ctx.quadraticCurveTo(-5.5, side * 3.5, -2.5, side * 1.4);
        ctx.closePath();
        ctx.fill();
      });

      // Upper Skull & Armored Snout
      const headGrad = ctx.createLinearGradient(-4, -5, 12, 3);
      headGrad.addColorStop(0, '#0A1E54');
      headGrad.addColorStop(0.35, '#1D4ED8');
      headGrad.addColorStop(0.75, '#38BDF8');
      headGrad.addColorStop(1, '#BAE6FD');
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.moveTo(-4.5, -4.8);
      ctx.quadraticCurveTo(2.5, -6.2, 6.5, -3.5);
      ctx.lineTo(11.8, -1.6);
      ctx.lineTo(11.2, 1.4);
      ctx.lineTo(3.5, 1.8);
      ctx.lineTo(-4.2, 2.2);
      ctx.closePath();
      ctx.fill();

      // Chrome brow & snout specular highlight
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-1.5, -4.2);
      ctx.quadraticCurveTo(4.5, -4.5, 10.6, -1.5);
      ctx.stroke();

      // Glowing Dragon Eye
      ctx.fillStyle = '#E0F2FE';
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.ellipse(2.6, -2.1, 1.65, 1.0, -0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.restore();
      ctx.restore();

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
    };
  }, [initialProgress]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-20"
    />
  );
};
