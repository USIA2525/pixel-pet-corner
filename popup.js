// Pixel Pet Corner v2 - Popup UI Controller
(() => {
  const { ANIMALS, DEFAULT_SETTINGS, drawGridToCanvas } = window.PixelPetSprites;

  const toggleEnabled = document.getElementById("toggle-enabled");
  const animalGrid = document.getElementById("animal-grid");
  const sizeRange = document.getElementById("size-range");
  const sizeValue = document.getElementById("size-value");
  const walkRange = document.getElementById("walk-range");
  const walkValue = document.getElementById("walk-value");
  const opacityRange = document.getElementById("opacity-range");
  const opacityValue = document.getElementById("opacity-value");
  const speedGroup = document.getElementById("speed-group");
  const muteSiteBtn = document.getElementById("mute-site-btn");
  const openEditorBtn = document.getElementById("open-editor-btn");

  let settings = { ...DEFAULT_SETTINGS };
  let currentDomain = "";

  function savePatch(patch) {
    settings = { ...settings, ...patch };
    chrome.storage.local.set(patch);
  }

  function renderAnimalCards() {
    animalGrid.innerHTML = "";
    const entries = Object.entries(ANIMALS);

    for (const [id, data] of entries) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `animal-card${settings.animalId === id ? " active" : ""}`;

      const cv = document.createElement("canvas");
      cv.width = 96;
      cv.height = 96;
      const ctx = cv.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      const grid = data.frames.idle1;
      drawGridToCanvas(ctx, grid, data.palette, 96 / grid.length, 0, 0, false);

      const name = document.createElement("span");
      name.className = "animal-name";
      name.textContent = data.name;

      btn.appendChild(cv);
      btn.appendChild(name);
      btn.addEventListener("click", () => {
        savePatch({ animalId: id });
        renderAnimalCards();
      });
      animalGrid.appendChild(btn);
    }

    // Custom animal slot
    const customBtn = document.createElement("button");
    customBtn.type = "button";
    customBtn.className = `animal-card${settings.animalId === "custom" ? " active" : ""}`;
    const cv = document.createElement("canvas");
    cv.width = 48;
    cv.height = 48;
    const ctx = cv.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    if (settings.customSprite && settings.customSprite.mode === "grid" && settings.customSprite.frame1) {
      const g = settings.customSprite.frame1;
      drawGridToCanvas(ctx, g, settings.customSprite.palette || {}, 48 / g.length, 0, 0, false);
    } else if (settings.customSprite && settings.customSprite.mode === "image" && settings.customSprite.dataUrl) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, 48, 48);
      img.src = settings.customSprite.dataUrl;
    } else {
      ctx.fillStyle = "#c9b8a5";
      ctx.fillRect(21, 11, 6, 26);
      ctx.fillRect(11, 21, 26, 6);
    }

    const cname = document.createElement("span");
    cname.className = "animal-name";
    cname.textContent = "カスタム";

    customBtn.appendChild(cv);
    customBtn.appendChild(cname);
    customBtn.addEventListener("click", () => {
      if (!settings.customSprite) {
        chrome.runtime.openOptionsPage();
        return;
      }
      savePatch({ animalId: "custom" });
      renderAnimalCards();
    });
    animalGrid.appendChild(customBtn);
  }

  function renderControls() {
    toggleEnabled.checked = Boolean(settings.enabled);
    sizeRange.value = String(settings.size);
    sizeValue.textContent = `${settings.size}px`;
    walkRange.value = String(settings.walkRange);
    walkValue.textContent = settings.walkRange === 0 ? "固定" : `${settings.walkRange}px`;
    opacityRange.value = String(settings.opacity);
    opacityValue.textContent = `${settings.opacity}%`;

    speedGroup.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.speed === settings.speed);
    });

    if (!currentDomain) {
      muteSiteBtn.disabled = true;
      muteSiteBtn.textContent = "このページでは切り替え不可";
    } else {
      const muted = Array.isArray(settings.mutedDomains) && settings.mutedDomains.includes(currentDomain);
      muteSiteBtn.disabled = false;
      muteSiteBtn.textContent = muted
        ? `${currentDomain} で再表示する`
        : `${currentDomain} では非表示にする`;
    }
  }

  toggleEnabled.addEventListener("change", () => {
    savePatch({ enabled: toggleEnabled.checked });
  });

  sizeRange.addEventListener("input", () => {
    const val = Number(sizeRange.value);
    sizeValue.textContent = `${val}px`;
    savePatch({ size: val });
  });

  walkRange.addEventListener("input", () => {
    const val = Number(walkRange.value);
    walkValue.textContent = val === 0 ? "固定" : `${val}px`;
    savePatch({ walkRange: val });
  });

  opacityRange.addEventListener("input", () => {
    const val = Number(opacityRange.value);
    opacityValue.textContent = `${val}%`;
    savePatch({ opacity: val });
  });

  speedGroup.addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    savePatch({ speed: btn.dataset.speed });
    renderControls();
  });

  document.querySelectorAll(".action-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.action;
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0] && tabs[0].id) {
          chrome.tabs.sendMessage(tabs[0].id, { type: "PET_ACTION", action }, () => {
            void chrome.runtime.lastError;
          });
        }
      });
    });
  });

  muteSiteBtn.addEventListener("click", () => {
    if (!currentDomain) return;
    const list = Array.isArray(settings.mutedDomains) ? [...settings.mutedDomains] : [];
    const idx = list.indexOf(currentDomain);
    if (idx >= 0) list.splice(idx, 1);
    else list.push(currentDomain);
    savePatch({ mutedDomains: list });
    renderControls();
  });

  openEditorBtn.addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
  });

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    try {
      if (tabs[0] && tabs[0].url && /^https?:/.test(tabs[0].url)) {
        currentDomain = new URL(tabs[0].url).hostname;
      }
    } catch (_) {}

    chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
      settings = { ...DEFAULT_SETTINGS, ...stored };
      renderAnimalCards();
      renderControls();
    });
  });
})();
