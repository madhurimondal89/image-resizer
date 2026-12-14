const MAX_FILES = 20;
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB
const DPI = 300;

// DOM Elements
const uploadArea = document.getElementById('upload-area');
const fileInput = document.getElementById('file-input');
const fileListSection = document.getElementById('file-list-section');
const fileList = document.getElementById('file-list');
const queueSummary = document.getElementById('queue-summary');
const addMoreBtn = document.getElementById('add-more-btn');
const clearAllBtn = document.getElementById('clear-all-btn');
const resizeControls = document.getElementById('resize-controls');
const actionButtons = document.getElementById('action-buttons');
const downloadAllBtn = document.getElementById('download-all-btn');
const resetBtn = document.getElementById('reset-btn');

// Mode & Control Elements
const modeTabs = document.querySelectorAll('.mode-tab');
const panelDimensions = document.getElementById('panel-dimensions');
const panelPercentage = document.getElementById('panel-percentage');
const panelPresets = document.getElementById('panel-presets');

const widthInput = document.getElementById('width-input');
const heightInput = document.getElementById('height-input');
const unitSelect = document.getElementById('unit-select');
const aspectLockBtn = document.getElementById('aspect-lock-btn');
const noEnlargeCheckbox = document.getElementById('no-enlarge-checkbox');
const fitModeSelect = document.getElementById('fit-mode-select');
const cropPosSelect = document.getElementById('crop-pos-select');

const percentageSlider = document.getElementById('percentage-slider');
const percentageValue = document.getElementById('percentage-value');
const percentageChips = document.querySelectorAll('#percentage-chips .chip-btn');
const presetChips = document.querySelectorAll('.preset-chip');
const presetFitSelect = document.getElementById('preset-fit-select');
const padBgSelect = document.getElementById('pad-bg-select');
const dpi300Checkbox = document.getElementById('dpi-300-checkbox');

const formatSelect = document.getElementById('format-select');
const qualitySlider = document.getElementById('quality-slider');
const qualityValue = document.getElementById('quality-value');
const targetKbInput = document.getElementById('target-kb-input');
const filenameModeSelect = document.getElementById('filename-mode-select');
const customSuffixGroup = document.getElementById('custom-suffix-group');
const customSuffixInput = document.getElementById('custom-suffix-input');
const toastContainer = document.getElementById('toast-container');
const rotateBtn = document.getElementById('rotate-btn');
const flipHBtn = document.getElementById('flip-h-btn');
const flipVBtn = document.getElementById('flip-v-btn');
const bgColorInput = document.getElementById('bg-color-input');

// Compare Modal Elements
const compareModal = document.getElementById('compare-modal');
const closeCompareBtn = document.getElementById('close-compare-btn');
const compareModalTitle = document.getElementById('compare-modal-title');
const compareOrigLabel = document.getElementById('compare-orig-label');
const compareNewLabel = document.getElementById('compare-new-label');
const compareOrigImg = document.getElementById('compare-orig-img');
const compareNewImg = document.getElementById('compare-new-img');
const splitBeforeWrap = document.getElementById('split-before-wrap');
const splitDivider = document.getElementById('split-divider');
const splitRange = document.getElementById('split-range');

// State
let items = []; // { id, file, img, width, height, thumbUrl, result: { blob, filename, width, height } | null }
let nextId = 1;
let state = {
    mode: 'dimensions', // 'dimensions' | 'percentage' | 'presets'
    aspectLocked: true,
    noEnlarge: true,
    fitMode: 'contain',
    cropPos: 'center',
    unit: 'px',
    percentage: 50,
    presetWidth: 1080,
    presetHeight: 1080,
    presetFit: 'pad',
    padBg: 'color',
    embed300Dpi: true,
    format: 'original',
    quality: 90,
    targetKb: null,
    filenameMode: 'dims',
    customSuffix: '_resized',
    rotation: 0, // 0, 90, 180, 270
    flipH: false,
    flipV: false,
    bgColor: '#ffffff'
};

let renderGeneration = 0;
let debounceTimer = null;

// Utilities
function showToast(message, isError = false) {
    if (!toastContainer) return;
    const toast = document.createElement('div');
    toast.className = `toast${isError ? ' toast-error' : ''}`;
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => {
        toast.remove();
    }, 3600);
}

function formatBytes(bytes, decimals = 1) {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
}

function toPixels(value, unit) {
    if (!value || value <= 0) return null;
    if (unit === 'in') return Math.round(value * DPI);
    if (unit === 'cm') return Math.round((value / 2.54) * DPI);
    return Math.round(value);
}

