// Pixel Pet Corner v4.1 - 37-frame fine mochi-chibi animations & Shadow DOM companion
(() => {
  if (window.top !== window.self) return;
  if (!(document instanceof HTMLDocument) || !document.body) return;
  if (document.getElementById("pixel-pet-corner-host")) return;

  const { ANIMALS, DEFAULT_SETTINGS, drawGridToCanvas, drawParticle } = window.PixelPetSprites;

  let settings = { ...DEFAULT_SETTINGS };
  let customImageObj = null;
  let customImageSrc = null;

  // Fine animation states:
  // idle | walk | dash | groom | eat | sleep | happy | stretch | dance
  const state = {
    mode: "idle",
    modeTimer: 0,
    modeDuration: 4200,
    walkOffset: 0,
    walkDir: 1,
    facingLeft: true,
    frameTick: 0,
    blinkTimer: 2200,
    blinkStage: 0, // 0=open, 1=half-closing, 2=closed, 3=half-opening
    hopPhase: 0,
    particles: [],
    particleCooldown: 0,
    dustCooldown: 0,
    curiousCooldown: 0,
    isDragging: false,
    dragStartX: 0,
    dragStartOffset: 0,
    dragMoved: false,
    hiddenForDomain: false,
    rafId: null,
    lastTs: 0,
  };

  const host = document.createElement("div");
  if (!host || !host.style || typeof host.attachShadow !== "function") return;
  host.id = "pixel-pet-corner-host";
  host.style.cssText = [
    "position: fixed",
    "right: 0",
    "bottom: 0",
    "width: 0",
    "height: 0",
    "z-index: 2147483647",
    "pointer-events: none",
  ].join(";");

  const shadow = host.attachShadow({ mode: "open" });

  const styleEl = document.createElement("style");
  styleEl.textContent = `
    .pet-wrap {
      position: fixed;
      right: 18px;
      bottom: 8px;
      pointer-events: auto;
      user-select: none;
      -webkit-user-select: none;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      transition: opacity 0.2s ease;
    }
    .pet-wrap.dragging {
      cursor: grabbing;
    }
    .pet-wrap.hidden {
      display: none;
    }
    canvas.pet-canvas {
      image-rendering: pixelated;
      image-rendering: crisp-edges;
      display: block;
      filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.24));
    }
    .pet-tip {
      position: absolute;
      bottom: 92%;
      margin-bottom: 2px;
      padding: 3px 9px;
      border-radius: 7px;
      background: rgba(36, 28, 24, 0.9);
      border: 1px solid rgba(255, 244, 232, 0.2);
      color: #fff8f0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", sans-serif;
      font-size: 11px;
      line-height: 1.3;
      white-space: nowrap;
      opacity: 0;
      transform: translateY(4px);
      transition: opacity 0.18s ease, transform 0.18s ease;
      pointer-events: none;
    }
    .pet-tip.show {
      opacity: 1;
      transform: translateY(0);
    }
  `;

  const wrap = document.createElement("div");
  wrap.className = "pet-wrap";
  wrap.setAttribute("role", "button");
  wrap.setAttribute("tabindex", "-1");
  wrap.setAttribute("aria-label", "Pixel Pet Companion");

  const tip = document.createElement("div");
  tip.className = "pet-tip";

  const canvas = document.createElement("canvas");
  canvas.className = "pet-canvas";

  wrap.appendChild(tip);
  wrap.appendChild(canvas);
  shadow.appendChild(styleEl);
  shadow.appendChild(wrap);

  const ctx = canvas.getContext("2d");

  let tipTimeout = null;
  function showTip(text, duration = 1400) {
    tip.textContent = text;
    tip.classList.add("show");
    if (tipTimeout) clearTimeout(tipTimeout);
    tipTimeout = setTimeout(() => {
      tip.classList.remove("show");
    }, duration);
  }

  function getSpeedMultiplier() {
    if (settings.speed === "slow") return 0.65;
    if (settings.speed === "fast") return 1.45;
    return 1.0;
  }

  function spawnParticle(type, opts = {}) {
    const pad = Math.round(settings.size * 0.36);
    const baseW = settings.size + pad * 2;
    const centerX = baseW / 2;
    state.particles.push({
      type,
      x: opts.x !== undefined ? opts.x : centerX + (Math.random() - 0.5) * (settings.size * 0.42),
      y: opts.y !== undefined ? opts.y : pad + settings.size * 0.12,
      vx: opts.vx !== undefined ? opts.vx : (Math.random() - 0.5) * 14,
      vy: opts.vy !== undefined ? opts.vy : -(18 + Math.random() * 14),
      life: 0,
      maxLife: opts.maxLife || (1050 + Math.random() * 450),
    });
  }

  function enterMode(mode, duration, tipText) {
    state.mode = mode;
    state.modeTimer = 0;
    state.modeDuration = duration;
    state.hopPhase = 0;
    state.particleCooldown = 180;
    state.dustCooldown = 110;
    if (tipText) showTip(tipText, 1300);
  }

  function triggerHappy() {
    enterMode("happy", 2200);
    spawnParticle("heart");
    setTimeout(() => spawnParticle("heart"), 220);
    setTimeout(() => spawnParticle("sparkle"), 420);
    const messages = ["ごきげん", "うれしい", "なでなで", "ぽかぽか"];
    showTip(messages[Math.floor(Math.random() * messages.length)], 1300);
  }

  function toggleSleep() {
    if (state.mode === "sleep") {
      enterMode("stretch", 2200, "ふあ〜 のび");
      spawnParticle("sparkle");
    } else {
      enterMode("sleep", 12000, "おやすみ");
    }
  }

  function forceAction(action) {
    const animal = ANIMALS[settings.animalId] || ANIMALS.cat;
    if (action === "pet") {
      triggerHappy();
    } else if (action === "sleep") {
      enterMode("sleep", 12000, "おやすみ");
    } else if (action === "eat") {
      enterMode("eat", 4800, `${animal.snack || "おやつ"} もぐもぐ`);
    } else if (action === "dance") {
      enterMode("dance", 4400, "るんるん");
      spawnParticle("note");
    } else if (action === "stretch") {
      enterMode("stretch", 2200, "う〜ん のび");
      spawnParticle("sparkle");
    } else if (action === "walk") {
      const doDash = settings.walkRange >= 80 && Math.random() < 0.35;
      enterMode(doDash ? "dash" : "walk", doDash ? 2800 : 5200, doDash ? "かけっこ" : "おさんぽ");
      if (state.walkOffset <= 12) state.walkDir = 1;
      else if (state.walkOffset >= settings.walkRange - 12) state.walkDir = -1;
      else state.walkDir = Math.random() < 0.5 ? 1 : -1;
      state.facingLeft = state.walkDir > 0;
    }
  }

  function pickNextMode() {
    if (state.mode === "sleep") {
      enterMode("stretch", 2200);
      spawnParticle("sparkle");
      return;
    }

    const r = Math.random();
    if (settings.walkRange > 0 && r < 0.27) {
      enterMode("walk", 3200 + Math.random() * 3400);
      if (state.walkOffset <= 12) state.walkDir = 1;
      else if (state.walkOffset >= settings.walkRange - 12) state.walkDir = -1;
      else state.walkDir = Math.random() < 0.5 ? 1 : -1;
      state.facingLeft = state.walkDir > 0;
    } else if (settings.walkRange >= 80 && r < 0.37) {
      enterMode("dash", 1800 + Math.random() * 1400);
      state.walkDir = state.walkOffset <= settings.walkRange / 2 ? 1 : -1;
      state.facingLeft = state.walkDir > 0;
    } else if (r < 0.54) {
      enterMode("groom", 3400 + Math.random() * 2800);
    } else if (r < 0.68) {
      enterMode("eat", 3800 + Math.random() * 2200);
    } else if (r < 0.78) {
      enterMode("dance", 3000 + Math.random() * 1800);
    } else if (r < 0.88) {
      enterMode("idle", 2800 + Math.random() * 2600);
    } else {
      enterMode("sleep", 7500 + Math.random() * 6500);
    }
  }

  function syncCanvasSize() {
    const pad = Math.round(settings.size * 0.36);
    const totalW = settings.size + pad * 2;
    const totalH = settings.size + pad + 10;
    if (canvas.width !== totalW || canvas.height !== totalH) {
      canvas.width = totalW;
      canvas.height = totalH;
      canvas.style.width = `${totalW}px`;
      canvas.style.height = `${totalH}px`;
    }
  }

  function syncPositionAndVisibility() {
    const domain = window.location.hostname || "";
    const muted = Array.isArray(settings.mutedDomains) && settings.mutedDomains.includes(domain);
    state.hiddenForDomain = muted;
    const visible = Boolean(settings.enabled) && !muted;
    wrap.classList.toggle("hidden", !visible);
    wrap.style.opacity = String((settings.opacity ?? 98) / 100);
    wrap.style.bottom = `${settings.bottomOffset ?? 8}px`;
    const clampedWalk = Math.max(0, Math.min(settings.walkRange, state.walkOffset));
    state.walkOffset = clampedWalk;
    wrap.style.right = `${Math.round((settings.rightOffset ?? 18) + clampedWalk)}px`;
  }

  function syncCustomImage() {
    if (
      settings.animalId === "custom" &&
      settings.customSprite &&
      settings.customSprite.mode === "image" &&
      settings.customSprite.dataUrl
    ) {
      if (customImageSrc !== settings.customSprite.dataUrl) {
        customImageSrc = settings.customSprite.dataUrl;
        const img = new Image();
        img.onload = () => {
          customImageObj = img;
        };
        img.src = customImageSrc;
      }
    } else {
      customImageObj = null;
      customImageSrc = null;
    }
  }

  function update(dt) {
    const speedMul = getSpeedMultiplier();
    state.frameTick += dt * speedMul;
    state.modeTimer += dt;
    if (state.curiousCooldown > 0) state.curiousCooldown -= dt;

    // 3-stage natural blink (open -> half -> full -> half -> open)
    state.blinkTimer -= dt;
    if (state.blinkTimer <= 0) {
      if (state.blinkStage === 0) {
        state.blinkStage = 1;
        state.blinkTimer = 55;
      } else if (state.blinkStage === 1) {
        state.blinkStage = 2;
        state.blinkTimer = 110;
      } else if (state.blinkStage === 2) {
        state.blinkStage = 3;
        state.blinkTimer = 55;
      } else {
        state.blinkStage = 0;
        state.blinkTimer = 2100 + Math.random() * 3200;
      }
    }

    if (!state.isDragging) {
      const pad = Math.round(settings.size * 0.36);
      if (state.mode === "walk" || state.mode === "dash") {
        const pxPerSec = (state.mode === "dash" ? 86 : 38) * speedMul;
        if (settings.walkRange > 0) {
          state.walkOffset += (state.walkDir * pxPerSec * dt) / 1000;
          if (state.walkOffset >= settings.walkRange) {
            state.walkOffset = settings.walkRange;
            state.walkDir = -1;
            state.facingLeft = false;
          } else if (state.walkOffset <= 0) {
            state.walkOffset = 0;
            state.walkDir = 1;
            state.facingLeft = true;
          }
          wrap.style.right = `${Math.round((settings.rightOffset ?? 18) + state.walkOffset)}px`;
        }
        if (state.mode === "dash") {
          state.dustCooldown -= dt;
          if (state.dustCooldown <= 0) {
            const footX = state.facingLeft ? pad + settings.size * 0.78 : pad + settings.size * 0.22;
            spawnParticle("dust", {
              x: footX,
              y: pad + settings.size * 0.88,
              vx: state.facingLeft ? 18 : -18,
              vy: -10,
              maxLife: 450,
            });
            state.dustCooldown = 160;
          }
        }
      } else if (state.mode === "sleep") {
        state.particleCooldown -= dt;
        if (state.particleCooldown <= 0) {
          spawnParticle(Math.random() < 0.5 ? "zzzSmall" : "zzzLarge");
          state.particleCooldown = 1150 + Math.random() * 550;
        }
      } else if (state.mode === "eat") {
        state.particleCooldown -= dt;
        if (state.particleCooldown <= 0) {
          spawnParticle("crumb", {
            x: pad + settings.size * 0.5 + (Math.random() - 0.5) * 14,
            y: pad + settings.size * 0.62,
            vx: (Math.random() - 0.5) * 28,
            vy: -14 + Math.random() * 8,
            maxLife: 520,
          });
          state.particleCooldown = 480 + Math.random() * 260;
        }
      } else if (state.mode === "dance") {
        state.hopPhase += dt * 0.011 * speedMul;
        state.particleCooldown -= dt;
        if (state.particleCooldown <= 0) {
          spawnParticle("note");
          state.particleCooldown = 760 + Math.random() * 340;
        }
      } else if (state.mode === "groom") {
        state.particleCooldown -= dt;
        if (state.particleCooldown <= 0) {
          spawnParticle("sparkle", { maxLife: 700 });
          state.particleCooldown = 1400 + Math.random() * 600;
        }
      } else if (state.mode === "happy") {
        state.hopPhase += dt * 0.014;
      }

      if (state.modeTimer >= state.modeDuration) {
        pickNextMode();
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life += dt;
      p.x += (p.vx * dt) / 1000;
      p.y += (p.vy * dt) / 1000;
      if (p.type === "crumb") {
        p.vy += (55 * dt) / 1000;
      }
      if (p.life >= p.maxLife) {
        state.particles.splice(i, 1);
      }
    }
  }

  function selectFrameKey() {
    if (state.mode === "walk") {
      const seq = ["walk1", "walk2", "walk3", "walk4", "walk5", "walk6"];
      return seq[Math.floor(state.frameTick / 115) % seq.length];
    }
    if (state.mode === "dash") {
      const seq = ["walk1", "walk2", "walk3", "walk4", "walk5", "walk6"];
      return seq[Math.floor(state.frameTick / 68) % seq.length];
    }
    if (state.mode === "groom") {
      const seq = ["groom1", "groom2", "groom3", "groom4"];
      return seq[Math.floor(state.frameTick / 250) % seq.length];
    }
    if (state.mode === "eat") {
      const seq = ["eat1", "eat2", "eat3", "eat4"];
      return seq[Math.floor(state.frameTick / 195) % seq.length];
    }
    if (state.mode === "sleep") {
      const seq = ["sleep1", "sleep2", "sleep3", "sleep4"];
      return seq[Math.floor(state.frameTick / 520) % seq.length];
    }
    if (state.mode === "happy") {
      const seq = ["happy1", "happy2", "happy3", "happy4"];
      return seq[Math.floor(state.frameTick / 130) % seq.length];
    }
    if (state.mode === "stretch") {
      const ratio = state.modeTimer / Math.max(1, state.modeDuration);
      if (ratio < 0.18 || ratio > 0.84) return "stretch1";
      if (ratio < 0.36 || ratio > 0.68) return "stretch2";
      return "stretch3";
    }
    if (state.mode === "dance") {
      const seq = ["dance1", "dance2", "dance3", "dance4"];
      return seq[Math.floor(state.frameTick / 155) % seq.length];
    }
    // Fine idle: 3-stage blink + 6-frame smooth ear twitch / sinusoidal tail wave / breath
    if (state.blinkStage === 1 || state.blinkStage === 3) return "blink1";
    if (state.blinkStage === 2) return "blink2";
    const idleSeq = ["idle1", "idle2", "idle3", "idle4", "idle5", "idle6"];
    return idleSeq[Math.floor(state.frameTick / 320) % idleSeq.length];
  }

  function render() {
    syncCanvasSize();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;

    const pad = Math.round(settings.size * 0.36);
    let baseX = pad;
    let baseY = pad;

    // Ground shadow
    const shadowW = settings.size * (state.mode === "stretch" ? 0.68 : 0.56);
    const shadowH = Math.max(3, Math.round(settings.size * 0.08));
    ctx.fillStyle = "rgba(20, 14, 10, 0.20)";
    ctx.beginPath();
    ctx.ellipse(
      pad + settings.size / 2,
      pad + settings.size + 1,
      shadowW / 2,
      shadowH / 2,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Subtle micro-motion offsets complementing the 37 pixel frames
    if (state.mode === "happy") {
      baseY -= Math.abs(Math.sin(state.hopPhase)) * Math.max(4, settings.size * 0.09);
    } else if (state.mode === "dance") {
      baseY -= Math.abs(Math.sin(state.hopPhase)) * Math.max(2, settings.size * 0.05);
    } else if (state.mode === "dash") {
      baseY -= Math.abs(Math.sin(state.frameTick * 0.025)) * Math.max(2, settings.size * 0.04);
    }

    const flipX = !state.facingLeft;

    if (settings.animalId === "custom" && settings.customSprite) {
      if (settings.customSprite.mode === "grid" && settings.customSprite.frame1) {
        const gridLen = settings.customSprite.frame1.length || 24;
        const pixelSize = settings.size / gridLen;
        const useSecond =
          ((state.mode === "walk" || state.mode === "dash" || state.mode === "dance") &&
            Math.floor(state.frameTick / 220) % 2 === 1) ||
          (state.mode === "idle" && state.blinkStage === 2);
        const grid =
          useSecond && settings.customSprite.frame2
            ? settings.customSprite.frame2
            : settings.customSprite.frame1;
        drawGridToCanvas(ctx, grid, settings.customSprite.palette || {}, pixelSize, baseX, baseY, flipX);
      } else if (settings.customSprite.mode === "image" && customImageObj) {
        ctx.save();
        if (flipX) {
          ctx.translate(baseX + settings.size, baseY);
          ctx.scale(-1, 1);
          ctx.drawImage(customImageObj, 0, 0, settings.size, settings.size);
        } else {
          ctx.drawImage(customImageObj, baseX, baseY, settings.size, settings.size);
        }
        ctx.restore();
      }
    } else {
      const animal = ANIMALS[settings.animalId] || ANIMALS.cat;
      const frameKey = selectFrameKey();
      const grid = animal.frames[frameKey] || animal.frames.idle1;
      const pixelSize = settings.size / grid.length;
      drawGridToCanvas(ctx, grid, animal.palette, pixelSize, baseX, baseY, flipX);
    }

    const partPixel = Math.max(2, Math.round(settings.size / 36));
    for (const p of state.particles) {
      const progress = p.life / p.maxLife;
      const alpha = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;
      drawParticle(ctx, p.type, p.x, p.y, partPixel, alpha);
    }
  }

  function loop(ts) {
    if (!state.lastTs) state.lastTs = ts;
    const dt = Math.min(100, ts - state.lastTs);
    state.lastTs = ts;

    if (settings.enabled && !state.hiddenForDomain && !document.hidden) {
      update(dt);
      render();
    }
    state.rafId = requestAnimationFrame(loop);
  }

  window.addEventListener("mousemove", (e) => {
    if (!settings.enabled || state.hiddenForDomain || state.isDragging) return;
    if (state.mode === "sleep" || state.mode === "dash" || state.curiousCooldown > 0) return;
    const rect = wrap.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
    if (dist > 45 && dist < 165) {
      state.facingLeft = e.clientX < cx;
      if (Math.random() < 0.14) {
        spawnParticle("question");
        state.curiousCooldown = 5000;
      } else {
        state.curiousCooldown = 900;
      }
    }
  }, { passive: true });

  wrap.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    state.isDragging = true;
    state.dragStartX = e.clientX;
    state.dragStartOffset = state.walkOffset;
    state.dragMoved = false;
    wrap.classList.add("dragging");
    wrap.setPointerCapture(e.pointerId);
  });

  wrap.addEventListener("pointermove", (e) => {
    if (!state.isDragging) return;
    const dx = state.dragStartX - e.clientX;
    if (Math.abs(dx) > 4) state.dragMoved = true;
    const maxRange = Math.max(settings.walkRange, 360);
    state.walkOffset = Math.max(0, Math.min(maxRange, state.dragStartOffset + dx));
    state.facingLeft = dx >= 0;
    wrap.style.right = `${Math.round((settings.rightOffset ?? 18) + state.walkOffset)}px`;
  });

  wrap.addEventListener("pointerup", (e) => {
    if (!state.isDragging) return;
    state.isDragging = false;
    wrap.classList.remove("dragging");
    try {
      wrap.releasePointerCapture(e.pointerId);
    } catch (_) {}
    if (!state.dragMoved) {
      triggerHappy();
    }
  });

  wrap.addEventListener("dblclick", (e) => {
    e.preventDefault();
    toggleSleep();
  });

  function applySettings(next) {
    settings = { ...DEFAULT_SETTINGS, ...next };
    syncCustomImage();
    syncCanvasSize();
    syncPositionAndVisibility();
  }

  chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
    applySettings(stored);
    if (!document.getElementById("pixel-pet-corner-host")) {
      document.documentElement.appendChild(host);
    }
    if (!state.rafId) {
      state.rafId = requestAnimationFrame(loop);
    }
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    const patch = {};
    for (const [key, val] of Object.entries(changes)) {
      patch[key] = val.newValue;
    }
    applySettings({ ...settings, ...patch });
  });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === "PET_ACTION") {
      forceAction(msg.action);
      sendResponse({ ok: true });
    }
  });
})();
