/* ==========================================================================
   SMG Seasonal Theme Sub-Module: Santa Claus & Reindeer Flying Animation
   - Renders 8-frame (4x2) transparent sprite sheet sliced to exact cell bounds
   - Smooth Cubic Bezier curved flight path in foreground over Hero content
   - World-space Golden Pixie Dust & Magic Star Trail particle canvas
   - Independent FPS leg cycle, reduced-motion, visibility pause & clean destroy
   ========================================================================== */

(function () {
  window.SMG_SANTA_ANIMATION = {
    create: function (heroEl, config, assetsBase, previewParams) {
      const sCfg = (config && config.santa) || {};
      const state = {
        destroyed: false,
        rafId: null,
        scheduleTimerId: null,
        isFlying: false,
        flightStartTs: 0,
        lastFrameTs: 0,
        frameAccumulator: 0,
        currentFrame: 0,
        spriteLoaded: false,
        pendingFlight: false,
        canvas: null,
        ctx: null,
        particles: [],
        width: 0,
        height: 0,
        dpr: 1,
        currentPitch: -0.14,
        reducedMotionQuery: null,
        isReducedMotion: false
      };

      const FRAME_W = Math.floor((sCfg.spriteWidth || 1680) / (sCfg.cols || 4));   // 420px
      const FRAME_H = Math.floor((sCfg.spriteHeight || 560) / (sCfg.rows || 2));   // 280px
      const COLS = sCfg.cols || 4;
      const TOTAL_FRAMES = sCfg.totalFrames || 8;
      const LEG_FPS = Math.max(1, sCfg.fps || 11);
      const FLIGHT_DURATION = Math.max(2000, sCfg.flightDurationMs || 10000);
      const REPEAT_INTERVAL = Math.max(FLIGHT_DURATION + 3000, sCfg.repeatIntervalMs || 45000);

      // Allow instant start in Local Preview only when ?santa=now is passed
      const isInstantPreview = previewParams && previewParams.get('santa') === 'now';
      const INITIAL_DELAY = isInstantPreview ? 350 : Math.max(0, sCfg.initialDelayMs || 3800);

      // Preload sprite sheet only when Santa module is active
      const vQuery = (config && config.assetVersion) ? ('?v=' + encodeURIComponent(config.assetVersion)) : '';
      const spriteImg = new Image();
      spriteImg.decoding = 'async';
      spriteImg.onload = function () {
        state.spriteLoaded = true;
        if (state.pendingFlight && !state.destroyed && !state.isReducedMotion && !document.hidden && !state.isFlying) {
          startFlight();
        }
      };
      spriteImg.src = assetsBase + (sCfg.spriteFile || 'santa-sleigh-sprite.webp') + vQuery;

      // Setup high-DPI transparent foreground canvas inside #home
      const canvas = document.createElement('canvas');
      canvas.className = 'smg-xmas27-santa-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      if (sCfg.zIndex) {
        canvas.style.zIndex = String(sCfg.zIndex);
      }
      heroEl.appendChild(canvas);
      state.canvas = canvas;
      state.ctx = canvas.getContext('2d', { alpha: true });

      function clamp(v, min, max) {
        return Math.max(min, Math.min(max, v));
      }

      function updateCanvasSize() {
        if (state.destroyed || !heroEl) return;
        const rect = heroEl.getBoundingClientRect();
        state.width = Math.max(1, rect.width);
        state.height = Math.max(1, rect.height);
        state.dpr = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.round(state.width * state.dpr);
        canvas.height = Math.round(state.height * state.dpr);
        if (state.ctx) {
          state.ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
        }
      }

      function getDrawDimensions() {
        const w = state.width;
        let baseW;
        if (w <= 768) {
          baseW = clamp(w * 0.48, 165, 220) * (sCfg.scaleMobile || 1);
        } else if (w <= 960) {
          baseW = clamp(w * 0.30, 220, 295) * (sCfg.scaleDesktop || 1);
        } else {
          baseW = clamp(w * 0.255, 255, 385) * (sCfg.scaleDesktop || 1);
        }
        return {
          drawW: baseW,
          drawH: baseW * (FRAME_H / FRAME_W)
        };
      }

      function getFlightCurve(drawW) {
        const W = state.width;
        const H = state.height;
        const isMobile = W <= 768;
        return {
          p0: { x: -0.62 * drawW - 24, y: (isMobile ? 0.72 : 0.67) * H },
          p1: { x: 0.30 * W, y: (isMobile ? 0.50 : 0.56) * H },
          p2: { x: 0.68 * W, y: (isMobile ? 0.34 : 0.43) * H },
          p3: { x: W + 0.64 * drawW + 30, y: (isMobile ? 0.13 : 0.13) * H }
        };
      }

      function evalCubicBezier(curve, u) {
        const inv = 1 - u;
        const inv2 = inv * inv;
        const u2 = u * u;
        const b0 = inv2 * inv;
        const b1 = 3 * inv2 * u;
        const b2 = 3 * inv * u2;
        const b3 = u2 * u;

        const x = b0 * curve.p0.x + b1 * curve.p1.x + b2 * curve.p2.x + b3 * curve.p3.x;
        const y = b0 * curve.p0.y + b1 * curve.p1.y + b2 * curve.p2.y + b3 * curve.p3.y;

        // First derivative for smooth heading tangent
        const dx =
          3 * inv2 * (curve.p1.x - curve.p0.x) +
          6 * inv * u * (curve.p2.x - curve.p1.x) +
          3 * u2 * (curve.p3.x - curve.p2.x);
        const dy =
          3 * inv2 * (curve.p1.y - curve.p0.y) +
          6 * inv * u * (curve.p2.y - curve.p1.y) +
          3 * u2 * (curve.p3.y - curve.p2.y);

        return { x, y, dx, dy };
      }

      function getMaxParticles() {
        const density = clamp(sCfg.sparkleDensity || 1, 0.2, 2.0);
        const isLowPower = state.width <= 768 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
        return Math.round((isLowPower ? 85 : 190) * density);
      }

      function spawnPixieParticles(cx, cy, angle, drawW, drawH, dt) {
        const maxP = getMaxParticles();
        if (state.particles.length >= maxP) return;

        const isMobile = state.width <= 768;
        const density = clamp(sCfg.sparkleDensity || 1, 0.2, 2.0);
        // Scale emission smoothly with frame delta so trail density stays consistent across refresh rates
        const frameScale = clamp(dt / 16.67, 0.8, 3.5);
        const count = Math.min(10, Math.max(1, Math.round((isMobile ? 2.2 : 3.4) * density * frameScale)));

        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);

        // Local emitter anchor zones: reindeer hooves, sleigh runners, sleigh back
        const emitters = [
          { lx: 0.36 * drawW, ly: 0.21 * drawH }, // Lead reindeer hooves
          { lx: 0.20 * drawW, ly: 0.23 * drawH }, // Middle reindeer hooves
          { lx: 0.05 * drawW, ly: 0.24 * drawH }, // Rear reindeer hooves
          { lx: -0.22 * drawW, ly: 0.28 * drawH }, // Under sleigh runners
          { lx: -0.40 * drawW, ly: 0.02 * drawH }  // Behind sleigh / gift sack
        ];

        const colors = ['#fff8de', '#e8c87d', '#f5d98c', '#d8b25c', '#ffe9aa'];

        for (let i = 0; i < count; i++) {
          if (state.particles.length >= maxP) break;
          const em = emitters[Math.floor(Math.random() * emitters.length)];
          const jitterX = (Math.random() - 0.5) * drawW * 0.075;
          const jitterY = (Math.random() - 0.5) * drawH * 0.11;
          const lx = em.lx + jitterX;
          const ly = em.ly + jitterY;

          const wx = cx + lx * cosA - ly * sinA;
          const wy = cy + lx * sinA + ly * cosA;

          const isStar = Math.random() < 0.30;
          state.particles.push({
            x: wx,
            y: wy,
            vx: -0.22 - Math.random() * 0.72,
            vy: 0.08 + (Math.random() - 0.32) * 0.48,
            gravity: 0.006 + Math.random() * 0.009,
            size: isStar ? (3.0 + Math.random() * 4.2) : (1.8 + Math.random() * 3.0),
            age: 0,
            life: (isMobile ? 1100 : 1550) + Math.random() * 1050,
            alpha: 0.65 + Math.random() * 0.35,
            twinkleSpeed: 0.008 + Math.random() * 0.014,
            phase: Math.random() * Math.PI * 2,
            color: colors[Math.floor(Math.random() * colors.length)],
            isStar
          });
        }
      }

      function drawFourPointStar(ctx, x, y, radius, rotation) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rotation);
        ctx.beginPath();
        const inner = radius * 0.26;
        for (let i = 0; i < 4; i++) {
          const aOuter = (i * Math.PI) / 2;
          const aInner = aOuter + Math.PI / 4;
          if (i === 0) ctx.moveTo(Math.cos(aOuter) * radius, Math.sin(aOuter) * radius);
          else ctx.lineTo(Math.cos(aOuter) * radius, Math.sin(aOuter) * radius);
          ctx.lineTo(Math.cos(aInner) * inner, Math.sin(aInner) * inner);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      function updateAndDrawParticles(ctx, dt) {
        if (!state.particles.length) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        for (let i = state.particles.length - 1; i >= 0; i--) {
          const p = state.particles[i];
          p.age += dt;
          if (p.age >= p.life) {
            state.particles.splice(i, 1);
            continue;
          }

          const step = dt / 16.67;
          p.x += p.vx * step;
          p.y += p.vy * step;
          p.vy += p.gravity * step;
          p.vx *= 0.992;

          const progress = p.age / p.life;
          const fade = progress < 0.15 ? progress / 0.15 : 1 - Math.pow((progress - 0.15) / 0.85, 1.4);
          const twinkle = 0.65 + 0.35 * Math.sin(p.age * p.twinkleSpeed + p.phase);
          const alpha = clamp(p.alpha * fade * twinkle, 0, 1);
          if (alpha <= 0.01) continue;

          if (p.isStar) {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.shadowColor = '#f5d47a';
            ctx.shadowBlur = 8;
            drawFourPointStar(ctx, p.x, p.y, p.size * (0.9 + 0.25 * twinkle), p.phase + p.age * 0.0012);
          } else {
            ctx.globalAlpha = alpha;
            ctx.shadowBlur = 0;
            const r = p.size * (1 + progress * 0.45);
            const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.4);
            grad.addColorStop(0, '#fff9e6');
            grad.addColorStop(0.35, p.color);
            grad.addColorStop(1, 'rgba(232, 200, 125, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(p.x, p.y, r * 2.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      function clearCanvas() {
        if (state.ctx) {
          state.ctx.clearRect(0, 0, state.width, state.height);
        }
      }

      function scheduleNextFlight(delayMs) {
        if (state.destroyed || state.isReducedMotion || document.hidden) return;
        clearTimeout(state.scheduleTimerId);
        state.scheduleTimerId = setTimeout(startFlight, delayMs);
      }

      function startFlight() {
        if (state.destroyed || state.isReducedMotion || document.hidden || state.isFlying) return;
        if (!state.spriteLoaded) {
          state.pendingFlight = true;
          return;
        }
        state.pendingFlight = false;
        state.isFlying = true;
        state.flightStartTs = performance.now();
        state.lastFrameTs = state.flightStartTs;
        state.frameAccumulator = 0;
        state.currentFrame = 0;
        state.currentPitch = -0.14;
        ensureLoopRunning();
      }

      function ensureLoopRunning() {
        if (!state.destroyed && !document.hidden && !state.isReducedMotion && state.rafId === null) {
          state.lastFrameTs = performance.now();
          state.rafId = requestAnimationFrame(renderTick);
        }
      }

      function renderTick(now) {
        state.rafId = null;
        if (state.destroyed || document.hidden || state.isReducedMotion) return;

        const dt = Math.min(now - state.lastFrameTs, 120);
        state.lastFrameTs = now;

        const ctx = state.ctx;
        if (!ctx) return;
        ctx.clearRect(0, 0, state.width, state.height);

        if (state.isFlying) {
          const elapsed = now - state.flightStartTs;
          const t = clamp(elapsed / FLIGHT_DURATION, 0, 1);

          // Advance 8-frame leg cycle at exact independent FPS (10-12 FPS)
          state.currentFrame = Math.floor((elapsed * LEG_FPS) / 1000) % TOTAL_FRAMES;

          // Smooth blended progress along cubic Bezier flight curve
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          const u = 0.16 * ease + 0.84 * t;

          const { drawW, drawH } = getDrawDimensions();
          const curve = getFlightCurve(drawW);
          const pos = evalCubicBezier(curve, u);

          // Gentle mid-air floating undulation + smooth pitch clamping
          const waveAmp = state.width <= 768 ? 3.5 : 6.0;
          const bobY = Math.sin(elapsed * 0.0042) * waveAmp;
          const rawPitch = Math.atan2(pos.dy, pos.dx);
          const targetPitch = clamp(rawPitch, -0.36, 0.12) + Math.sin(elapsed * 0.0065) * 0.022;
          state.currentPitch += (targetPitch - state.currentPitch) * 0.14;

          const drawX = pos.x;
          const drawY = pos.y + bobY;

          // Emit golden pixie dust only while sleigh is near/inside visible sky
          if (t < 0.98) {
            spawnPixieParticles(drawX, drawY, state.currentPitch, drawW, drawH, dt);
          }

          // Draw trailing particles behind/around the sleigh
          updateAndDrawParticles(ctx, dt);

          // Draw active single sprite frame clipped cleanly to cell dimensions
          if (state.spriteLoaded) {
            const col = state.currentFrame % COLS;
            const row = Math.floor(state.currentFrame / COLS);
            const sx = col * FRAME_W;
            const sy = row * FRAME_H;

            ctx.save();
            ctx.translate(drawX, drawY);
            ctx.rotate(state.currentPitch);
            ctx.shadowColor = 'rgba(232, 200, 125, 0.25)';
            ctx.shadowBlur = 12;
            ctx.drawImage(spriteImg, sx, sy, FRAME_W, FRAME_H, -drawW / 2, -drawH / 2, drawW, drawH);
            ctx.restore();
          }

          if (t >= 1) {
            state.isFlying = false;
            scheduleNextFlight(REPEAT_INTERVAL);
          }
        } else {
          // Continue fading remaining trail sparkles after Santa exits off-screen
          updateAndDrawParticles(ctx, dt);
        }

        if (state.isFlying || state.particles.length > 0) {
          state.rafId = requestAnimationFrame(renderTick);
        }
      }

      function onVisibilityChange() {
        if (document.hidden) {
          if (state.rafId !== null) {
            cancelAnimationFrame(state.rafId);
            state.rafId = null;
          }
          clearTimeout(state.scheduleTimerId);
        } else if (!state.isReducedMotion && !state.destroyed) {
          if (state.isFlying) {
            // Adjust start time so flight doesn't teleport after tab switch
            state.flightStartTs = performance.now() - Math.min(FLIGHT_DURATION * 0.5, performance.now() - state.lastFrameTs);
            ensureLoopRunning();
          } else {
            scheduleNextFlight(Math.min(REPEAT_INTERVAL, 4500));
          }
        }
      }

      function onReducedMotionChange(e) {
        state.isReducedMotion = e.matches;
        if (state.isReducedMotion) {
          state.isFlying = false;
          state.particles.length = 0;
          if (state.rafId !== null) {
            cancelAnimationFrame(state.rafId);
            state.rafId = null;
          }
          clearTimeout(state.scheduleTimerId);
          clearCanvas();
        } else {
          scheduleNextFlight(INITIAL_DELAY);
        }
      }

      updateCanvasSize();
      window.addEventListener('resize', updateCanvasSize, { passive: true });
      document.addEventListener('visibilitychange', onVisibilityChange);

      if (window.matchMedia) {
        state.reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        state.isReducedMotion = state.reducedMotionQuery.matches;
        if (state.reducedMotionQuery.addEventListener) {
          state.reducedMotionQuery.addEventListener('change', onReducedMotionChange);
        }
      }

      if (!state.isReducedMotion) {
        scheduleNextFlight(INITIAL_DELAY);
      }

      // Return clean controller for instant teardown / debug inspection
      return {
        triggerNow: startFlight,
        getState: function () {
          return {
            isFlying: state.isFlying,
            currentFrame: state.currentFrame,
            particleCount: state.particles.length,
            spriteLoaded: state.spriteLoaded,
            width: state.width,
            height: state.height
          };
        },
        destroy: function () {
          state.destroyed = true;
          state.isFlying = false;
          state.pendingFlight = false;
          spriteImg.onload = null;
          if (state.rafId !== null) {
            cancelAnimationFrame(state.rafId);
            state.rafId = null;
          }
          clearTimeout(state.scheduleTimerId);
          window.removeEventListener('resize', updateCanvasSize);
          document.removeEventListener('visibilitychange', onVisibilityChange);
          if (state.reducedMotionQuery && state.reducedMotionQuery.removeEventListener) {
            state.reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
          }
          state.particles.length = 0;
          if (state.canvas && state.canvas.parentNode) {
            state.canvas.parentNode.removeChild(state.canvas);
          }
          state.canvas = null;
          state.ctx = null;
        }
      };
    }
  };
})();