function fromPixels(px, unit) {
    if (!px) return '';
    if (unit === 'in') return Number((px / DPI).toFixed(2));
    if (unit === 'cm') return Number(((px / DPI) * 2.54).toFixed(2));
    return Math.round(px);
}

function loadImageFile(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => resolve({ img, url });
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error(`Failed to decode ${file.name}`));
        };
        img.src = url;
    });
}

// Upload & Drag-and-Drop
uploadArea.addEventListener('click', () => fileInput.click());
uploadArea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
    }
});
uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('drag-over');
});
uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('drag-over'));
uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');
    handleFiles(e.dataTransfer.files);
});
fileInput.addEventListener('change', (e) => {
    handleFiles(e.target.files);
    fileInput.value = '';
});
addMoreBtn.addEventListener('click', () => fileInput.click());
clearAllBtn.addEventListener('click', resetUI);
resetBtn.addEventListener('click', resetUI);

window.addEventListener('paste', (e) => {
    const clipItems = e.clipboardData && e.clipboardData.items;
    if (!clipItems) return;
    const pastedFiles = [];
    for (const item of clipItems) {
        if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
                const ext = file.type.split('/')[1] || 'png';
                const named = new File([file], `pasted-image-${Date.now()}.${ext}`, { type: file.type });
                pastedFiles.push(named);
            }
        }
    }
    if (pastedFiles.length > 0) {
        e.preventDefault();
        handleFiles(pastedFiles);
    }
});

async function handleFiles(fileListInput) {
    const incoming = Array.from(fileListInput).filter(f => f.type.startsWith('image/'));
    if (incoming.length === 0) return;

    const availableSlots = MAX_FILES - items.length;
    if (availableSlots <= 0) {
        showToast(`Maximum of ${MAX_FILES} images reached.`, true);
        return;
    }

    const sliced = incoming.slice(0, availableSlots);
    if (incoming.length > availableSlots) {
        showToast(`Only ${availableSlots} more image(s) added (max ${MAX_FILES}).`);
    }

    const valid = sliced.filter(f => {
        if (f.size > MAX_FILE_SIZE) {
            showToast(`${f.name} exceeds the 25MB limit and was skipped.`, true);
            return false;
        }
        return true;
    });
    if (valid.length === 0) return;

    const loaded = [];
    for (const file of valid) {
        try {
            const { img, url } = await loadImageFile(file);
            loaded.push({
                id: nextId++,
                file,
                img,
                thumbUrl: url,
                width: img.naturalWidth || img.width,
                height: img.naturalHeight || img.height,
                result: null
            });
        } catch (err) {
            console.error(err);
        }
    }

    if (loaded.length === 0) return;

    const wasEmpty = items.length === 0;
    items.push(...loaded);

    if (wasEmpty && items.length > 0) {
        // Initialize dimension inputs from first image
        const first = items[0];
        widthInput.value = fromPixels(first.width, state.unit);
        heightInput.value = fromPixels(first.height, state.unit);
    }

    uploadArea.style.display = 'none';
    fileListSection.style.display = 'block';
    resizeControls.style.display = 'flex';
    actionButtons.style.display = 'flex';

    renderFileList();
    scheduleProcessAll();
}

function getEffectiveSourceDims(item) {
    const rotated = state.rotation === 90 || state.rotation === 270;
    return {
        w: rotated ? item.height : item.width,
        h: rotated ? item.width : item.height
    };
}

function renderFileList() {
    fileList.innerHTML = '';
    items.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'file-item';
        row.id = `file-item-${item.id}`;
        row.innerHTML = `
            <img class="file-item-thumbnail" src="${item.thumbUrl}" alt="${escapeHtml(item.file.name)}">
            <div class="file-item-details">
                <div class="file-item-name" title="${escapeHtml(item.file.name)}">${escapeHtml(item.file.name)}</div>
                <div class="file-item-meta">
                    <span>${item.width}×${item.height} · ${formatBytes(item.file.size)}</span>
                    <span class="arrow">→</span>
                    <span class="resized-badge" id="result-meta-${item.id}">Pending...</span>
                </div>
            </div>
            <div class="file-item-actions">
                <div class="loader" id="loader-${item.id}"></div>
                <button type="button" class="icon-btn compare-btn" data-id="${item.id}" title="Compare Before &amp; After" aria-label="Compare before and after">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                </button>
                <button type="button" class="download-single-btn" data-id="${item.id}">Download</button>
                <button type="button" class="icon-btn remove-btn" data-id="${item.id}" title="Remove image" aria-label="Remove image">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
            </div>
        `;
        fileList.appendChild(row);
    });

    updateQueueSummary();
}

