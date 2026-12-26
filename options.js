// Pixel Pet Corner v2 - 24x24 Custom Pixel Editor & Image Uploader
(() => {
  const { ANIMALS, DEFAULT_SETTINGS } = window.PixelPetSprites;

  const pixelCanvas = document.getElementById("pixel-canvas");
  const pctx = pixelCanvas.getContext("2d");
  const previewCanvas = document.getElementById("preview-canvas");
  const vctx = previewCanvas.getContext("2d");
  const swatchesEl = document.getElementById("swatches");
  const customColorInput = document.getElementById("custom-color");
  const eraserBtn = document.getElementById("eraser-btn");
  const copyFrameBtn = document.getElementById("copy-frame-btn");
  const clearFrameBtn = document.getElementById("clear-frame-btn");
  const saveGridBtn = document.getElementById("save-grid-btn");
  const imageUpload = document.getElementById("image-upload");
  const saveImageBtn = document.getElementById("save-image-btn");
  const templateSelect = document.getElementById("template-select");
  const loadTemplateBtn = document.getElementById("load-template-btn");
  const statusMsg = document.getElementById("status-msg");

  const PRESET_COLORS = [
    "#3a251d",
    "#ffffff",
    "#f4a55a",
    "#e86f34",
    "#ad7a4f",
    "#f598ab",
    "#3b4f70",
    "#58a846",
    "#f7c53b",
    "#d94848",
  ];

  const GRID_N = 24;
  const CELL = 16; // 24 * 16 = 384px
  let activeFrame = 1;
  let currentColor = PRESET_COLORS[0];
  let isErasing = false;
  let isDrawing = false;
  let uploadedDataUrl = null;

  function makeEmptyFrame() {
    return Array.from({ length: GRID_N }, () => Array(GRID_N).fill(null));
  }

  let frame1 = makeEmptyFrame();
  let frame2 = makeEmptyFrame();

  function getActiveGrid() {
    return activeFrame === 1 ? frame1 : frame2;
  }

  function setStatus(text) {
    statusMsg.textContent = text;
    setTimeout(() => {
      if (statusMsg.textContent === text) statusMsg.textContent = "";
    }, 2400);
  }

  function renderEditor() {
    pctx.clearRect(0, 0, 384, 384);
    const grid = getActiveGrid();
    for (let y = 0; y < GRID_N; y++) {
      for (let x = 0; x < GRID_N; x++) {
        pctx.fillStyle = (x + y) % 2 === 0 ? "#fbf9f6" : "#f0ebe3";
        pctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        if (grid[y][x]) {
          pctx.fillStyle = grid[y][x];
          pctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        }
        pctx.strokeStyle = "rgba(80, 60, 45, 0.1)";
        pctx.strokeRect(x * CELL + 0.5, y * CELL + 0.5, CELL - 1, CELL - 1);
      }
    }
  }

  function paintCellFromEvent(e) {
    const rect = pixelCanvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * GRID_N);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * GRID_N);
    if (x < 0 || x >= GRID_N || y < 0 || y >= GRID_N) return;
    getActiveGrid()[y][x] = isErasing ? null : currentColor;
    renderEditor();
  }

  pixelCanvas.addEventListener("pointerdown", (e) => {
    isDrawing = true;
    pixelCanvas.setPointerCapture(e.pointerId);
    paintCellFromEvent(e);
  });

  pixelCanvas.addEventListener("pointermove", (e) => {
    if (!isDrawing) return;
    paintCellFromEvent(e);
  });

  pixelCanvas.addEventListener("pointerup", (e) => {
    isDrawing = false;
    try {
      pixelCanvas.releasePointerCapture(e.pointerId);
    } catch (_) {}
  });

  function renderSwatches() {
    swatchesEl.innerHTML = "";
    PRESET_COLORS.forEach((hex) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `swatch${!isErasing && currentColor === hex ? " active" : ""}`;
      btn.style.background = hex;
      btn.title = hex;
      btn.addEventListener("click", () => {
        isErasing = false;
        currentColor = hex;
        customColorInput.value = hex;
        eraserBtn.classList.remove("active");
        renderSwatches();
      });
      swatchesEl.appendChild(btn);
    });
  }

  customColorInput.addEventListener("input", () => {
    isErasing = false;
    currentColor = customColorInput.value;
    eraserBtn.classList.remove("active");
    renderSwatches();
  });

  eraserBtn.addEventListener("click", () => {
    isErasing = !isErasing;
    eraserBtn.classList.toggle("active", isErasing);
    renderSwatches();
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFrame = Number(btn.dataset.frame);
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      renderEditor();
    });
  });

  copyFrameBtn.addEventListener("click", () => {
    frame2 = frame1.map((row) => [...row]);
    setStatus("フレーム1をフレーム2にコピーしました");
  });

  clearFrameBtn.addEventListener("click", () => {
    if (activeFrame === 1) frame1 = makeEmptyFrame();
    else frame2 = makeEmptyFrame();
    renderEditor();
  });

  function serializeGridFrames() {
    const colorToKey = new Map();
    const palette = {};
    let keyIndex = 0;
    const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

    function encode(grid) {
      return grid.map((row) =>
        row
          .map((hex) => {
            if (!hex) return ".";
            if (!colorToKey.has(hex)) {
              const key = alphabet[keyIndex++] || "z";
              colorToKey.set(hex, key);
              palette[key] = hex;
            }
            return colorToKey.get(hex);
          })
          .join("")
      );
    }

    return {
      mode: "grid",
      palette,
      frame1: encode(frame1),
      frame2: encode(frame2),
    };
  }

  function loadTemplate(animalId) {
    const animal = ANIMALS[animalId];
    if (!animal) return;
    const decode = (rows) =>
      rows.map((row) =>
        Array.from(row).map((ch) => (ch === "." ? null : animal.palette[ch] || null))
      );
    frame1 = decode(animal.frames.idle1);
    frame2 = decode(animal.frames.walk1);
    renderEditor();
    setStatus(`${animal.name} を読み込みました`);
  }

  saveGridBtn.addEventListener("click", () => {
    const customSprite = serializeGridFrames();
    chrome.storage.local.set({ animalId: "custom", customSprite }, () => {
      setStatus("カスタムドット絵を保存して適用しました");
    });
  });

  imageUpload.addEventListener("change", () => {
    const file = imageUpload.files && imageUpload.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      uploadedDataUrl = String(reader.result);
      saveImageBtn.disabled = false;
      setStatus("画像を読み込みました。ボタンを押して適用してください");
    };
    reader.readAsDataURL(file);
  });

  saveImageBtn.addEventListener("click", () => {
    if (!uploadedDataUrl) return;
    chrome.storage.local.set(
      {
        animalId: "custom",
        customSprite: { mode: "image", dataUrl: uploadedDataUrl },
      },
      () => {
        setStatus("アップロード画像を保存して適用しました");
      }
    );
  });

  for (const [id, data] of Object.entries(ANIMALS)) {
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = data.name;
    templateSelect.appendChild(opt);
  }
  loadTemplateBtn.addEventListener("click", () => loadTemplate(templateSelect.value));

  let previewToggle = false;
  setInterval(() => {
    previewToggle = !previewToggle;
    vctx.clearRect(0, 0, 96, 96);
    vctx.imageSmoothingEnabled = false;
    const grid = previewToggle ? frame2 : frame1;
    const pxScale = 96 / grid.length;
    for (let y = 0; y < grid.length; y++) {
      for (let x = 0; x < grid[y].length; x++) {
        if (grid[y][x]) {
          vctx.fillStyle = grid[y][x];
          vctx.fillRect(x * pxScale, y * pxScale, Math.ceil(pxScale), Math.ceil(pxScale));
        }
      }
    }
  }, 420);

  chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
    if (
      stored.customSprite &&
      stored.customSprite.mode === "grid" &&
      stored.customSprite.frame1 &&
      stored.customSprite.frame1.length === GRID_N
    ) {
      const pal = stored.customSprite.palette || {};
      const decode = (rows) =>
        rows.map((row) => Array.from(row).map((ch) => (ch === "." ? null : pal[ch] || null)));
      frame1 = decode(stored.customSprite.frame1);
      frame2 = stored.customSprite.frame2 ? decode(stored.customSprite.frame2) : frame1.map((r) => [...r]);
    } else {
      loadTemplate("cat");
    }
    renderSwatches();
    renderEditor();
  });
})();
