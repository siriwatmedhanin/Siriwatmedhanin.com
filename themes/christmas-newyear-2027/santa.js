/* ==========================================================================
   SMG Seasonal Theme Sub-Module: Santa Claus & Reindeer Flying Animation
   - Renders 8-frame (4x2) transparent WebP sprite sheet pre-baked to offscreen
     frame canvases with cached aura (eliminates per-frame shadowBlur/decode)
   - Time-based arc-length-uniform Cubic Bezier flight path (14s smooth glide)
   - Pre-baked Pixie Dust & Star stamp particle system (zero per-frame gradients)
   - Independent 12 FPS leg cycle, reduced-motion, visibility pause & clean destroy
   ========================================================================== */

(function () {
  window.SMG_SANTA_ANIMATION = {
    create: function (heroEl, config, assetsBase, previewParams) {
      const sCfg = (config && config.santa) || {};
      const SPRITE_PAD = 18;
      const state = {
        destroyed: false,
        rafId: null,
        scheduleTimerId: null,
        isFlying: false,
        flightStartTs: 0,
        lastFrameTs: 0,
        currentFrame: 0,
        spriteLoaded: false,
        pendingFlight: false,
        frameCanvases: null,
        arcLut: null,
        curveCache: null,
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
      const LEG_FPS = Math.max(1, sCfg.fps || 12);
      const FLIGHT_DURATION = Math.max(2000, sCfg.flightDurationMs || 14000);
      const REPEAT_INTERVAL = Math.max(FLIGHT_DURATION + 1000, sCfg.repeatIntervalMs || 20000);
      const REST_DURATION = Math.max(
        1000,
        typeof sCfg.restDurationMs === 'number' ? sCfg.restDurationMs : (REPEAT_INTERVAL - FLIGHT_DURATION)
      );

      // Start first flight 1.5s after page open (once sprite sheet is ready); ?santa=now stays instant
      const isInstantPreview = previewParams && previewParams.get('santa') === 'now';
      const targetInitialMs = isInstantPreview
        ? 350
        : Math.max(0, typeof sCfg.initialDelayMs === 'number' ? sCfg.initialDelayMs : 1500);
      const elapsedSinceOpen = (window.performance && typeof performance.now === 'function') ? performance.now() : 0;
      const INITIAL_DELAY = isInstantPreview ? 350 : Math.max(0, Math.round(targetInitialMs - elapsedSinceOpen));

      function clamp(v, min, max) {
        return Math.max(min, Math.min(max, v));
      }

      // Pre-bake 3 Pixie Dust glow orb stamps + 3 Star stamps once at init (zero shadowBlur/createRadialGradient in rAF)
      const PALETTE = ['#fff8de', '#e8c87d', '#ffe9aa'];
      const orbStamps = PALETTE.map(function (hex) {
        const size = 32;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const cctx = c.getContext('2d');
        const half = size / 2;
        const grad = cctx.createRadialGradient(half, half, 0, half, half, half);
        grad.addColorStop(0, '#fff9e6');
        grad.addColorStop(0.32, hex);
        grad.addColorStop(0.65, 'rgba(232, 200, 125, 0.22)');
        grad.addColorStop(1, 'rgba(232, 200, 125, 0)');
        cctx.fillStyle = grad;
        cctx.fillRect(0, 0, size, size);
        return c;
      });

      const starStamps = PALETTE.map(function (hex) {
        const size = 36;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const cctx = c.getContext('2d');
        const half = size / 2;
        // Soft halo behind star (replaces per-frame shadowBlur)
        const halo = cctx.createRadialGradient(half, half, 0, half, half, half);
        halo.addColorStop(0, 'rgba(245, 212, 122, 0.55)');
        halo.addColorStop(0.55, 'rgba(245, 212, 122, 0.14)');
        halo.addColorStop(1, 'rgba(245, 212, 122, 0)');
        cctx.fillStyle = halo;
        cctx.fillRect(0, 0, size, size);

        // Crisp 4-point star center
        cctx.fillStyle = hex;
        cctx.beginPath();
        const outerR = 10.5;
        const innerR = outerR * 0.26;
        for (let i = 0; i < 4; i++) {
          const aOuter = (i * Math.PI) / 2;
          const aInner = aOuter + Math.PI / 4;
          if (i === 0) cctx.moveTo(half + Math.cos(aOuter) * outerR, half + Math.sin(aOuter) * outerR);
          else cctx.lineTo(half + Math.cos(aOuter) * outerR, half + Math.sin(aOuter) * outerR);
          cctx.lineTo(half + Math.cos(aInner) * innerR, half + Math.sin(aInner) * innerR);
        }
        cctx.closePath();
        cctx.fill();
        return c;
      });

      function prebakeSpriteFrames(img) {
        const list = [];
        const cw = FRAME_W + SPRITE_PAD * 2;
        const ch = FRAME_H + SPRITE_PAD * 2;
        for (let f = 0; f < TOTAL_FRAMES; f++) {
          const col = f % COLS;
          const row = Math.floor(f / COLS);
          const sx = col * FRAME_W;
          const sy = row * FRAME_H;
          const c = document.createElement('canvas');
          c.width = cw;
          c.height = ch;
          const cctx = c.getContext('2d', { alpha: true });
          cctx.shadowColor = 'rgba(232, 200, 125, 0.25)';
          cctx.shadowBlur = 12;
          cctx.drawImage(img, sx, sy, FRAME_W, FRAME_H, SPRITE_PAD, SPRITE_PAD, FRAME_W, FRAME_H);
          list.push(c);
        }
        return list;
      }

      // Preload WebP sprite sheet only when Santa module is active
      const vQuery = (config && config.assetVersion) ? ('?v=' + encodeURIComponent(config.assetVersion)) : '';
      const spriteImg = new Image();
      spriteImg.decoding = 'async';
      spriteImg.onload = function () {
        if (state.destroyed) return;
        const finishLoad = function () {
          if (state.destroyed) return;
          state.frameCanvases = prebakeSpriteFrames(spriteImg);
          state.spriteLoaded = true;
          if (state.pendingFlight && !state.isReducedMotion && !document.hidden && !state.isFlying) {
            startFlight();
          }
        };
        if (typeof spriteImg.decode === 'function') {
          spriteImg.decode().then(finishLoad, finishLoad);
        } else {
          finishLoad();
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

      function rebuildCurveLUT() {
        const { drawW } = getDrawDimensions();
        const curve = getFlightCurve(drawW);
        const STEPS = 72;
        const cum = new Float64Array(STEPS + 1);
        let prev = evalCubicBezier(curve, 0);
        cum[0] = 0;
        for (let i = 1; i <= STEPS; i++) {
          const pt = evalCubicBezier(curve, i / STEPS);
          cum[i] = cum[i - 1] + Math.hypot(pt.x - prev.x, pt.y - prev.y);
          prev = pt;
        }
        const totalLen = cum[STEPS] || 1;
        for (let i = 0; i <= STEPS; i++) {
          cum[i] /= totalLen;
        }
        state.curveCache = curve;
        state.arcLut = cum;
      }

      function mapArcLengthToU(targetS) {
        const lut = state.arcLut;
        if (!lut) return targetS;
        const s = clamp(targetS, 0, 1);
        const steps = lut.length - 1;
        let lo = 0;
        let hi = steps;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (lut[mid] < s) lo = mid + 1;
          else hi = mid;
        }
        const idx = Math.max(1, lo);
        const s0 = lut[idx - 1];
        const s1 = lut[idx];
        const segFrac = s1 > s0 ? (s - s0) / (s1 - s0) : 0;
        return ((idx - 1) + segFrac) / steps;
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
        rebuildCurveLUT();
      }

      function getMaxParticles() {
        const density = clamp(sCfg.sparkleDensity || 1, 0.2, 2.0);
        const isLowPower = state.width <= 768 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
        return Math.round((isLowPower ? 75 : 155) * density);
      }

      function spawnPixieParticles(cx, cy, angle, drawW, drawH, dt) {
        const maxP = getMaxParticles();
        if (state.particles.length >= maxP) return;

        const isMobile = state.width <= 768;
        const density = clamp(sCfg.sparkleDensity || 1, 0.2, 2.0);
        const frameScale = clamp(dt / 16.67, 0.7, 3.0);
        const count = Math.min(8, Math.max(1, Math.round((isMobile ? 2.0 : 3.0) * density * frameScale)));

        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);

        const emitters = [
          { lx: 0.36 * drawW, ly: 0.21 * drawH },
          { lx: 0.20 * drawW, ly: 0.23 * drawH },
          { lx: 0.05 * drawW, ly: 0.24 * drawH },
          { lx: -0.22 * drawW, ly: 0.28 * drawH },
          { lx: -0.40 * drawW, ly: 0.02 * drawH }
        ];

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
            colorIdx: Math.floor(Math.random() * PALETTE.length),
            isStar
          });
        }
      }

      function updateAndDrawParticles(ctx, dt) {
        if (!state.particles.length) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const step = dt / 16.67;
        const drag = Math.pow(0.992, step);

        for (let i = state.particles.length - 1; i >= 0; i--) {
          const p = state.particles[i];
          p.age += dt;
          if (p.age >= p.life) {
            // Swap-and-pop O(1) removal instead of splice shifting
            const last = state.particles.pop();
            if (i < state.particles.length) {
              state.particles[i] = last;
            }
            continue;
          }

          p.x += p.vx * step;
          p.y += p.vy * step;
          p.vy += p.gravity * step;
          p.vx *= drag;

          const progress = p.age / p.life;
          const fade = progress < 0.15 ? progress / 0.15 : 1 - Math.pow((progress - 0.15) / 0.85, 1.4);
          const twinkle = 0.65 + 0.35 * Math.sin(p.age * p.twinkleSpeed + p.phase);
          const alpha = clamp(p.alpha * fade * twinkle, 0, 1);
          if (alpha <= 0.01) continue;

          ctx.globalAlpha = alpha;
          if (p.isStar) {
            const stamp = starStamps[p.colorIdx];
            const scale = (p.size * (0.9 + 0.25 * twinkle)) / 10.5;
            const drawSz = stamp.width * scale;
            const halfSz = drawSz * 0.5;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.phase + p.age * 0.0012);
            ctx.drawImage(stamp, -halfSz, -halfSz, drawSz, drawSz);
            ctx.restore();
          } else {
            const r = p.size * (1 + progress * 0.45) * 2.4;
            const d = r * 2;
            ctx.drawImage(orbStamps[p.colorIdx], p.x - r, p.y - r, d, d);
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
        if (state.destroyed || state.isReducedMotion || document.hidden || state.isFlying) return;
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
        state.currentFrame = 0;
        const curve = state.curveCache || getFlightCurve(getDrawDimensions().drawW);
        state.currentPitch = clamp(Math.atan2(curve.p1.y - curve.p0.y, curve.p1.x - curve.p0.x), -0.36, 0.12);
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

        const dt = clamp(now - state.lastFrameTs, 0.5, 100);
        state.lastFrameTs = now;

        const ctx = state.ctx;
        if (!ctx) return;
        ctx.clearRect(0, 0, state.width, state.height);

        if (state.isFlying) {
          const elapsed = Math.max(0, now - state.flightStartTs);
          const t = clamp(elapsed / FLIGHT_DURATION, 0, 1);

          // Advance 8-frame leg cycle at exact time-based 12 FPS (no frame drift)
          state.currentFrame = Math.floor((elapsed * LEG_FPS) / 1000) % TOTAL_FRAMES;

          // Uniform arc-length travel along curve with subtle 5% entry/exit feathering
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          const s = 0.05 * ease + 0.95 * t;
          const u = mapArcLengthToU(s);

          const { drawW, drawH } = getDrawDimensions();
          const curve = state.curveCache || getFlightCurve(drawW);
          const pos = evalCubicBezier(curve, u);

          // Gentle mid-air floating undulation + time-based pitch smoothing
          const waveAmp = state.width <= 768 ? 3.5 : 6.0;
          const bobY = Math.sin(elapsed * 0.0042) * waveAmp;
          const rawPitch = Math.atan2(pos.dy, pos.dx);
          const targetPitch = clamp(rawPitch, -0.36, 0.12) + Math.sin(elapsed * 0.0065) * 0.022;
          const pitchAlpha = 1 - Math.exp(-9.0 * (dt / 1000));
          state.currentPitch += (targetPitch - state.currentPitch) * pitchAlpha;

          const drawX = pos.x;
          const drawY = pos.y + bobY;

          if (t < 0.98) {
            spawnPixieParticles(drawX, drawY, state.currentPitch, drawW, drawH, dt);
          }

          updateAndDrawParticles(ctx, dt);

          // Draw pre-baked offscreen frame canvas (includes aura, zero per-frame shadowBlur)
          if (state.spriteLoaded && state.frameCanvases) {
            const frameCanvas = state.frameCanvases[state.currentFrame];
            const scaleX = drawW / FRAME_W;
            const scaleY = drawH / FRAME_H;
            const padW = SPRITE_PAD * scaleX;
            const padH = SPRITE_PAD * scaleY;

            ctx.save();
            ctx.translate(drawX, drawY);
            ctx.rotate(state.currentPitch);
            ctx.drawImage(
              frameCanvas,
              -drawW / 2 - padW,
              -drawH / 2 - padH,
              drawW + padW * 2,
              drawH + padH * 2
            );
            ctx.restore();
          }

          if (t >= 1) {
            state.isFlying = false;
            const elapsedFromStart = Math.max(FLIGHT_DURATION, now - state.flightStartTs);
            const nextCycleDelay = Math.max(REST_DURATION, REPEAT_INTERVAL - elapsedFromStart);
            scheduleNextFlight(nextCycleDelay);
          }
        } else {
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
            state.flightStartTs = performance.now() - Math.min(FLIGHT_DURATION * 0.5, performance.now() - state.lastFrameTs);
            ensureLoopRunning();
          } else {
            scheduleNextFlight(Math.min(REST_DURATION, 4500));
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
          state.frameCanvases = null;
          state.arcLut = null;
          state.curveCache = null;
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