function updateQueueSummary() {
    const count = items.length;
    const totalOrig = items.reduce((sum, it) => sum + it.file.size, 0);
    const allReady = items.every(it => it.result);
    if (allReady && count > 0) {
        const totalNew = items.reduce((sum, it) => sum + it.result.blob.size, 0);
        queueSummary.textContent = `${count} image${count > 1 ? 's' : ''} · ${formatBytes(totalOrig)} → ${formatBytes(totalNew)}`;
    } else {
        queueSummary.textContent = `${count} image${count > 1 ? 's' : ''} (${formatBytes(totalOrig)})`;
    }
    downloadAllBtn.textContent = count === 1 ? 'Download Resized Image' : `Download All (${count} ZIP)`;
}

function escapeHtml(str) {
    return str.replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
}

// Mode Switching
modeTabs.forEach(tab => {
    tab.addEventListener('click', () => {
        modeTabs.forEach(t => {
            t.classList.remove('active');
            t.setAttribute('aria-selected', 'false');
        });
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');

        state.mode = tab.dataset.mode;
        panelDimensions.hidden = state.mode !== 'dimensions';
        panelPercentage.hidden = state.mode !== 'percentage';
        panelPresets.hidden = state.mode !== 'presets';

        scheduleProcessAll();
    });
});

// Aspect Ratio Lock & Dimension Inputs
aspectLockBtn.addEventListener('click', () => {
    state.aspectLocked = !state.aspectLocked;
    aspectLockBtn.classList.toggle('locked', state.aspectLocked);
    aspectLockBtn.setAttribute('aria-pressed', String(state.aspectLocked));
    if (state.aspectLocked && items.length > 0 && widthInput.value) {
        syncPairedDimension('width');
    }
    scheduleProcessAll();
});

function syncPairedDimension(changed) {
    if (!state.aspectLocked || items.length === 0) return;
    const src = getEffectiveSourceDims(items[0]);
    const ratio = src.w / src.h;

    if (changed === 'width') {
        const wPx = toPixels(parseFloat(widthInput.value), state.unit);
        if (wPx) {
            heightInput.value = fromPixels(Math.max(1, Math.round(wPx / ratio)), state.unit);
        } else {
            heightInput.value = '';
        }
    } else {
        const hPx = toPixels(parseFloat(heightInput.value), state.unit);
        if (hPx) {
            widthInput.value = fromPixels(Math.max(1, Math.round(hPx * ratio)), state.unit);
        } else {
            widthInput.value = '';
        }
    }
}

widthInput.addEventListener('input', () => {
    syncPairedDimension('width');
    scheduleProcessAll(220);
});

heightInput.addEventListener('input', () => {
    syncPairedDimension('height');
    scheduleProcessAll(220);
});

unitSelect.addEventListener('change', () => {
    const oldUnit = state.unit;
    const newUnit = unitSelect.value;
    const wPx = toPixels(parseFloat(widthInput.value), oldUnit);
    const hPx = toPixels(parseFloat(heightInput.value), oldUnit);
    state.unit = newUnit;
    widthInput.value = wPx ? fromPixels(wPx, newUnit) : '';
    heightInput.value = hPx ? fromPixels(hPx, newUnit) : '';
});

noEnlargeCheckbox.addEventListener('change', () => {
    state.noEnlarge = noEnlargeCheckbox.checked;
    scheduleProcessAll();
});

fitModeSelect.addEventListener('change', () => {
    state.fitMode = fitModeSelect.value;
    scheduleProcessAll();
});

cropPosSelect.addEventListener('change', () => {
    state.cropPos = cropPosSelect.value;
    scheduleProcessAll();
});

// Percentage Controls
percentageSlider.addEventListener('input', () => {
    state.percentage = parseInt(percentageSlider.value, 10);
    percentageValue.textContent = `${state.percentage}%`;
    percentageChips.forEach(c => c.classList.toggle('active', parseInt(c.dataset.pct, 10) === state.percentage));
    scheduleProcessAll(180);
});

percentageChips.forEach(chip => {
    chip.addEventListener('click', () => {
        const pct = parseInt(chip.dataset.pct, 10);
        state.percentage = pct;
        percentageSlider.value = pct;
        percentageValue.textContent = `${pct}%`;
        percentageChips.forEach(c => c.classList.toggle('active', c === chip));
        scheduleProcessAll();
    });
});

// Preset Chips & Preset Fit
presetFitSelect.addEventListener('change', () => {
    state.presetFit = presetFitSelect.value;
    scheduleProcessAll();
});

padBgSelect.addEventListener('change', () => {
    state.padBg = padBgSelect.value;
    scheduleProcessAll();
});

dpi300Checkbox.addEventListener('change', () => {
    state.embed300Dpi = dpi300Checkbox.checked;
    scheduleProcessAll();
});

presetChips.forEach(chip => {
    chip.addEventListener('click', () => {
        presetChips.forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        state.presetWidth = parseInt(chip.dataset.w, 10);
        state.presetHeight = parseInt(chip.dataset.h, 10);
        state.presetFit = presetFitSelect.value;
        scheduleProcessAll();
    });
});

// Output & Transform Controls
formatSelect.addEventListener('change', () => {
    state.format = formatSelect.value;
    scheduleProcessAll();
});

qualitySlider.addEventListener('input', () => {
    state.quality = parseInt(qualitySlider.value, 10);
    qualityValue.textContent = `${state.quality}%`;
    scheduleProcessAll(200);
});

targetKbInput.addEventListener('input', () => {
    const val = parseInt(targetKbInput.value, 10);
    state.targetKb = val > 0 ? val : null;
    scheduleProcessAll(280);
});

filenameModeSelect.addEventListener('change', () => {
    state.filenameMode = filenameModeSelect.value;
    customSuffixGroup.hidden = state.filenameMode !== 'suffix';
    scheduleProcessAll();
});

customSuffixInput.addEventListener('input', () => {
    state.customSuffix = customSuffixInput.value.trim();
    scheduleProcessAll(220);
});

rotateBtn.addEventListener('click', () => {
    state.rotation = (state.rotation + 90) % 360;
    if (items.length > 0 && state.aspectLocked && state.mode === 'dimensions') {
        const tmp = widthInput.value;
        widthInput.value = heightInput.value;
        heightInput.value = tmp;
    }
    scheduleProcessAll();
});

flipHBtn.addEventListener('click', () => {
    state.flipH = !state.flipH;
    flipHBtn.classList.toggle('locked', state.flipH);
    scheduleProcessAll();
});

flipVBtn.addEventListener('click', () => {
    state.flipV = !state.flipV;
    flipVBtn.classList.toggle('locked', state.flipV);
    scheduleProcessAll();
});

bgColorInput.addEventListener('input', () => {
    state.bgColor = bgColorInput.value;
    scheduleProcessAll(200);
});

// Core Canvas Processing Engine
function getTransformedSourceCanvas(item) {
    const srcW = item.width;
    const srcH = item.height;
    const rotated = state.rotation === 90 || state.rotation === 270;
    const outW = rotated ? srcH : srcW;
    const outH = rotated ? srcW : srcH;

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');

    ctx.translate(outW / 2, outH / 2);
    if (state.rotation) ctx.rotate((state.rotation * Math.PI) / 180);
    ctx.scale(state.flipH ? -1 : 1, state.flipV ? -1 : 1);
    ctx.drawImage(item.img, -srcW / 2, -srcH / 2, srcW, srcH);

    return canvas;
}

/**
 * Multi-step high-quality downsampler to prevent aliasing on large reductions.
 */
function drawScaled(sourceCanvas, targetW, targetH) {
    let curCanvas = sourceCanvas;
    let curW = sourceCanvas.width;
    let curH = sourceCanvas.height;

    while (curW * 0.5 > targetW && curH * 0.5 > targetH) {
        const nextW = Math.max(targetW, Math.floor(curW * 0.5));
        const nextH = Math.max(targetH, Math.floor(curH * 0.5));
        const stepCanvas = document.createElement('canvas');
        stepCanvas.width = nextW;
        stepCanvas.height = nextH;
        const sctx = stepCanvas.getContext('2d');
        sctx.imageSmoothingEnabled = true;
        sctx.imageSmoothingQuality = 'high';
        sctx.drawImage(curCanvas, 0, 0, nextW, nextH);
        curCanvas = stepCanvas;
        curW = nextW;
        curH = nextH;
    }

    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = targetW;
    finalCanvas.height = targetH;
    const fctx = finalCanvas.getContext('2d');
    fctx.imageSmoothingEnabled = true;
    fctx.imageSmoothingQuality = 'high';
    fctx.drawImage(curCanvas, 0, 0, targetW, targetH);
    return finalCanvas;
}

function resolveTargetGeometry(srcW, srcH) {
    if (state.mode === 'percentage') {
        const scale = state.percentage / 100;
        const w = Math.max(1, Math.round(srcW * scale));
        const h = Math.max(1, Math.round(srcH * scale));
        return { canvasW: w, canvasH: h, fit: 'stretch' };
    }

    if (state.mode === 'presets') {
        return {
            canvasW: state.presetWidth,
            canvasH: state.presetHeight,
            fit: state.presetFit
        };
    }

    // Dimensions mode
    let reqW = toPixels(parseFloat(widthInput.value), state.unit);
    let reqH = toPixels(parseFloat(heightInput.value), state.unit);

    if (!reqW && !reqH) {
        return { canvasW: srcW, canvasH: srcH, fit: 'stretch' };
    }
    if (reqW && !reqH) {
        reqH = Math.max(1, Math.round((reqW / srcW) * srcH));
    } else if (!reqW && reqH) {
        reqW = Math.max(1, Math.round((reqH / srcH) * srcW));
    }

    if (state.noEnlarge) {
        if (state.fitMode === 'contain') {
            const scale = Math.min(1, reqW / srcW, reqH / srcH);
            return {
                canvasW: Math.max(1, Math.round(srcW * scale)),
                canvasH: Math.max(1, Math.round(srcH * scale)),
                fit: 'stretch'
            };
        }
        reqW = Math.min(reqW, srcW);
        reqH = Math.min(reqH, srcH);
    }

    return { canvasW: reqW, canvasH: reqH, fit: state.fitMode };
}

function resolveOutputFormat(file) {
    if (state.format !== 'original') {
        const extMap = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
        return { mime: state.format, ext: extMap[state.format] || 'jpg' };
    }
    if (file.type === 'image/png') return { mime: 'image/png', ext: 'png' };
    if (file.type === 'image/webp') return { mime: 'image/webp', ext: 'webp' };
    return { mime: 'image/jpeg', ext: 'jpg' };
}

function canvasToBlob(canvas, mime, qualityRatio) {
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            blob => (blob ? resolve(blob) : reject(new Error('Export failed'))),
            mime,
            qualityRatio
        );
    });
}

async function encodeToTargetSize(canvas, mime, initialQuality, targetKb) {
    const firstBlob = await canvasToBlob(canvas, mime, initialQuality);
    if (!targetKb) return firstBlob;

    const targetBytes = targetKb * 1024;
    if (firstBlob.size <= targetBytes) return firstBlob;

    if (mime === 'image/png') {
        let bestBlob = firstBlob;
        for (const step of [8, 16, 32]) {
            const copy = document.createElement('canvas');
            copy.width = canvas.width;
            copy.height = canvas.height;
            const cctx = copy.getContext('2d');
            cctx.drawImage(canvas, 0, 0);
            const imgData = cctx.getImageData(0, 0, copy.width, copy.height);
            const d = imgData.data;
            for (let i = 0; i < d.length; i += 4) {
                d[i] = Math.round(d[i] / step) * step;
                d[i + 1] = Math.round(d[i + 1] / step) * step;
                d[i + 2] = Math.round(d[i + 2] / step) * step;
            }
            cctx.putImageData(imgData, 0, 0);
            const candidate = await canvasToBlob(copy, 'image/png', 1);
            if (candidate.size < bestBlob.size) bestBlob = candidate;
            if (bestBlob.size <= targetBytes) break;
        }
        return bestBlob;
    }

    let low = 0.05;
    let high = initialQuality;
    let bestBlob = await canvasToBlob(canvas, mime, low);
    if (bestBlob.size > targetBytes) return bestBlob;

    for (let iter = 0; iter < 7; iter++) {
        const mid = (low + high) / 2;
        const candidate = await canvasToBlob(canvas, mime, mid);
        if (candidate.size <= targetBytes) {
            bestBlob = candidate;
            low = mid;
        } else {
            high = mid;
        }
    }
    return bestBlob;
}

async function processItem(item) {
    const srcCanvas = getTransformedSourceCanvas(item);
    const srcW = srcCanvas.width;
    const srcH = srcCanvas.height;
    const { canvasW, canvasH, fit } = resolveTargetGeometry(srcW, srcH);
    let { mime, ext } = resolveOutputFormat(item.file);
    if (fit === 'pad' && state.padBg === 'transparent' && state.format === 'original') {
        mime = 'image/png';
        ext = 'png';
    }

    let outCanvas;

    if (fit === 'contain') {
        const scale = Math.min(canvasW / srcW, canvasH / srcH);
        const drawW = Math.max(1, Math.round(srcW * scale));
        const drawH = Math.max(1, Math.round(srcH * scale));
        outCanvas = drawScaled(srcCanvas, drawW, drawH);
    } else if (fit === 'cover') {
        const scale = Math.max(canvasW / srcW, canvasH / srcH);
        const scaledW = Math.max(1, Math.round(srcW * scale));
        const scaledH = Math.max(1, Math.round(srcH * scale));
        const scaled = drawScaled(srcCanvas, scaledW, scaledH);

        outCanvas = document.createElement('canvas');
        outCanvas.width = canvasW;
        outCanvas.height = canvasH;
        const ctx = outCanvas.getContext('2d');
        let offsetX = Math.round((canvasW - scaledW) / 2);
        let offsetY = Math.round((canvasH - scaledH) / 2);
        if (state.cropPos === 'top') offsetY = 0;
        else if (state.cropPos === 'bottom') offsetY = canvasH - scaledH;
        else if (state.cropPos === 'left') offsetX = 0;
        else if (state.cropPos === 'right') offsetX = canvasW - scaledW;
        ctx.drawImage(scaled, offsetX, offsetY);
    } else if (fit === 'pad') {
        const scale = Math.min(canvasW / srcW, canvasH / srcH);
        const drawW = Math.max(1, Math.round(srcW * scale));
        const drawH = Math.max(1, Math.round(srcH * scale));
        const scaled = drawScaled(srcCanvas, drawW, drawH);

        outCanvas = document.createElement('canvas');
        outCanvas.width = canvasW;
        outCanvas.height = canvasH;
        const ctx = outCanvas.getContext('2d');

        if (state.padBg === 'blur') {
            const coverScale = Math.max(canvasW / srcW, canvasH / srcH);
            const bgW = Math.round(srcW * coverScale) + 48;
            const bgH = Math.round(srcH * coverScale) + 48;
            ctx.save();
            ctx.filter = 'blur(22px) brightness(0.92)';
            ctx.drawImage(srcCanvas, Math.round((canvasW - bgW) / 2), Math.round((canvasH - bgH) / 2), bgW, bgH);
            ctx.restore();
        } else if (state.padBg === 'color') {
            ctx.fillStyle = state.bgColor;
            ctx.fillRect(0, 0, canvasW, canvasH);
        }
        // For 'transparent', leave background clear

        ctx.drawImage(scaled, Math.round((canvasW - drawW) / 2), Math.round((canvasH - drawH) / 2));
    } else {
        // stretch
        outCanvas = drawScaled(srcCanvas, canvasW, canvasH);
    }

    // Flatten alpha onto background color if exporting to JPEG
    if (mime === 'image/jpeg') {
        const flat = document.createElement('canvas');
        flat.width = outCanvas.width;
        flat.height = outCanvas.height;
        const fctx = flat.getContext('2d');
        fctx.fillStyle = state.bgColor;
        fctx.fillRect(0, 0, flat.width, flat.height);
        fctx.drawImage(outCanvas, 0, 0);
        outCanvas = flat;
    }

    const qualityRatio = Math.min(1, Math.max(0.05, state.quality / 100));
    let blob = await encodeToTargetSize(outCanvas, mime, qualityRatio, state.targetKb);
    if (state.embed300Dpi) {
        blob = await embedDpiMetadata(blob, mime, 300);
    }
    const baseName = item.file.name.replace(/\.[^/.]+$/, '');
    let outName = `${baseName}-${outCanvas.width}x${outCanvas.height}.${ext}`;
    if (state.filenameMode === 'original') {
        outName = `${baseName}.${ext}`;
    } else if (state.filenameMode === 'suffix') {
        outName = `${baseName}${state.customSuffix || ''}.${ext}`;
    }

    return {
        blob,
        width: outCanvas.width,
        height: outCanvas.height,
        filename: outName
    };
}

function scheduleProcessAll(delay = 40) {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(processAll, delay);
}

async function processAll() {
    const gen = ++renderGeneration;
    for (const item of items) {
        if (gen !== renderGeneration) return;
        const loader = document.getElementById(`loader-${item.id}`);
        const metaEl = document.getElementById(`result-meta-${item.id}`);
        if (loader) loader.style.display = 'block';
        if (metaEl) metaEl.textContent = 'Resizing...';

        try {
            const res = await processItem(item);
            if (gen !== renderGeneration) return;
            item.result = res;
            if (metaEl) {
                metaEl.textContent = `${res.width}×${res.height} · ${formatBytes(res.blob.size)}`;
            }
        } catch (err) {
            console.error(err);
            if (metaEl) metaEl.textContent = 'Error';
        } finally {
            if (loader) loader.style.display = 'none';
        }
    }
    if (gen === renderGeneration) updateQueueSummary();
}

// File List Actions (Compare, Download Single, Remove)
fileList.addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const id = parseInt(btn.dataset.id, 10);
    const item = items.find(it => it.id === id);
    if (!item) return;

    if (btn.classList.contains('download-single-btn')) {
        btn.disabled = true;
        try {
            if (!item.result) item.result = await processItem(item);
            triggerDownload(item.result.blob, item.result.filename);
        } finally {
            btn.disabled = false;
        }
    } else if (btn.classList.contains('compare-btn')) {
        if (!item.result) item.result = await processItem(item);
        openCompareModal(item);
    } else if (btn.classList.contains('remove-btn')) {
        URL.revokeObjectURL(item.thumbUrl);
        items = items.filter(it => it.id !== id);
        if (items.length === 0) {
            resetUI();
        } else {
            renderFileList();
            updateQueueSummary();
        }
    }
});

// Compare Modal & Interactive Split Slider
function updateSplitPosition(pct) {
    const clamped = Math.min(100, Math.max(0, pct));
    splitBeforeWrap.style.clipPath = `inset(0 ${100 - clamped}% 0 0)`;
    splitDivider.style.left = `${clamped}%`;
}

splitRange.addEventListener('input', (e) => {
    updateSplitPosition(parseFloat(e.target.value));
});

let compareNewUrl = null;
function openCompareModal(item) {
    if (compareNewUrl) URL.revokeObjectURL(compareNewUrl);
    compareNewUrl = URL.createObjectURL(item.result.blob);
    compareModalTitle.textContent = item.file.name;
    compareOrigLabel.textContent = `Original: ${item.width}×${item.height} (${formatBytes(item.file.size)})`;
    compareNewLabel.textContent = `Resized: ${item.result.width}×${item.result.height} (${formatBytes(item.result.blob.size)})`;
    compareOrigImg.src = item.thumbUrl;
    compareNewImg.src = compareNewUrl;
    splitRange.value = 50;
    updateSplitPosition(50);
    compareModal.hidden = false;
}

function closeCompareModal() {
    compareModal.hidden = true;
    if (compareNewUrl) {
        URL.revokeObjectURL(compareNewUrl);
        compareNewUrl = null;
    }
}

closeCompareBtn.addEventListener('click', closeCompareModal);
compareModal.addEventListener('click', (e) => {
    if (e.target === compareModal) closeCompareModal();
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !compareModal.hidden) closeCompareModal();
});

// Download Helpers & Zero-Dependency ZIP Builder (STORE)
function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function embedDpiMetadata(blob, mime, dpi = 300) {
    if (mime === 'image/jpeg') {
        const buf = await blob.arrayBuffer();
        const bytes = new Uint8Array(buf);
        // Check JFIF APP0 header: FF D8 FF E0 .. .. 'J' 'F' 'I' 'F' 00
        if (bytes.length > 18 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes[3] === 0xe0 &&
            bytes[6] === 0x4a && bytes[7] === 0x46 && bytes[8] === 0x49 && bytes[9] === 0x46) {
            bytes[13] = 1; // units: dots per inch
            bytes[14] = (dpi >> 8) & 0xff;
            bytes[15] = dpi & 0xff;
            bytes[16] = (dpi >> 8) & 0xff;
            bytes[17] = dpi & 0xff;
            return new Blob([bytes], { type: 'image/jpeg' });
        }
        return blob;
    }

    if (mime === 'image/png') {
        const buf = await blob.arrayBuffer();
        const bytes = new Uint8Array(buf);
        // PNG signature (8) + IHDR chunk (25) = 33 bytes
        if (bytes.length > 33 && bytes[0] === 0x89 && bytes[1] === 0x50) {
            const ppm = Math.round(dpi / 0.0254); // pixels per meter
            const chunk = new Uint8Array(21);
            const dv = new DataView(chunk.buffer);
            dv.setUint32(0, 9, false); // data length
            chunk[4] = 0x70; chunk[5] = 0x48; chunk[6] = 0x59; chunk[7] = 0x73; // 'pHYs'
            dv.setUint32(8, ppm, false);
            dv.setUint32(12, ppm, false);
            chunk[16] = 1; // unit = meter
            const crc = crc32(chunk.subarray(4, 17));
            dv.setUint32(17, crc, false);

            const out = new Uint8Array(bytes.length + 21);
            out.set(bytes.subarray(0, 33), 0);
            out.set(chunk, 33);
            out.set(bytes.subarray(33), 54);
            return new Blob([out], { type: 'image/png' });
        }
        return blob;
    }

    return blob;
}

const crcTable = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
            c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        }
        table[n] = c >>> 0;
    }
    return table;
})();

function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
        crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
}

async function buildZipBlob(files) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const { filename, blob } of files) {
        const nameBytes = encoder.encode(filename);
        const data = new Uint8Array(await blob.arrayBuffer());
        const crc = crc32(data);

        const localHeader = new ArrayBuffer(30);
        const lv = new DataView(localHeader);
        lv.setUint32(0, 0x04034b50, true);
        lv.setUint16(4, 20, true);
        lv.setUint16(6, 0x0800, true);
        lv.setUint16(8, 0, true); // STORE
        lv.setUint16(10, 0, true);
        lv.setUint16(12, 0, true);
        lv.setUint32(14, crc, true);
        lv.setUint32(18, data.length, true);
        lv.setUint32(22, data.length, true);
        lv.setUint16(26, nameBytes.length, true);
        lv.setUint16(28, 0, true);

        localParts.push(localHeader, nameBytes, data);

        const centralHeader = new ArrayBuffer(46);
        const cv = new DataView(centralHeader);
        cv.setUint32(0, 0x02014b50, true);
        cv.setUint16(4, 20, true);
        cv.setUint16(6, 20, true);
        cv.setUint16(8, 0x0800, true);
        cv.setUint16(10, 0, true);
        cv.setUint16(12, 0, true);
        cv.setUint16(14, 0, true);
        cv.setUint32(16, crc, true);
        cv.setUint32(20, data.length, true);
        cv.setUint32(24, data.length, true);
        cv.setUint16(28, nameBytes.length, true);
        cv.setUint16(30, 0, true);
        cv.setUint16(32, 0, true);
        cv.setUint16(34, 0, true);
        cv.setUint16(36, 0, true);
        cv.setUint32(38, 0, true);
        cv.setUint32(42, offset, true);

        centralParts.push(centralHeader, nameBytes);
        offset += 30 + nameBytes.length + data.length;
    }

    const centralSize = centralParts.reduce((s, p) => s + p.byteLength, 0);
    const eocd = new ArrayBuffer(22);
    const ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
}

downloadAllBtn.addEventListener('click', async () => {
    if (items.length === 0) return;
    downloadAllBtn.disabled = true;
    const prevText = downloadAllBtn.textContent;
    downloadAllBtn.textContent = 'Preparing...';

    try {
        for (const item of items) {
            if (!item.result) item.result = await processItem(item);
        }

        if (items.length === 1) {
            triggerDownload(items[0].result.blob, items[0].result.filename);
        } else {
            const usedNames = new Map();
            const entries = items.map(it => {
                let name = it.result.filename;
                const count = usedNames.get(name) || 0;
                usedNames.set(name, count + 1);
                if (count > 0) {
                    const dot = name.lastIndexOf('.');
                    name = dot > 0 ? `${name.slice(0, dot)}-${count}${name.slice(dot)}` : `${name}-${count}`;
                }
                return { filename: name, blob: it.result.blob };
            });
            const zipBlob = await buildZipBlob(entries);
            triggerDownload(zipBlob, 'resized-images.zip');
        }
    } catch (err) {
        console.error(err);
        showToast('Failed to package resized images.', true);
    } finally {
        downloadAllBtn.disabled = false;
        downloadAllBtn.textContent = prevText;
    }
});

function resetUI() {
    items.forEach(it => URL.revokeObjectURL(it.thumbUrl));
    items = [];
    renderGeneration++;
    fileInput.value = '';
    fileList.innerHTML = '';

    uploadArea.style.display = 'block';
    fileListSection.style.display = 'none';
    resizeControls.style.display = 'none';
    actionButtons.style.display = 'none';

    widthInput.value = '';
    heightInput.value = '';
    targetKbInput.value = '';
    state.targetKb = null;
    state.rotation = 0;
    state.flipH = false;
    state.flipV = false;
    flipHBtn.classList.remove('locked');
    flipVBtn.classList.remove('locked');
}

// Header Core Image Apps Dropdown
const toolsDropdown = document.getElementById('tools-dropdown');
const toolsDropdownBtn = document.getElementById('tools-dropdown-btn');
if (toolsDropdown && toolsDropdownBtn) {
    toolsDropdownBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = toolsDropdown.classList.toggle('open');
        toolsDropdownBtn.setAttribute('aria-expanded', String(isOpen));
    });
    document.addEventListener('click', (e) => {
        if (!toolsDropdown.contains(e.target)) {
            toolsDropdown.classList.remove('open');
            toolsDropdownBtn.setAttribute('aria-expanded', 'false');
        }
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && toolsDropdown.classList.contains('open')) {
            toolsDropdown.classList.remove('open');
            toolsDropdownBtn.setAttribute('aria-expanded', 'false');
        }
    });
}
