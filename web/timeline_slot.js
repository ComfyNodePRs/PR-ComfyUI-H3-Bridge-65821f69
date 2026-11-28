import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

const EXTENSION_NAME = "ComfyUIH3Bridge.AllInOne";
const TARGET_NODE_NAME = "ComfyUIH3Bridge";

const MIN_WIDTH = 980;
const MIN_HEIGHT = 480;
const DEFAULT_WIDTH = 1220;
const DEFAULT_HEIGHT = 580;

const MIN_PREVIEW_H = 110;
const MAX_PREVIEW_H = 420;
const DEFAULT_PREVIEW_H = 195;

const MIN_WAVE_H = 44;
const MAX_WAVE_H = 200;
const DEFAULT_WAVE_H = 76;

const MIN_PROMPT_H = 38;
const MAX_PROMPT_H = 220;
const DEFAULT_PROMPT_H = 58;

const MIN_REF_H = 44;
const MAX_REF_H = 180;
const DEFAULT_REF_H = 54;

const SAMPLER_WIDGET_NAMES = [
    "overlap_offset",
    "aspect_ratio",
    "megapixels",
    "sampler_name",
    "scheduler",
    "steps",
    "cfg",
    "noise_seed",
    "ref_image_size",
    "enable_latent_upscale",
    "latent_upscale_steps",
    "upscale_width",
    "upscale_height",
    "enable_deflicker",
    "deflicker_strength",
    "fps",
];

const COMPACT_SAMPLER_KEYS = new Set([
    "aspect_ratio",
    "megapixels",
    "enable_latent_upscale",
    "upscale_width",
    "upscale_height",
]);


const ASPECT_RATIO_LABELS = {
    "9:16 (Portrait Widescreen)": "9:16 (Portrait Widescreen)",
    "16:9": "16:9 (Landscape Widescreen)",
    "16:9 (Landscape Widescreen)": "16:9 (Landscape Widescreen)",
    "4:3": "4:3 (Standard)",
    "4:3 (Standard)": "4:3 (Standard)",
    "3:4": "3:4 (Portrait Standard)",
    "3:4 (Portrait Standard)": "3:4 (Portrait Standard)",
    "1:1": "1:1 (Square)",
    "1:1 (Square)": "1:1 (Square)",
    "21:9": "21:9 (Cinema Ultrawide)",
    "21:9 (Cinema Ultrawide)": "21:9 (Cinema Ultrawide)",
};

function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
}

function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0.0s";
    return `${sec.toFixed(1)}s`;
}

function buildInputViewUrl(filename) {
    if (!filename || filename === "none") return "";
    const parts = String(filename).split("/");
    const name = encodeURIComponent(parts.pop() || "");
    const subfolder = encodeURIComponent(parts.join("/"));
    return api.apiURL(`/view?filename=${name}&type=input${subfolder ? `&subfolder=${subfolder}` : ""}`);
}

function getDefaultState() {
    return {
        size: [DEFAULT_WIDTH, DEFAULT_HEIGHT],
        refImages: ["", "", "", ""],
        aTrim: [0.0, 1.0],
        bTrim: [0.0, 1.0],
        bridgeSec: 5.0,
        bridgeMode: "ab",
        prompt: "",
        videoAName: "",
        videoBName: "",
        videoADuration: 4.0,
        videoBDuration: 4.0,
        previewH: DEFAULT_PREVIEW_H,
        waveH: DEFAULT_WAVE_H,
        promptH: DEFAULT_PROMPT_H,
        refH: DEFAULT_REF_H,
        samplerCollapsed: false,
        seedMode: "randomize",
    };
}

function ensureNodeState(node) {
    node.properties = node.properties || {};
    const savedProp = node.properties.cuih3bSavedState;
    if (!node.properties.timelineUI && savedProp && typeof savedProp === "object") {
        node.properties.timelineUI = { ...getDefaultState(), ...savedProp };
    }

    if (!node.properties.timelineUI) {
        node.properties.timelineUI = getDefaultState();
    } else {
        const def = getDefaultState();
        const cur = node.properties.timelineUI;
        const rawBridge = cur.bridgeSec !== undefined ? cur.bridgeSec : cur.gapSec;
        node.properties.timelineUI = {
            ...def,
            ...cur,
            size: Array.isArray(cur.size) && cur.size.length === 2
                ? [
                    Math.max(MIN_WIDTH, Number(cur.size[0]) || DEFAULT_WIDTH),
                    Math.max(MIN_HEIGHT, Number(cur.size[1]) || DEFAULT_HEIGHT),
                ]
                : def.size,
            aTrim: Array.isArray(cur.aTrim) && cur.aTrim.length === 2
                ? [
                    clamp(Number(cur.aTrim[0]) || 0, 0, 0.95),
                    clamp(Number(cur.aTrim[1]) || 1, 0.05, 1),
                ]
                : def.aTrim,
            bTrim: Array.isArray(cur.bTrim) && cur.bTrim.length === 2
                ? [
                    clamp(Number(cur.bTrim[0]) || 0, 0, 0.95),
                    clamp(Number(cur.bTrim[1]) || 1, 0.05, 1),
                ]
                : def.bTrim,
            bridgeSec: Math.max(0.1, Number(rawBridge) || 5.0),
            bridgeMode: ["ab", "head_b", "a_loop", "a_retake"].includes(cur.bridgeMode) ? cur.bridgeMode : "ab",
            prompt: typeof cur.prompt === "string" ? cur.prompt : "",
            videoAName: typeof cur.videoAName === "string" ? cur.videoAName : "",
            videoBName: typeof cur.videoBName === "string" ? cur.videoBName : "",
            videoADuration: Math.max(0.1, Number(cur.videoADuration) || 4.0),
            videoBDuration: Math.max(0.1, Number(cur.videoBDuration) || 4.0),
            previewH: clamp(Number(cur.previewH) || DEFAULT_PREVIEW_H, MIN_PREVIEW_H, MAX_PREVIEW_H),
            waveH: clamp(Number(cur.waveH) || DEFAULT_WAVE_H, MIN_WAVE_H, MAX_WAVE_H),
            promptH: clamp(Number(cur.promptH) || DEFAULT_PROMPT_H, MIN_PROMPT_H, MAX_PROMPT_H),
            refH: clamp(Number(cur.refH) || DEFAULT_REF_H, MIN_REF_H, MAX_REF_H),
            samplerCollapsed: Boolean(cur.samplerCollapsed),
            seedMode: ["fixed", "increment", "decrement", "randomize"].includes(cur.seedMode) ? cur.seedMode : "randomize",
            refImages: Array.isArray(cur.refImages)
                ? [0, 1, 2, 3].map((idx) => (typeof cur.refImages[idx] === "string" ? cur.refImages[idx] : ""))
                : ["", "", "", ""],
        };
    }
    node.properties.cuih3bSavedState = { ...node.properties.timelineUI };
    return node.properties.timelineUI;
}

async function uploadMediaFile(file) {
    const body = new FormData();
    body.append("image", file, file.name);
    body.append("type", "input");
    body.append("overwrite", "true");

    const resp = await api.fetchApi("/upload/image", {
        method: "POST",
        body,
    });
    if (!resp.ok) {
        throw new Error(`Upload failed: ${resp.status}`);
    }
    const data = await resp.json();
    return data.subfolder ? `${data.subfolder}/${data.name}` : data.name;
}

function syncWidgetValue(node, state) {
    node.properties = node.properties || {};
    const safeRefs = Array.isArray(state.refImages)
        ? [0, 1, 2, 3].map((idx) => (typeof state.refImages[idx] === "string" ? state.refImages[idx] : ""))
        : ["", "", "", ""];
    const safePrompt = typeof state.prompt === "string" ? state.prompt : "";
    node.properties.cuih3bSavedState = {
        ...state,
        prompt: safePrompt,
        refImages: [...safeRefs],
        size: Array.isArray(state.size) ? [...state.size] : [DEFAULT_WIDTH, DEFAULT_HEIGHT],
        aTrim: Array.isArray(state.aTrim) ? [...state.aTrim] : [0, 1],
        bTrim: Array.isArray(state.bTrim) ? [...state.bTrim] : [0, 1],
    };
    try {
        window.localStorage?.setItem(
            "cuih3b_prompt_ref_v1",
            JSON.stringify({ prompt: safePrompt, refImages: safeRefs })
        );
    } catch {
        // ignore
    }

    const stateWidget = node.widgets?.find((w) => w.name === "timeline_state");
    const serialized = JSON.stringify({
        uiSize: state.size,
        aTrim: state.aTrim,
        bTrim: state.bTrim,
        bridgeSec: state.bridgeSec,
        bridgeMode: state.bridgeMode,
        prompt: state.prompt,
        videoAName: state.videoAName,
        videoBName: state.videoBName,
        videoADuration: state.videoADuration,
        videoBDuration: state.videoBDuration,
        previewH: state.previewH,
        waveH: state.waveH,
        promptH: state.promptH,
        refH: state.refH,
        samplerCollapsed: state.samplerCollapsed,
        seedMode: state.seedMode,
        refImages: Array.isArray(state.refImages) ? [...state.refImages] : ["", "", "", ""],
    });
    if (stateWidget) {
        stateWidget.value = serialized;
    }

    const promptWidget = node.widgets?.find((w) => w.name === "prompt");
    if (promptWidget && promptWidget.value !== state.prompt) {
        promptWidget.value = state.prompt;
        if (typeof promptWidget.callback === "function") {
            promptWidget.callback(state.prompt);
        }
    }
}

function pruneStrayWidgetsAndInputs(node) {
    if (Array.isArray(node.inputs)) {
        let keptOfm = false;
        for (let i = node.inputs.length - 1; i >= 0; i--) {
            const inp = node.inputs[i];
            if (!inp) continue;
            if (inp.name === "optical_flow" || /^ref_image_[0-3]$/.test(inp.name)) {
                if (inp.link !== null && inp.link !== undefined && typeof node.disconnectInput === "function") {
                    try { node.disconnectInput(i); } catch { /* ignore */ }
                }
                if (typeof node.removeInput === "function") {
                    try { node.removeInput(i); } catch { /* ignore */ }
                } else {
                    node.inputs.splice(i, 1);
                }
            } else if (inp.name === "optical_flow_model") {
                if (keptOfm) {
                    if (typeof node.removeInput === "function") {
                        try { node.removeInput(i); } catch { /* ignore */ }
                    } else {
                        node.inputs.splice(i, 1);
                    }
                } else {
                    keptOfm = true;
                }
            }
        }
    }
    if (Array.isArray(node.widgets)) {
        for (let i = node.widgets.length - 1; i >= 0; i--) {
            const w = node.widgets[i];
            if (w && w.name === "seed_mode") {
                w.hidden = true;
                w.type = "hidden";
                w.computeSize = () => [0, 0];
            }
        }
    }
}

function ensurePromptInput(node) {
    if (!Array.isArray(node.inputs)) node.inputs = [];
    let inp = node.inputs.find((i) => i && i.name === "prompt_input");
    if (!inp) {
        inp = node.addInput("prompt_input", "STRING");
    }
    return inp;
}

function findDraggedStringSource() {
    const canvas = app.canvas;
    if (!canvas) return null;

    const connectingOutput =
        canvas.connecting_output ||
        canvas.node_widget?.connecting_output ||
        canvas.linkConnector?.state?.fromSlot ||
        null;

    if (!connectingOutput) return null;

    const fromNode = connectingOutput.node || connectingOutput.parentNode;
    const fromSlot =
        typeof connectingOutput.slot === "number"
            ? connectingOutput.slot
            : typeof connectingOutput.index === "number"
                ? connectingOutput.index
                : 0;

    if (!fromNode) return null;
    const outObj = fromNode.outputs?.[fromSlot];
    if (!outObj) return null;

    const outType = String(outObj.type || "");
    if (outType !== "STRING" && outType !== "*") return null;

    return { fromNode, fromSlot };
}

function connectSourceToPromptInput(node, fromNode, fromSlot, promptSocketBtn, promptTextarea) {
    if (!fromNode || fromNode.id === node.id) return false;
    const targetInp = ensurePromptInput(node);
    const targetSlot = node.inputs.indexOf(targetInp);
    if (targetSlot === -1) return false;

    if (targetInp.link !== null && targetInp.link !== undefined && typeof node.disconnectInput === "function") {
        node.disconnectInput(targetSlot);
    }

    if (typeof fromNode.connect === "function") {
        fromNode.connect(fromSlot, node, targetSlot);
    }

    const canvas = app.canvas;
    if (canvas) {
        canvas.connecting_output = null;
        if (canvas.linkConnector?.reset) {
            try {
                canvas.linkConnector.reset();
            } catch {
                // ignore
            }
        }
    }

    syncPromptConnectionUI(node, promptSocketBtn, promptTextarea);
    return true;
}

function syncPromptConnectionUI(node, promptSocketBtn, promptTextarea) {
    const inp = node.inputs?.find((i) => i && i.name === "prompt_input");
    const isLinked = Boolean(inp && inp.link !== null && inp.link !== undefined);

    if (promptSocketBtn) {
        promptSocketBtn.innerHTML = isLinked
            ? `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#10b981;box-shadow:0 0 6px #10b981;"></span><span>prompt_input [Connected]</span>`
            : `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;border:2px solid #8fd3ff;background:#0d131d;"></span><span>prompt_input (STRING)</span>`;
        promptSocketBtn.style.color = isLinked ? "#6ee7b7" : "#9bd8ff";
        promptSocketBtn.style.borderColor = isLinked ? "#10b981" : "#43688f";
        promptSocketBtn.style.background = isLinked ? "rgba(16, 185, 129, 0.14)" : "#101722";
    }

    if (promptTextarea) {
        promptTextarea.disabled = isLinked;
        promptTextarea.style.opacity = isLinked ? "0.6" : "1";
        promptTextarea.placeholder = isLinked
            ? "Connected via prompt_input (STRING)..."
            : "Enter prompt or drop a STRING wire onto prompt_input...";
    }
}

function createResizeHandle(titleText, onDragDeltaY, onDragEnd = null) {
    const handle = document.createElement("div");
    handle.title = titleText;
    handle.style.cssText = `
        height: 10px;
        min-height: 10px;
        margin: 1px 0;
        cursor: ns-resize;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 3px;
        background: rgba(148, 163, 184, 0.12);
        flex-shrink: 0;
        touch-action: none;
    `;

    const grip = document.createElement("div");
    grip.style.cssText = `
        width: 52px;
        height: 2px;
        border-radius: 2px;
        background: #6b7d9e;
    `;
    handle.appendChild(grip);

    handle.addEventListener("mouseenter", () => {
        grip.style.background = "#9bd8ff";
        handle.style.background = "rgba(104, 181, 255, 0.22)";
    });
    handle.addEventListener("mouseleave", () => {
        grip.style.background = "#6b7d9e";
        handle.style.background = "rgba(148, 163, 184, 0.12)";
    });

    handle.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        e.preventDefault();
        try {
            handle.setPointerCapture(e.pointerId);
        } catch {
            // ignore
        }
        let lastY = e.clientY;

        const onMove = (ev) => {
            if (typeof ev.buttons === "number" && ev.buttons === 0 && ev.type === "mousemove") {
                cleanup();
                return;
            }
            const dy = ev.clientY - lastY;
            lastY = ev.clientY;
            if (Math.abs(dy) > 0.1) {
                onDragDeltaY(dy);
            }
        };

        const cleanup = () => {
            try {
                handle.releasePointerCapture(e.pointerId);
            } catch {
                // ignore
            }
            handle.removeEventListener("pointermove", onMove);
            handle.removeEventListener("pointerup", cleanup);
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", cleanup);
            window.removeEventListener("mousemove", onMove);
            window.removeEventListener("mouseup", cleanup);
            window.removeEventListener("blur", cleanup);
            if (typeof onDragEnd === "function") {
                onDragEnd();
            }
        };

        handle.addEventListener("pointermove", onMove, { passive: true });
        handle.addEventListener("pointerup", cleanup, { capture: true });
        window.addEventListener("pointermove", onMove, { passive: true });
        window.addEventListener("pointerup", cleanup, { capture: true });
        window.addEventListener("mousemove", onMove, { passive: true });
        window.addEventListener("mouseup", cleanup, { capture: true });
        window.addEventListener("blur", cleanup);
    });

    return handle;
}

function createSamplerSidePanel(node, state, onStateChange, onLayoutChange = null) {
    const panel = document.createElement("div");
    panel.style.cssText = `
        width: 280px;
        min-width: 240px;
        max-width: 310px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 7px 8px;
        background: #181d26;
        border: 1px solid #2d3748;
        border-radius: 5px;
        flex-shrink: 0;
        align-self: flex-start;
        box-sizing: border-box;
    `;

    const head = document.createElement("div");
    head.style.cssText = `
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        padding-bottom: 4px;
        border-bottom: 1px solid #2b3546;
    `;

    const title = document.createElement("span");
    title.textContent = "SAMPLER & UPSCALE";
    title.style.cssText = "font-weight:800;font-size:10.5px;letter-spacing:0.04em;color:#9bd8ff;";

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.textContent = state.samplerCollapsed ? "Expand" : "Compact";
    toggleBtn.style.cssText = `
        padding: 2px 7px;
        background: ${state.samplerCollapsed ? "#2b4363" : "#232c3b"};
        color: #dce6f7;
        border: 1px solid ${state.samplerCollapsed ? "#5ba4ff" : "#3d4b63"};
        border-radius: 3px;
        font-size: 9.5px;
        font-weight: 600;
        cursor: pointer;
    `;

    head.append(title, toggleBtn);

    const rowsWrap = document.createElement("div");
    rowsWrap.style.cssText = `
        display: flex;
        flex-direction: column;
        gap: 3px;
        overflow: visible;
    `;

    const rowEntries = [];

    function addRow(labelText, widgetName) {
        const w = node.widgets?.find((item) => item.name === widgetName);
        const row = document.createElement("div");
        row.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 6px;
            height: 20px;
            min-height: 20px;
            font-size: 10px;
            color: #c8d4e8;
        `;

        const lbl = document.createElement("span");
        lbl.textContent = labelText;
        lbl.style.cssText = "color:#9fb0c9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:112px;";

        if (!w) {
            row.append(lbl);
            rowsWrap.appendChild(row);
            rowEntries.push({ name: widgetName, row, w: null, ctrl: null });
            return;
        }

        if (Array.isArray(w.options?.values)) {
            const sel = document.createElement("select");
            sel.style.cssText = `
                flex: 1;
                max-width: 148px;
                height: 19px;
                padding: 1px 4px;
                background: #0e1219;
                color: #f1f6fd;
                border: 1px solid #3a475e;
                border-radius: 3px;
                font-size: 10px;
            `;
            for (const opt of w.options.values) {
                const optionEl = document.createElement("option");
                optionEl.value = String(opt);
                optionEl.textContent = widgetName === "aspect_ratio"
                    ? (ASPECT_RATIO_LABELS[String(opt)] || String(opt))
                    : String(opt);
                if (String(w.value) === String(opt)) optionEl.selected = true;
                sel.appendChild(optionEl);
            }
            sel.addEventListener("change", () => {
                w.value = sel.value;
                if (typeof w.callback === "function") w.callback(sel.value);
                onStateChange();
            });
            rowEntries.push({ name: widgetName, row, w, ctrl: sel });
            row.append(lbl, sel);
            rowsWrap.appendChild(row);
            return;
        }

        if (typeof w.value === "boolean" || w.type === "toggle") {
            const chk = document.createElement("input");
            chk.type = "checkbox";
            chk.checked = Boolean(w.value);
            chk.style.cssText = "cursor:pointer;accent-color:#5ba4ff;width:14px;height:14px;";
            chk.addEventListener("change", () => {
                w.value = chk.checked;
                if (typeof w.callback === "function") w.callback(chk.checked);
                onStateChange();
            });
            rowEntries.push({ name: widgetName, row, w, ctrl: chk });
            row.append(lbl, chk);
            rowsWrap.appendChild(row);
            return;
        }

        if (widgetName === "noise_seed") {
            const minSafeSeed = 0;
            const maxSafeSeed = 2147483647;

            const seedBox = document.createElement("div");
            seedBox.style.cssText = `
                display: inline-flex;
                align-items: center;
                justify-content: flex-end;
                gap: 2px;
                flex: 1;
                max-width: 152px;
                height: 19px;
                box-sizing: border-box;
            `;

            const inp = document.createElement("input");
            inp.type = "number";
            inp.step = "1";
            inp.min = String(minSafeSeed);
            inp.max = String(maxSafeSeed);
            inp.title = "Seed value (drag label left/right to scrub, or type)";
            inp.value = String(Math.round(Number(w.value ?? 0)));
            inp.style.cssText = `
                width: 102px;
                height: 19px;
                padding: 1px 4px;
                background: #0e1219;
                color: #f1f6fd;
                border: 1px solid #3a475e;
                border-radius: 3px;
                font-size: 10px;
                text-align: right;
                box-sizing: border-box;
                font-variant-numeric: tabular-nums;
            `;

            const modeBtn = document.createElement("button");
            modeBtn.type = "button";
            modeBtn.title = "Seed mode AFTER run (Fixed / +1 / -1 / Randomize)";
            modeBtn.style.cssText = `
                width: 24px;
                height: 19px;
                padding: 0;
                background: #141923;
                color: #9bd8ff;
                border: 1px solid #3a475e;
                border-radius: 3px;
                font-size: 9px;
                font-weight: 700;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                flex-shrink: 0;
            `;

            function renderModeIcon() {
                if (state.seedMode === "increment") {
                    modeBtn.innerHTML = `<span style="font-size:9px;font-weight:800;">+1</span>`;
                } else if (state.seedMode === "decrement") {
                    modeBtn.innerHTML = `<span style="font-size:9px;font-weight:800;">-1</span>`;
                } else if (state.seedMode === "randomize") {
                    modeBtn.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="20" x2="21" y2="3"></line><polyline points="21 16 21 21 16 21"></polyline><line x1="15" y1="15" x2="21" y2="21"></line><line x1="4" y1="4" x2="9" y2="9"></line></svg>`;
                } else {
                    modeBtn.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>`;
                }
            }

            renderModeIcon();

            const setSeedValue = (newSeed, rewriteInput = true) => {
                const safe = Math.max(minSafeSeed, Math.min(maxSafeSeed, Math.round(Number(newSeed) || 0)));
                w.value = safe;
                if (rewriteInput && document.activeElement !== inp) {
                    inp.value = String(safe);
                }
                if (typeof w.callback === "function") w.callback(safe);
                onStateChange();
            };

            const pickRandomSeed = () => Math.floor(Math.random() * 1000000000);

            let openPopover = null;
            const closePopover = () => {
                if (openPopover && openPopover.parentNode) {
                    openPopover.parentNode.removeChild(openPopover);
                }
                openPopover = null;
                window.removeEventListener("pointerdown", onOutsidePointerDown, true);
                window.removeEventListener("keydown", onEscKey);
            };

            const onEscKey = (ev) => {
                if (ev.key === "Escape") closePopover();
            };

            const onOutsidePointerDown = (ev) => {
                if (openPopover && !openPopover.contains(ev.target) && !modeBtn.contains(ev.target)) {
                    closePopover();
                }
            };

            const openSeedModePopover = () => {
                closePopover();
                const rect = modeBtn.getBoundingClientRect();
                const pop = document.createElement("div");
                pop.style.cssText = `
                    position: fixed;
                    top: ${Math.min(window.innerHeight - 280, rect.bottom + 6)}px;
                    left: ${Math.max(8, Math.min(window.innerWidth - 320, rect.left - 190))}px;
                    width: 312px;
                    background: #181d26;
                    border: 1px solid #3a475e;
                    border-radius: 6px;
                    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
                    padding: 10px;
                    z-index: 99999;
                    color: #e6ecf5;
                    font-family: system-ui, -apple-system, sans-serif;
                `;

                const caption = document.createElement("div");
                caption.innerHTML = `Automatically update the value <b>AFTER</b> running the workflow:`;
                caption.style.cssText = "font-size:10px;color:#b8c4d9;margin-bottom:8px;";
                pop.appendChild(caption);

                const optionsSpec = [
                    {
                        id: "fixed",
                        title: "Fixed Value",
                        desc: "Leaves value unchanged",
                        iconHtml: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>`,
                    },
                    {
                        id: "increment",
                        title: "Increment Value",
                        desc: "Adds 1 to value or selects the next option",
                        iconHtml: `<span style="font-size:10px;font-weight:800;">+1</span>`,
                    },
                    {
                        id: "decrement",
                        title: "Decrement Value",
                        desc: "Subtracts 1 from value or selects the previous option",
                        iconHtml: `<span style="font-size:10px;font-weight:800;">-1</span>`,
                    },
                    {
                        id: "randomize",
                        title: "Randomize Value",
                        desc: "Shuffles the value randomly after each generation",
                        iconHtml: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="20" x2="21" y2="3"></line><polyline points="21 16 21 21 16 21"></polyline><line x1="15" y1="15" x2="21" y2="21"></line><line x1="4" y1="4" x2="9" y2="9"></line></svg>`,
                    },
                ];

                for (const opt of optionsSpec) {
                    const active = state.seedMode === opt.id;
                    const item = document.createElement("div");
                    item.style.cssText = `
                        display: flex;
                        align-items: center;
                        justify-content: space-between;
                        gap: 8px;
                        padding: 6px;
                        border-radius: 4px;
                        cursor: pointer;
                        background: ${active ? "rgba(91, 164, 255, 0.14)" : "transparent"};
                    `;
                    item.addEventListener("mouseenter", () => {
                        item.style.background = "rgba(255, 255, 255, 0.06)";
                    });
                    item.addEventListener("mouseleave", () => {
                        item.style.background = state.seedMode === opt.id ? "rgba(91, 164, 255, 0.14)" : "transparent";
                    });

                    const leftGroup = document.createElement("div");
                    leftGroup.style.cssText = "display:flex;align-items:center;gap:8px;min-width:0;flex:1;";

                    const iconBox = document.createElement("div");
                    iconBox.innerHTML = opt.iconHtml;
                    iconBox.style.cssText = `
                        width: 24px;
                        height: 24px;
                        border-radius: 4px;
                        background: #0e1219;
                        border: 1px solid #3a475e;
                        color: #dce6f7;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        flex-shrink: 0;
                    `;

                    const textCol = document.createElement("div");
                    textCol.style.cssText = "display:flex;flex-direction:column;gap:1px;min-width:0;";

                    const tEl = document.createElement("div");
                    tEl.textContent = opt.title;
                    tEl.style.cssText = "font-size:10.5px;font-weight:700;color:#f1f6fd;";

                    const dEl = document.createElement("div");
                    dEl.textContent = opt.desc;
                    dEl.style.cssText = "font-size:9.5px;color:#9fb0c9;line-height:1.25;";

                    textCol.append(tEl, dEl);
                    leftGroup.append(iconBox, textCol);

                    const radioDot = document.createElement("div");
                    radioDot.style.cssText = `
                        width: 12px;
                        height: 12px;
                        border-radius: 50%;
                        border: 1.5px solid ${active ? "#5ba4ff" : "#4b5973"};
                        background: ${active ? "#5ba4ff" : "transparent"};
                        box-shadow: ${active ? "inset 0 0 0 2.5px #181d26" : "none"};
                        flex-shrink: 0;
                    `;

                    item.append(leftGroup, radioDot);
                    item.addEventListener("click", (ev) => {
                        ev.stopPropagation();
                        state.seedMode = opt.id;
                        renderModeIcon();
                        onStateChange();
                        closePopover();
                    });
                    pop.appendChild(item);
                }

                document.body.appendChild(pop);
                openPopover = pop;
                window.addEventListener("pointerdown", onOutsidePointerDown, true);
                window.addEventListener("keydown", onEscKey);
            };

            modeBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                openSeedModePopover();
            });

            inp.addEventListener("input", () => {
                const parsed = parseInt(inp.value, 10);
                if (!Number.isNaN(parsed) && Number.isFinite(parsed)) {
                    w.value = Math.max(minSafeSeed, Math.min(maxSafeSeed, parsed));
                    if (typeof w.callback === "function") w.callback(w.value);
                    onStateChange();
                }
            });

            inp.addEventListener("change", () => {
                const parsed = parseInt(inp.value, 10);
                const safe = Math.max(minSafeSeed, Math.min(maxSafeSeed, Number.isNaN(parsed) ? 0 : Math.round(parsed)));
                w.value = safe;
                inp.value = String(safe);
                if (typeof w.callback === "function") w.callback(safe);
                onStateChange();
            });

            lbl.title = "Drag left/right to adjust seed value";
            lbl.style.cursor = "ew-resize";
            lbl.style.touchAction = "none";

            const startSeedScrub = (startX) => {
                const startVal = Number(w.value ?? parseInt(inp.value, 10) ?? 0);
                lbl.style.color = "#9bd8ff";
                if (document.activeElement === inp) {
                    try { inp.blur(); } catch { /* ignore */ }
                }

                const onMove = (ev) => {
                    if (typeof ev.buttons === "number" && ev.buttons === 0 && ev.type === "mousemove") {
                        endScrub();
                        return;
                    }
                    const dx = ev.clientX - startX;
                    const mult = ev.shiftKey ? 50 : (ev.altKey ? 1 : 10);
                    const val = Math.max(minSafeSeed, Math.min(maxSafeSeed, Math.round(startVal + (dx / 6) * mult)));
                    w.value = val;
                    inp.value = String(val);
                    if (typeof w.callback === "function") w.callback(val);
                    onStateChange();
                };

                const endScrub = () => {
                    window.removeEventListener("pointermove", onMove, true);
                    window.removeEventListener("pointerup", endScrub, true);
                    window.removeEventListener("mousemove", onMove, true);
                    window.removeEventListener("mouseup", endScrub, true);
                    document.removeEventListener("pointermove", onMove, true);
                    document.removeEventListener("pointerup", endScrub, true);
                    document.removeEventListener("mousemove", onMove, true);
                    document.removeEventListener("mouseup", endScrub, true);
                    window.removeEventListener("blur", endScrub);
                    lbl.style.color = "#9fb0c9";
                };

                window.addEventListener("pointermove", onMove, { passive: true, capture: true });
                window.addEventListener("pointerup", endScrub, { capture: true });
                window.addEventListener("mousemove", onMove, { passive: true, capture: true });
                window.addEventListener("mouseup", endScrub, { capture: true });
                document.addEventListener("pointermove", onMove, { passive: true, capture: true });
                document.addEventListener("pointerup", endScrub, { capture: true });
                document.addEventListener("mousemove", onMove, { passive: true, capture: true });
                document.addEventListener("mouseup", endScrub, { capture: true });
                window.addEventListener("blur", endScrub);
            };

            lbl.addEventListener("pointerdown", (e) => {
                if (e.button !== 0) return;
                e.stopPropagation();
                e.preventDefault();
                startSeedScrub(e.clientX);
            });

            lbl.addEventListener("mousedown", (e) => {
                if (e.button !== 0) return;
                e.stopPropagation();
                e.preventDefault();
                startSeedScrub(e.clientX);
            });

            const onExecutedOrQueued = () => {
                if (!node.graph) return;
                if (state.seedMode === "randomize") {
                    setSeedValue(pickRandomSeed(), true);
                } else if (state.seedMode === "increment") {
                    setSeedValue(Number(w.value ?? 0) + 1, true);
                } else if (state.seedMode === "decrement") {
                    setSeedValue(Math.max(minSafeSeed, Number(w.value ?? 0) - 1), true);
                }
            };
            if (api && typeof api.addEventListener === "function") {
                api.addEventListener("executed", onExecutedOrQueued);
                api.addEventListener("execution_success", onExecutedOrQueued);
            }

            seedBox.append(inp, modeBtn);
            rowEntries.push({
                name: widgetName,
                row,
                w,
                ctrl: inp,
                syncExtra: () => {
                    if (document.activeElement !== inp) {
                        inp.value = String(Math.round(Number(w.value ?? 0)));
                    }
                    renderModeIcon();
                },
            });
            row.append(lbl, seedBox);
            rowsWrap.appendChild(row);
            return;
        }

// Standard numeric input (`megapixels`, `steps`, `cfg`, `latent_upscale_steps`, `upscale_width`, `upscale_height`, `deflicker_strength`, `fps`)
        const inp = document.createElement("input");
        const fixedDecimals = widgetName === "cfg"
            ? 1
            : (widgetName === "deflicker_strength"
                ? 2
                : (widgetName === "megapixels" ? 1 : null));

        let stepAttr;
        let scrubStep;
        let isFloatWidget;

        if (widgetName === "cfg") {
            stepAttr = "0.1";
            scrubStep = 0.1;
            isFloatWidget = true;
        } else if (widgetName === "deflicker_strength") {
            stepAttr = "0.01";
            scrubStep = 0.01;
            isFloatWidget = true;
        } else if (widgetName === "megapixels") {
            stepAttr = "0.1";
            scrubStep = 0.1;
            isFloatWidget = true;
        } else if (widgetName === "fps") {
            stepAttr = "1";
            scrubStep = 1;
            isFloatWidget = false;
        } else if (widgetName === "steps" || widgetName === "latent_upscale_steps") {
            stepAttr = "1";
            scrubStep = 1;
            isFloatWidget = false;
        } else if (widgetName === "upscale_width" || widgetName === "upscale_height") {
            stepAttr = "32";
            scrubStep = 32;
            isFloatWidget = false;
        } else {
            const rawStep = w.options?.step !== undefined ? Number(w.options.step) : 1;
            isFloatWidget = !Number.isInteger(rawStep) && rawStep < 1;
            stepAttr = String(rawStep > 0 ? rawStep : 1);
            scrubStep = rawStep > 0 ? rawStep : 1;
        }

        const minVal = w.options?.min !== undefined ? Number(w.options.min) : -Infinity;
        const maxVal = (widgetName === "megapixels")
            ? Infinity
            : (w.options?.max !== undefined ? Number(w.options.max) : Infinity);

        const formatFixed = (num) => {
            if (!Number.isFinite(num)) return fixedDecimals === 1 ? "0.0" : (fixedDecimals === 2 ? "0.00" : "0");
            if (fixedDecimals === 1) return Number(num).toFixed(1);
            if (fixedDecimals === 2) return Number(num).toFixed(2);
            if (widgetName === "fps" || !isFloatWidget) return String(Math.round(num));
            return String(num);
        };

        const sanitizeNum = (rawNum, snapToStep = false) => {
            const upper = (widgetName === "megapixels") ? Infinity : maxVal;
            let v = clamp(rawNum, minVal, upper);
            if (snapToStep && scrubStep > 0) {
                v = Math.round(v / scrubStep) * scrubStep;
                v = clamp(v, minVal, upper);
            }
            if (fixedDecimals === 1) return Number(v.toFixed(1));
            if (fixedDecimals === 2) return Number(v.toFixed(2));
            if (widgetName === "fps" || !isFloatWidget) return Math.round(v);
            return Number(v.toFixed(2));
        };

        const initNum = Number(w.value ?? 0);
        inp.type = "number";
        inp.step = stepAttr;
        if (Number.isFinite(minVal)) inp.min = String(minVal);
        if (Number.isFinite(maxVal)) inp.max = String(maxVal);
        inp.title = "Use △▽ or type value (drag label left/right to scrub)";
        inp.value = formatFixed(initNum);
        inp.style.cssText = `
            width: 102px;
            height: 19px;
            padding: 1px 4px;
            background: #0e1219;
            color: #f1f6fd;
            border: 1px solid #3a475e;
            border-radius: 3px;
            font-size: 10px;
            text-align: right;
            box-sizing: border-box;
        `;

        lbl.title = "Drag left/right to adjust value";
        lbl.style.cursor = "ew-resize";
        lbl.style.touchAction = "none";

        let isScrubbing = false;

        inp.addEventListener("input", () => {
            if (isScrubbing) return;
            const parsed = isFloatWidget ? parseFloat(inp.value) : parseInt(inp.value, 10);
            if (!Number.isNaN(parsed) && Number.isFinite(parsed)) {
                const val = sanitizeNum(parsed, false);
                w.value = val;
                if (typeof w.callback === "function") w.callback(val);
                onStateChange();
            }
        });

        inp.addEventListener("change", () => {
            if (isScrubbing) return;
            const parsed = isFloatWidget ? parseFloat(inp.value) : parseInt(inp.value, 10);
            if (!Number.isNaN(parsed) && Number.isFinite(parsed)) {
                const val = sanitizeNum(parsed, false);
                w.value = val;
                inp.value = formatFixed(val);
                if (typeof w.callback === "function") w.callback(val);
                onStateChange();
            } else {
                const fallback = sanitizeNum(Number(w.value ?? 0), false);
                inp.value = formatFixed(fallback);
            }
        });

        const startLabelScrub = (startX) => {
            const startVal = Number(w.value ?? parseFloat(inp.value) ?? 0);
            const pxPerStep = (widgetName === "upscale_width" || widgetName === "upscale_height") ? 12 : 8;
            isScrubbing = true;
            lbl.style.color = "#9bd8ff";
            if (document.activeElement === inp) {
                try { inp.blur(); } catch { /* ignore */ }
            }

            const handleMove = (ev) => {
                if (typeof ev.buttons === "number" && ev.buttons === 0 && ev.type === "mousemove") {
                    stopLabelScrub();
                    return;
                }
                const dx = ev.clientX - startX;
                const shiftMult = ev.shiftKey ? 5 : (ev.altKey ? 0.2 : 1);
                const snap = (widgetName === "upscale_width" || widgetName === "upscale_height");
                const nextVal = sanitizeNum(startVal + (dx / pxPerStep) * scrubStep * shiftMult, snap);
                w.value = nextVal;
                inp.value = formatFixed(nextVal);
                if (typeof w.callback === "function") w.callback(nextVal);
                onStateChange();
            };

            const stopLabelScrub = () => {
                window.removeEventListener("pointermove", handleMove, true);
                window.removeEventListener("pointerup", stopLabelScrub, true);
                window.removeEventListener("mousemove", handleMove, true);
                window.removeEventListener("mouseup", stopLabelScrub, true);
                document.removeEventListener("pointermove", handleMove, true);
                document.removeEventListener("pointerup", stopLabelScrub, true);
                document.removeEventListener("mousemove", handleMove, true);
                document.removeEventListener("mouseup", stopLabelScrub, true);
                window.removeEventListener("blur", stopLabelScrub);
                isScrubbing = false;
                lbl.style.color = "#9fb0c9";
            };

            window.addEventListener("pointermove", handleMove, { passive: true, capture: true });
            window.addEventListener("pointerup", stopLabelScrub, { capture: true });
            window.addEventListener("mousemove", handleMove, { passive: true, capture: true });
            window.addEventListener("mouseup", stopLabelScrub, { capture: true });
            document.addEventListener("pointermove", handleMove, { passive: true, capture: true });
            document.addEventListener("pointerup", stopLabelScrub, { capture: true });
            document.addEventListener("mousemove", handleMove, { passive: true, capture: true });
            document.addEventListener("mouseup", stopLabelScrub, { capture: true });
            window.addEventListener("blur", stopLabelScrub);
        };

        lbl.addEventListener("pointerdown", (e) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            e.preventDefault();
            startLabelScrub(e.clientX);
        });

        lbl.addEventListener("mousedown", (e) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            e.preventDefault();
            if (!isScrubbing) {
                startLabelScrub(e.clientX);
            }
        });

        rowEntries.push({
            name: widgetName,
            row,
            w,
            ctrl: inp,
            syncExtra: () => {
                if (document.activeElement !== inp) {
                    const curNum = Number(w.value ?? 0);
                    inp.value = formatFixed(curNum);
                }
            },
        });
        row.append(lbl, inp);
        rowsWrap.appendChild(row);
    }

    const labels = {
        overlap_offset: "Offset Frames",
        aspect_ratio: "Aspect Ratio",
        megapixels: "Megapixels",
        sampler_name: "Sampler",
        scheduler: "Scheduler",
        steps: "Steps",
        cfg: "CFG",
        noise_seed: "Seed",
        ref_image_size: "Ref Size",
        enable_latent_upscale: "Latent Upscale",
        latent_upscale_steps: "Upscale Steps",
        upscale_width: "Upscale W",
        upscale_height: "Upscale H",
        enable_deflicker: "Deflicker",
        deflicker_strength: "Deflicker Str",
        fps: "FPS",
    };

    for (const name of SAMPLER_WIDGET_NAMES) {
        addRow(labels[name] || name, name);
    }

    function applyCompactVisibility() {
        for (const entry of rowEntries) {
            const visible = !state.samplerCollapsed || COMPACT_SAMPLER_KEYS.has(entry.name);
            entry.row.style.display = visible ? "flex" : "none";
        }
        toggleBtn.textContent = state.samplerCollapsed ? "Expand" : "Compact";
        toggleBtn.style.background = state.samplerCollapsed ? "#2b4363" : "#232c3b";
        toggleBtn.style.borderColor = state.samplerCollapsed ? "#5ba4ff" : "#3d4b63";
    }

    toggleBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.samplerCollapsed = !state.samplerCollapsed;
        applyCompactVisibility();
        if (typeof onLayoutChange === "function") {
            onLayoutChange();
        } else {
            onStateChange();
        }
    });

    function syncFromWidgets() {
        for (const entry of rowEntries) {
            const { w, ctrl, syncExtra } = entry;
            if (typeof syncExtra === "function") {
                syncExtra();
                continue;
            }
            if (!w || !ctrl) continue;
            if (ctrl.tagName === "SELECT") {
                ctrl.value = String(w.value ?? "");
            } else if (ctrl.type === "checkbox") {
                ctrl.checked = Boolean(w.value);
            } else if (document.activeElement !== ctrl) {
                ctrl.value = String(w.value ?? "");
            }
        }
        applyCompactVisibility();
    }

    applyCompactVisibility();
    panel.append(head, rowsWrap);
    return { panel, syncFromWidgets };
}

function createTimelineController(node) {
    const state = ensureNodeState(node);

    const audioPeaks = {
        a: null,
        b: null,
    };

    const players = {
        a: null,
        b: null,
    };

    const root = document.createElement("div");
    root.className = "cuih3b-allinone-root";
    root.style.cssText = `
        box-sizing: border-box;
        width: 100%;
        min-width: 0;
        display: flex;
        flex-direction: row;
        align-items: stretch;
        gap: 8px;
        padding: 8px;
        background: #14171d;
        border: 1px solid #2b3240;
        border-radius: 6px;
        color: #e6ecf5;
        font-family: system-ui, -apple-system, sans-serif;
        font-size: 11px;
        user-select: none;
    `;

    const leftColumn = document.createElement("div");
    leftColumn.style.cssText = `
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 4px;
    `;

    const topBar = document.createElement("div");
    topBar.style.cssText = `
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        padding: 5px 8px;
        background: #1c212b;
        border-radius: 4px;
        border: 1px solid #29303d;
        flex-shrink: 0;
    `;

    const infoLabel = document.createElement("div");
    infoLabel.style.cssText = "display:flex;align-items:center;gap:10px;color:#b8c4d9;flex-wrap:wrap;";

    const bridgeControl = document.createElement("div");
    bridgeControl.style.cssText = "display:flex;align-items:center;gap:6px;";

    const bridgeText = document.createElement("span");
    bridgeText.textContent = "Bridge Duration:";
    bridgeText.style.color = "#8fd3ff";

    const bridgeInput = document.createElement("input");
    bridgeInput.type = "number";
    bridgeInput.step = "0.1";
    bridgeInput.min = "0.1";
    bridgeInput.max = "30.0";
    bridgeInput.value = String(state.bridgeSec);
    bridgeInput.style.cssText = `
        width: 58px;
        padding: 2px 5px;
        background: #0f1217;
        color: #fff;
        border: 1px solid #3c475c;
        border-radius: 3px;
        font-size: 11px;
    `;

    const bridgeUnit = document.createElement("span");
    bridgeUnit.textContent = "s";
    bridgeUnit.style.color = "#9aa7bd";

    const statusProgressBox = document.createElement("div");
    statusProgressBox.style.cssText = `
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 210px;
    `;

    const statusStageText = document.createElement("span");
    statusStageText.textContent = "Idle";
    statusStageText.style.cssText = `
        font-size: 10px;
        font-weight: 700;
        color: #9fb0c9;
        white-space: nowrap;
    `;

    const progressTrack = document.createElement("div");
    progressTrack.style.cssText = `
        position: relative;
        flex: 1;
        min-width: 96px;
        height: 8px;
        background: #0e1219;
        border: 1px solid #354054;
        border-radius: 999px;
        overflow: hidden;
    `;

    const progressFill = document.createElement("div");
    progressFill.style.cssText = `
        width: 0%;
        height: 100%;
        background: linear-gradient(90deg, #4cc9f0, #5ba4ff);
        transition: width 0.18s ease;
    `;
    progressTrack.appendChild(progressFill);

    const progressPctLabel = document.createElement("span");
    progressPctLabel.textContent = "0%";
    progressPctLabel.style.cssText = `
        font-size: 9.5px;
        color: #8fd3ff;
        min-width: 28px;
        text-align: right;
        font-variant-numeric: tabular-nums;
    `;

    const modeSelectorBar = document.createElement("div");
    modeSelectorBar.style.cssText = `
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 6px;
        background: #12161e;
        border: 1px solid #30394a;
        border-radius: 999px;
        flex-wrap: wrap;
    `;

    const modeDefs = [
        {
            id: "ab",
            title: "Video A -> Bridge -> Video B",
            iconSvg: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="5" height="12" rx="1"></rect><path d="M9.5 12h5"></path><path d="M12.5 9l2.5 3-2.5 3"></path><rect x="17" y="6" width="5" height="12" rx="1"></rect></svg>`,
        },
        {
            id: "head_b",
            title: "Head Cut -> Video B",
            iconSvg: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h11"></path><path d="M12 8l4 4-4 4"></path><rect x="18" y="6" width="4" height="12" rx="1"></rect></svg>`,
        },
        {
            id: "a_loop",
            title: "Video A Loop",
            iconSvg: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>`,
        },
        {
            id: "a_retake",
            title: "Video A Retake",
            iconSvg: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path><polyline points="3 3 3 8 8 8"></polyline></svg>`,
        },
    ];

    const modeBtnEls = [];

    const renderModeButtons = () => {
        for (const item of modeBtnEls) {
            const isSelected = state.bridgeMode === item.id;
            const dotColor = isSelected ? "#4cc9f0" : "#5a6982";
            item.btn.style.background = isSelected ? "rgba(76, 201, 240, 0.16)" : "transparent";
            item.btn.style.borderColor = isSelected ? "#4cc9f0" : "transparent";
            item.btn.style.color = isSelected ? "#e8f6ff" : "#9fb0c9";
            item.radioCircle.style.borderColor = dotColor;
            item.radioInner.style.background = isSelected ? "#4cc9f0" : "transparent";
        }
        slotA.setLocked(state.bridgeMode === "head_b");
        slotB.setLocked(state.bridgeMode === "a_loop" || state.bridgeMode === "a_retake");
    };

    for (const m of modeDefs) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.title = m.title;
        btn.style.cssText = `
            display: inline-flex;
            align-items: center;
            gap: 4px;
            padding: 3px 6px;
            border-radius: 999px;
            border: 1px solid transparent;
            background: transparent;
            color: #9fb0c9;
            cursor: pointer;
            line-height: 1;
        `;

        const radioCircle = document.createElement("span");
        radioCircle.style.cssText = `
            width: 8px;
            height: 8px;
            border-radius: 50%;
            border: 1.5px solid #5a6982;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            box-sizing: border-box;
            flex-shrink: 0;
        `;

        const radioInner = document.createElement("span");
        radioInner.style.cssText = `
            width: 3.5px;
            height: 3.5px;
            border-radius: 50%;
            background: transparent;
        `;
        radioCircle.appendChild(radioInner);

        const iconWrap = document.createElement("span");
        iconWrap.style.cssText = "display:inline-flex;align-items:center;justify-content:center;";
        iconWrap.innerHTML = m.iconSvg;

        btn.append(radioCircle, iconWrap);
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            state.bridgeMode = m.id;
            updateUI();
        });

        modeSelectorBar.appendChild(btn);
        modeBtnEls.push({ id: m.id, btn, radioCircle, radioInner });
    }

    statusProgressBox.append(statusStageText, progressTrack, progressPctLabel);
    topBar.append(infoLabel, modeSelectorBar, statusProgressBox);

    const tracksRow = document.createElement("div");
    tracksRow.style.cssText = `
        display: flex;
        align-items: stretch;
        gap: 6px;
        height: ${state.previewH}px;
        min-height: ${MIN_PREVIEW_H}px;
        flex-shrink: 0;
    `;

    function buildVideoSlot(slotKey, titleText, accentColor) {
        const slot = document.createElement("div");
        slot.style.cssText = `
            position: relative;
            flex: 1 1 0;
            min-width: 110px;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            background: #1a1f29;
            border: 1px solid #30394a;
            border-radius: 5px;
            overflow: hidden;
        `;

        const header = document.createElement("div");
        header.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 4px;
            padding: 4px 6px;
            background: rgba(10, 13, 18, 0.85);
            border-bottom: 1px solid #2a3242;
            z-index: 6;
            flex-shrink: 0;
        `;

        const leftMeta = document.createElement("div");
        leftMeta.style.cssText = "display:flex;align-items:center;gap:5px;min-width:0;flex:1;";

        const badge = document.createElement("span");
        badge.textContent = titleText;
        badge.style.cssText = `
            padding: 1px 5px;
            border-radius: 3px;
            background: ${accentColor};
            color: #0b0e14;
            font-weight: 700;
            font-size: 10px;
            flex-shrink: 0;
        `;

        const fileLabel = document.createElement("span");
        const placeholderText = slotKey === "a" ? "Drop Video A" : "Drop Video B";
        fileLabel.textContent = slotKey === "a" ? (state.videoAName || placeholderText) : (state.videoBName || placeholderText);
        fileLabel.title = fileLabel.textContent;
        fileLabel.style.cssText = `
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            color: #d6dfef;
            font-size: 10px;
        `;

        leftMeta.append(badge, fileLabel);

        const folderBtn = document.createElement("button");
        folderBtn.type = "button";
        folderBtn.title = "Select video from folder";
        folderBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>`;
        folderBtn.style.cssText = `
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 22px;
            height: 20px;
            padding: 0;
            background: #252d3b;
            color: #dce5f5;
            border: 1px solid #3c475c;
            border-radius: 3px;
            cursor: pointer;
            flex-shrink: 0;
        `;

        const fileInput = document.createElement("input");
        fileInput.type = "file";
        fileInput.accept = "video/*,.mp4,.mov,.webm,.mkv,.avi";
        fileInput.style.display = "none";

        header.append(leftMeta, folderBtn, fileInput);

        const mediaBodyWrap = document.createElement("div");
        mediaBodyWrap.style.cssText = `
            position: relative;
            flex: 1;
            min-height: 54px;
            display: flex;
            flex-direction: column;
            background: #0c0f15;
            overflow: hidden;
        `;

        const previewStage = document.createElement("div");
        previewStage.style.cssText = `
            position: relative;
            flex: 1;
            min-height: 28px;
            background: #090c11;
            overflow: hidden;
        `;

        const videoEl = document.createElement("video");
        videoEl.playsInline = true;
        videoEl.preload = "metadata";
        videoEl.volume = 0.8;
        videoEl.style.cssText = `
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            object-fit: contain;
            background: #090c11;
            pointer-events: none;
        `;

        const emptyPlaceholder = document.createElement("div");
        emptyPlaceholder.textContent = slotKey === "a" ? "No Video A Loaded" : "No Video B Loaded";
        emptyPlaceholder.style.cssText = `
            position: absolute;
            inset: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #6f7d95;
            font-size: 10px;
            pointer-events: none;
            z-index: 1;
        `;

        previewStage.append(videoEl, emptyPlaceholder);

        const trimStripHeader = document.createElement("div");
        trimStripHeader.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 6px;
            padding: 2px 6px;
            background: #111620;
            border-top: 1px solid #242c3c;
            font-size: 9px;
            color: #9fb0c9;
            flex-shrink: 0;
        `;

        const trimBadge = document.createElement("span");
        trimBadge.style.cssText = `
            color: #e8effa;
            font-size: 9px;
            font-variant-numeric: tabular-nums;
            white-space: nowrap;
        `;

        const zoomBadgeWrap = document.createElement("div");
        zoomBadgeWrap.style.cssText = `
            display: inline-flex;
            align-items: center;
            gap: 3px;
            padding: 0 5px;
            border-radius: 999px;
            background: rgba(18, 24, 34, 0.92);
            border: 1px solid rgba(148, 163, 184, 0.28);
            font-size: 9px;
            color: #cbd5e1;
            flex-shrink: 0;
        `;
        const zoomOutBtn = document.createElement("button");
        zoomOutBtn.type = "button";
        zoomOutBtn.textContent = "-";
        zoomOutBtn.title = "Zoom out frame bar";
        zoomOutBtn.style.cssText = "border:none;background:transparent;color:#cbd5e1;cursor:pointer;padding:0 2px;font-weight:700;font-size:10px;line-height:1;";

        const zoomLabel = document.createElement("span");
        zoomLabel.textContent = "1.0x";
        zoomLabel.style.cssText = "min-width:24px;text-align:center;font-variant-numeric:tabular-nums;";

        const zoomInBtn = document.createElement("button");
        zoomInBtn.type = "button";
        zoomInBtn.textContent = "+";
        zoomInBtn.title = "Zoom in frame bar (more frames)";
        zoomInBtn.style.cssText = "border:none;background:transparent;color:#cbd5e1;cursor:pointer;padding:0 2px;font-weight:700;font-size:10px;line-height:1;";

        zoomBadgeWrap.append(zoomOutBtn, zoomLabel, zoomInBtn);
        trimStripHeader.append(trimBadge, zoomBadgeWrap);

        const trimArea = document.createElement("div");
        trimArea.style.cssText = `
            position: relative;
            height: 34px;
            min-height: 34px;
            background: #0b0e14;
            border-top: 1px solid #232b3a;
            overflow: hidden;
            touch-action: none;
            flex-shrink: 0;
        `;

        const filmstripCanvas = document.createElement("canvas");
        filmstripCanvas.style.cssText = `
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 1;
        `;

        const leftMask = document.createElement("div");
        leftMask.style.cssText = `
            position: absolute;
            top: 0; left: 0; bottom: 0;
            background: rgba(5, 7, 10, 0.72);
            pointer-events: none;
            z-index: 2;
        `;

        const rightMask = document.createElement("div");
        rightMask.style.cssText = `
            position: absolute;
            top: 0; right: 0; bottom: 0;
            background: rgba(5, 7, 10, 0.72);
            pointer-events: none;
            z-index: 2;
        `;

        const activeBox = document.createElement("div");
        activeBox.style.cssText = `
            position: absolute;
            top: 0; bottom: 0;
            border-top: 2px solid ${accentColor};
            border-bottom: 2px solid ${accentColor};
            box-sizing: border-box;
            pointer-events: none;
            z-index: 2;
        `;

        const leftHandle = document.createElement("div");
        leftHandle.title = "Drag left edge to set trim start";
        leftHandle.style.cssText = `
            position: absolute;
            top: 0; bottom: 0;
            width: 9px;
            background: ${accentColor};
            cursor: ew-resize;
            z-index: 4;
            display: flex;
            align-items: center;
            justify-content: center;
            touch-action: none;
        `;
        leftHandle.innerHTML = `<span style="width:2px;height:14px;background:#0b0e14;border-radius:1px;"></span>`;

        const rightHandle = document.createElement("div");
        rightHandle.title = "Drag right edge to set trim end";
        rightHandle.style.cssText = `
            position: absolute;
            top: 0; bottom: 0;
            width: 9px;
            background: ${accentColor};
            cursor: ew-resize;
            z-index: 4;
            display: flex;
            align-items: center;
            justify-content: center;
            touch-action: none;
        `;
        rightHandle.innerHTML = `<span style="width:2px;height:14px;background:#0b0e14;border-radius:1px;"></span>`;

        trimArea.append(
            filmstripCanvas,
            leftMask,
            rightMask,
            activeBox,
            leftHandle,
            rightHandle
        );

        mediaBodyWrap.append(previewStage, trimStripHeader, trimArea);

        const transportBar = document.createElement("div");
        transportBar.style.cssText = `
            display: flex;
            align-items: center;
            gap: 5px;
            padding: 4px 6px;
            background: #12161e;
            border-top: 1px solid #283040;
            z-index: 6;
            flex-shrink: 0;
        `;

        const playBtn = document.createElement("button");
        playBtn.type = "button";
        playBtn.title = "Play / Pause";
        playBtn.textContent = "▶";
        playBtn.style.cssText = `
            width: 22px;
            height: 20px;
            padding: 0;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            background: ${accentColor};
            color: #0b0e14;
            border: none;
            border-radius: 3px;
            font-weight: 700;
            font-size: 10px;
            cursor: pointer;
            flex-shrink: 0;
        `;

        const seekBar = document.createElement("input");
        seekBar.type = "range";
        seekBar.min = "0";
        seekBar.max = "1000";
        seekBar.step = "1";
        seekBar.value = "0";
        seekBar.title = "Seek preview";
        seekBar.style.cssText = `
            flex: 1;
            min-width: 30px;
            height: 14px;
            cursor: pointer;
            accent-color: ${accentColor};
        `;

        const timeReadout = document.createElement("span");
        timeReadout.textContent = "0.0s / 4.0s";
        timeReadout.style.cssText = `
            font-size: 9.5px;
            color: #b8c4d9;
            white-space: nowrap;
            flex-shrink: 0;
        `;

        const muteBtn = document.createElement("button");
        muteBtn.type = "button";
        muteBtn.title = "Mute / Unmute";
        muteBtn.textContent = "🔊";
        muteBtn.style.cssText = `
            width: 22px;
            height: 20px;
            padding: 0;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            background: #232b3a;
            color: #e6ecf5;
            border: 1px solid #384359;
            border-radius: 3px;
            font-size: 10px;
            cursor: pointer;
            flex-shrink: 0;
        `;

        const volumeBar = document.createElement("input");
        volumeBar.type = "range";
        volumeBar.min = "0";
        volumeBar.max = "100";
        volumeBar.step = "1";
        volumeBar.value = "80";
        volumeBar.title = "Volume";
        volumeBar.style.cssText = `
            width: 38px;
            height: 14px;
            cursor: pointer;
            accent-color: ${accentColor};
            flex-shrink: 0;
        `;

        transportBar.append(playBtn, seekBar, timeReadout, muteBtn, volumeBar);
        slot.append(header, mediaBodyWrap, transportBar);

        let activeDrag = null;

        function getDuration() {
            if (Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
                return videoEl.duration;
            }
            return slotKey === "a" ? state.videoADuration : state.videoBDuration;
        }

        function seekVideoToRatio(ratio) {
            const clampedRatio = clamp(ratio, 0, 1);
            const dur = Math.max(0.01, getDuration());
            seekBar.value = String(Math.round(clampedRatio * 1000));
            timeReadout.textContent = `${formatTime(clampedRatio * dur)} / ${formatTime(dur)}`;
            if (videoEl.src && Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
                const targetSec = clampedRatio * videoEl.duration;
                try {
                    if (typeof videoEl.fastSeek === "function" && videoEl.paused) {
                        videoEl.fastSeek(targetSec);
                    } else {
                        videoEl.currentTime = targetSec;
                    }
                } catch {
                    videoEl.currentTime = targetSec;
                }
            }
        }

        function syncPlayheadUI() {
            const dur = Math.max(0.01, getDuration());
            const cur = clamp(videoEl.currentTime || 0, 0, dur);
            const ratio = cur / dur;
            seekBar.value = String(Math.round(ratio * 1000));
            timeReadout.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
            playBtn.textContent = videoEl.paused ? "▶" : "❚❚";
        }

        function syncVolumeUI() {
            const isMuted = videoEl.muted || videoEl.volume <= 0.001;
            muteBtn.textContent = isMuted ? "🔇" : "🔊";
            if (!isMuted) {
                volumeBar.value = String(Math.round(videoEl.volume * 100));
            }
        }

        async function extractWaveformFromUrl(url) {
            if (!url) return;
            try {
                const res = await fetch(url);
                if (!res.ok) return;
                const arrayBuf = await res.arrayBuffer();
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (!AudioCtx) return;
                const ctx = new AudioCtx();
                const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
                const ch0 = decoded.getChannelData(0);
                const buckets = 160;
                const step = Math.max(1, Math.floor(ch0.length / buckets));
                const peaks = new Float32Array(buckets);
                for (let i = 0; i < buckets; i++) {
                    let maxVal = 0;
                    const start = i * step;
                    const end = Math.min(ch0.length, start + step);
                    for (let j = start; j < end; j++) {
                        const v = Math.abs(ch0[j]);
                        if (v > maxVal) maxVal = v;
                    }
                    peaks[i] = maxVal;
                }
                audioPeaks[slotKey] = peaks;
                await ctx.close();
                drawWaveform();
            } catch {
                // ignore
            }
        }

        function attachMediaSource(sourceUrl, displayName, restoreTrimRatio = null) {
            if (!sourceUrl) return;
            videoEl.src = sourceUrl;
            emptyPlaceholder.style.display = "none";
            if (displayName) {
                fileLabel.textContent = displayName;
                fileLabel.title = displayName;
            }

            videoEl.onloadedmetadata = () => {
                const dur = Number.isFinite(videoEl.duration) && videoEl.duration > 0 ? videoEl.duration : 4.0;
                if (slotKey === "a") {
                    state.videoADuration = dur;
                } else {
                    state.videoBDuration = dur;
                }
                if (Array.isArray(restoreTrimRatio) && restoreTrimRatio.length === 2) {
                    const startSec = clamp(restoreTrimRatio[0], 0, 1) * dur;
                    videoEl.currentTime = startSec;
                }
                syncVolumeUI();
                syncPlayheadUI();
                updateUI();
            };

            extractWaveformFromUrl(sourceUrl);
        }

        function restoreFromSavedState(savedName, savedDuration, savedTrim) {
            const effectiveName = savedName || "";
            if (savedDuration && savedDuration > 0) {
                if (slotKey === "a") state.videoADuration = savedDuration;
                else state.videoBDuration = savedDuration;
            }
            if (effectiveName && effectiveName !== "none") {
                if (slotKey === "a") state.videoAName = effectiveName;
                else state.videoBName = effectiveName;
                attachMediaSource(buildInputViewUrl(effectiveName), effectiveName, savedTrim);
            } else {
                fileLabel.textContent = slotKey === "a" ? "Drop Video A" : "Drop Video B";
                fileLabel.title = fileLabel.textContent;
            }
        }

        muteBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (videoEl.muted) {
                videoEl.muted = false;
                if (videoEl.volume <= 0.001) videoEl.volume = 0.8;
            } else {
                videoEl.muted = true;
            }
            syncVolumeUI();
        });

        volumeBar.addEventListener("input", (e) => {
            e.stopPropagation();
            const vol = clamp((parseFloat(volumeBar.value) || 0) / 100, 0, 1);
            videoEl.volume = vol;
            videoEl.muted = vol <= 0.001;
            syncVolumeUI();
        });

        playBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (!videoEl.src) return;
            const trimArr = slotKey === "a" ? state.aTrim : state.bTrim;
            const dur = getDuration();
            if (videoEl.paused) {
                if (videoEl.currentTime < trimArr[0] * dur || videoEl.currentTime >= trimArr[1] * dur) {
                    videoEl.currentTime = trimArr[0] * dur;
                }
                videoEl.play().catch(() => {});
            } else {
                videoEl.pause();
            }
            syncPlayheadUI();
        });

        seekBar.addEventListener("input", () => {
            seekVideoToRatio(clamp((parseFloat(seekBar.value) || 0) / 1000, 0, 1));
        });

        videoEl.addEventListener("timeupdate", () => {
            if (activeDrag) return;
            const trimArr = slotKey === "a" ? state.aTrim : state.bTrim;
            const dur = videoEl.duration;
            if (Number.isFinite(dur) && dur > 0 && !videoEl.paused) {
                const endSec = trimArr[1] * dur;
                if (videoEl.currentTime >= endSec) {
                    videoEl.currentTime = trimArr[0] * dur;
                }
            }
            syncPlayheadUI();
        });

        videoEl.addEventListener("play", syncPlayheadUI);
        videoEl.addEventListener("pause", syncPlayheadUI);
        videoEl.addEventListener("ended", () => {
            videoEl.currentTime = 0;
            syncPlayheadUI();
        });

        async function handleSelectedFile(file) {
            if (!file) return;
            const blobUrl = URL.createObjectURL(file);
            if (slotKey === "a") state.videoAName = file.name;
            else state.videoBName = file.name;
            attachMediaSource(blobUrl, file.name);
            syncWidgetValue(node, state);

            try {
                const uploadedName = await uploadMediaFile(file);
                if (slotKey === "a") state.videoAName = uploadedName;
                else state.videoBName = uploadedName;
                fileLabel.textContent = uploadedName;
                fileLabel.title = uploadedName;
                syncWidgetValue(node, state);
            } catch (err) {
                console.warn(`[${EXTENSION_NAME}] upload warning:`, err);
            }
        }

        folderBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            fileInput.click();
        });

        fileInput.addEventListener("change", () => {
            const f = fileInput.files?.[0];
            if (f) handleSelectedFile(f);
            fileInput.value = "";
        });

        slot.addEventListener("dragover", (e) => {
            e.preventDefault();
            e.stopPropagation();
            slot.style.borderColor = accentColor;
        });
        slot.addEventListener("dragleave", (e) => {
            e.preventDefault();
            e.stopPropagation();
            slot.style.borderColor = "#30394a";
        });
        slot.addEventListener("drop", (e) => {
            e.preventDefault();
            e.stopPropagation();
            slot.style.borderColor = "#30394a";
            const file = e.dataTransfer?.files?.[0];
            if (file) handleSelectedFile(file);
        });

        function stopActiveTrimDrag(finalClientX = null) {
            if (!activeDrag) return;
            const current = activeDrag;
            activeDrag = null;
            if (current.rafId !== null) {
                cancelAnimationFrame(current.rafId);
                current.rafId = null;
            }
            window.removeEventListener("pointermove", current.onMove);
            window.removeEventListener("pointerup", current.onUp);
            window.removeEventListener("mousemove", current.onMove);
            window.removeEventListener("mouseup", current.onUp);
            window.removeEventListener("pointercancel", current.onCancel);
            window.removeEventListener("blur", current.onCancel);

            const xToUse = typeof finalClientX === "number" ? finalClientX : current.latestClientX;
            if (typeof xToUse === "number") {
                current.applyClientX(xToUse);
            }
            syncPlayheadUI();
        }

        function attachTrimDrag(isLeft) {
            const handle = isLeft ? leftHandle : rightHandle;
            handle.addEventListener("click", (e) => {
                e.stopPropagation();
                stopActiveTrimDrag(e.clientX);
            });
            handle.addEventListener("dblclick", (e) => {
                e.stopPropagation();
                stopActiveTrimDrag(e.clientX);
            });

            handle.addEventListener("pointerdown", (e) => {
                e.stopPropagation();
                e.preventDefault();
                if (activeDrag) stopActiveTrimDrag(e.clientX);

                const applyClientX = (clientX) => {
                    const rect = trimArea.getBoundingClientRect();
                    const width = Math.max(1, rect.width);
                    const ratio = clamp((clientX - rect.left) / width, 0, 1);
                    const trimArr = slotKey === "a" ? state.aTrim : state.bTrim;
                    if (isLeft) {
                        trimArr[0] = clamp(ratio, 0, trimArr[1] - 0.05);
                        seekVideoToRatio(trimArr[0]);
                    } else {
                        trimArr[1] = clamp(ratio, trimArr[0] + 0.05, 1);
                        seekVideoToRatio(trimArr[1]);
                    }
                    updateUI();
                };

                const dragSession = {
                    isLeft,
                    latestClientX: e.clientX,
                    rafId: null,
                    applyClientX,
                    onMove: null,
                    onUp: null,
                    onCancel: null,
                };

                const tickDrag = () => {
                    if (!activeDrag || activeDrag !== dragSession) return;
                    applyClientX(dragSession.latestClientX);
                    dragSession.rafId = requestAnimationFrame(tickDrag);
                };

                dragSession.onMove = (ev) => {
                    if (!activeDrag || activeDrag !== dragSession) return;
                    if (typeof ev.buttons === "number" && ev.buttons === 0 && ev.type === "mousemove") {
                        stopActiveTrimDrag(ev.clientX);
                        return;
                    }
                    if (typeof ev.clientX === "number") {
                        dragSession.latestClientX = ev.clientX;
                    }
                };

                dragSession.onUp = (ev) => {
                    const clientX = ev && typeof ev.clientX === "number" ? ev.clientX : dragSession.latestClientX;
                    stopActiveTrimDrag(clientX);
                };

                dragSession.onCancel = () => {
                    stopActiveTrimDrag(dragSession.latestClientX);
                };

                activeDrag = dragSession;
                applyClientX(dragSession.latestClientX);
                dragSession.rafId = requestAnimationFrame(tickDrag);

                window.addEventListener("pointermove", dragSession.onMove, { passive: true });
                window.addEventListener("pointerup", dragSession.onUp, { capture: true });
                window.addEventListener("mousemove", dragSession.onMove, { passive: true });
                window.addEventListener("mouseup", dragSession.onUp, { capture: true });
                window.addEventListener("pointercancel", dragSession.onCancel);
                window.addEventListener("blur", dragSession.onCancel);
            });
        }

        attachTrimDrag(true);
        attachTrimDrag(false);
        trimArea.addEventListener("pointerdown", (e) => {
            if (e.target === leftHandle || e.target === rightHandle) return;
            e.stopPropagation();
            const rect = trimArea.getBoundingClientRect();
            const ratio = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
            const trimArr = slotKey === "a" ? state.aTrim : state.bTrim;
            if (e.shiftKey) {
                const distL = Math.abs(ratio - trimArr[0]);
                const distR = Math.abs(ratio - trimArr[1]);
                if (distL <= distR) {
                    trimArr[0] = clamp(ratio, 0, trimArr[1] - 0.05);
                } else {
                    trimArr[1] = clamp(ratio, trimArr[0] + 0.05, 1);
                }
                updateUI();
            }
            seekVideoToRatio(ratio);
        });


        let stripZoom = 1.0;
        const frameCache = new Map();
        let filmstripTimer = null;

        function updateZoomUI() {
            zoomLabel.textContent = `${stripZoom.toFixed(1)}x`;
        }

        zoomOutBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            stripZoom = clamp(Number((stripZoom - 0.5).toFixed(1)), 1.0, 4.0);
            updateZoomUI();
            scheduleFilmstripRender();
        });

        zoomInBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            stripZoom = clamp(Number((stripZoom + 0.5).toFixed(1)), 1.0, 4.0);
            updateZoomUI();
            scheduleFilmstripRender();
        });

        function scheduleFilmstripRender() {
            if (filmstripTimer) clearTimeout(filmstripTimer);
            filmstripTimer = setTimeout(() => {
                filmstripTimer = null;
                renderFilmstrip();
            }, 90);
        }

        function renderFilmstrip() {
            const rect = trimArea.getBoundingClientRect();
            const w = Math.max(80, Math.floor(rect.width || 220));
            const h = Math.max(36, Math.floor(rect.height || 90));
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            filmstripCanvas.width = w * dpr;
            filmstripCanvas.height = h * dpr;
            const ctx = filmstripCanvas.getContext("2d");
            if (!ctx) return;
            ctx.save();
            ctx.scale(dpr, dpr);
            ctx.clearRect(0, 0, w, h);

            const dur = getDuration();
            const trimArr = slotKey === "a" ? state.aTrim : state.bTrim;
            const spanRatio = clamp(trimArr[1] - trimArr[0], 0.05, 1.0);
            // Zooming in shows more frame tiles across the slot
            const baseTiles = clamp(Math.round((w / 46) * stripZoom), 4, 36);
            const tileW = w / baseTiles;

            if (!videoEl.src || !Number.isFinite(videoEl.duration) || videoEl.duration <= 0) {
                // Subtle placeholder ticks when no video is loaded yet
                ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
                ctx.lineWidth = 1;
                for (let i = 0; i < baseTiles; i++) {
                    const tx = i * tileW;
                    ctx.strokeRect(tx + 1, 2, Math.max(1, tileW - 2), h - 4);
                }
                ctx.restore();
                return;
            }

            // Draw cached thumbnails immediately and capture missing timestamps asynchronously
            const missingTimes = [];
            for (let i = 0; i < baseTiles; i++) {
                const fracInTrim = baseTiles > 1 ? i / (baseTiles - 1) : 0;
                const videoFrac = clamp(trimArr[0] + fracInTrim * spanRatio, 0, 1);
                const tSec = Number((videoFrac * videoEl.duration).toFixed(2));
                const cacheKey = `${videoEl.src}__${tSec}`;
                const tx = i * tileW;

                if (frameCache.has(cacheKey)) {
                    const cachedCanvas = frameCache.get(cacheKey);
                    ctx.drawImage(cachedCanvas, tx, 0, tileW, h);
                } else {
                    ctx.fillStyle = "rgba(18, 24, 34, 0.7)";
                    ctx.fillRect(tx, 0, tileW, h);
                    ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
                    ctx.strokeRect(tx + 0.5, 0.5, Math.max(1, tileW - 1), h - 1);
                    missingTimes.push({ tSec, cacheKey });
                }
            }
            ctx.restore();

            if (missingTimes.length > 0 && videoEl.paused) {
                captureNextThumb(missingTimes.slice(0, 6));
            }
        }

        let capturingThumb = false;
        function captureNextThumb(queue) {
            if (capturingThumb || !queue.length || !videoEl.src) return;
            capturingThumb = true;
            const prevTime = videoEl.currentTime;
            let idx = 0;

            const stepCapture = () => {
                if (idx >= queue.length) {
                    try { videoEl.currentTime = prevTime; } catch { /* ignore */ }
                    capturingThumb = false;
                    renderFilmstrip();
                    return;
                }
                const item = queue[idx++];
                const onSeeked = () => {
                    videoEl.removeEventListener("seeked", onSeeked);
                    try {
                        const off = document.createElement("canvas");
                        off.width = 64;
                        off.height = 48;
                        const octx = off.getContext("2d");
                        if (octx) {
                            octx.drawImage(videoEl, 0, 0, off.width, off.height);
                            frameCache.set(item.cacheKey, off);
                        }
                    } catch {
                        // ignore
                    }
                    stepCapture();
                };
                videoEl.addEventListener("seeked", onSeeked, { once: true });
                try {
                    videoEl.currentTime = clamp(item.tSec, 0, Math.max(0, videoEl.duration - 0.01));
                } catch {
                    videoEl.removeEventListener("seeked", onSeeked);
                    stepCapture();
                }
            };

            stepCapture();
        }

        function renderSlotTrim() {
            const trimArr = slotKey === "a" ? state.aTrim : state.bTrim;
            const dur = getDuration();
            const sPct = trimArr[0] * 100;
            const ePct = trimArr[1] * 100;

            leftMask.style.width = `${sPct}%`;
            rightMask.style.width = `${100 - ePct}%`;
            activeBox.style.left = `${sPct}%`;
            activeBox.style.width = `${Math.max(0, ePct - sPct)}%`;

            leftHandle.style.left = `calc(${sPct}% - 4.5px)`;
            rightHandle.style.left = `calc(${ePct}% - 4.5px)`;

            const secStart = (trimArr[0] * dur).toFixed(2);
            const secEnd = (trimArr[1] * dur).toFixed(2);
            const secSpan = ((trimArr[1] - trimArr[0]) * dur).toFixed(2);
            trimBadge.textContent = `${secStart}s - ${secEnd}s (${secSpan}s)`;
            if (!activeDrag) {
                syncPlayheadUI();
            }
            scheduleFilmstripRender();
        }

        syncVolumeUI();
        players[slotKey] = {
            pause: () => {
                videoEl.pause();
                syncPlayheadUI();
            },
            restoreFromSavedState,
        };

        const lockOverlay = document.createElement("div");
        lockOverlay.style.cssText = `
            display: none;
            position: absolute;
            inset: 0;
            background: rgba(14, 17, 23, 0.72);
            backdrop-filter: grayscale(1);
            z-index: 15;
            align-items: center;
            justify-content: center;
            color: #9aa7bd;
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 0.04em;
            pointer-events: auto;
            cursor: not-allowed;
        `;
        lockOverlay.textContent = slotKey === "a" ? "LOCKED (Head-B Mode)" : "LOCKED (A-Loop Mode)";
        slot.appendChild(lockOverlay);

        const setLocked = (locked) => {
            lockOverlay.style.display = locked ? "flex" : "none";
            slot.style.opacity = locked ? "0.42" : "1";
            slot.style.filter = locked ? "grayscale(100%)" : "none";
            folderBtn.disabled = locked;
            playBtn.disabled = locked;
            seekBar.disabled = locked;
            muteBtn.disabled = locked;
            volumeBar.disabled = locked;
            if (locked) {
                videoEl.pause();
                syncPlayheadUI();
            }
        };

        return { el: slot, renderSlotTrim, setLocked };
    }

    const bridgeSlot = document.createElement("div");
    bridgeSlot.style.cssText = `
        position: relative;
        width: 118px;
        min-width: 88px;
        max-width: 180px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        background: repeating-linear-gradient(
            -45deg,
            rgba(72, 149, 239, 0.14),
            rgba(72, 149, 239, 0.14) 8px,
            rgba(72, 149, 239, 0.05) 8px,
            rgba(72, 149, 239, 0.05) 16px
        );
        border: 1px dashed #5ba4ff;
        border-radius: 5px;
        padding: 6px;
        text-align: center;
        flex-shrink: 0;
    `;

    const bridgeTitle = document.createElement("div");
    bridgeTitle.textContent = "BRIDGE";
    bridgeTitle.style.cssText = `
        font-weight: 800;
        letter-spacing: 0.06em;
        color: #8fd3ff;
        font-size: 11px;
    `;

    const bridgeDurationDisplay = document.createElement("div");
    bridgeDurationDisplay.title = "Click to type bridge duration (seconds)";
    bridgeDurationDisplay.style.cssText = `
        font-size:12px;
        font-weight:700;
        color:#ffffff;
        cursor:text;
        padding: 1px 6px;
        border-radius: 3px;
        border: 1px solid transparent;
        background: rgba(15, 18, 23, 0.45);
    `;

    const bridgeInlineInput = document.createElement("input");
    bridgeInlineInput.type = "number";
    bridgeInlineInput.step = "0.1";
    bridgeInlineInput.min = "0.1";
    bridgeInlineInput.max = "30.0";
    bridgeInlineInput.style.cssText = `
        display: none;
        width: 66px;
        padding: 1px 4px;
        background: #0f1217;
        color: #fff;
        border: 1px solid #5ba4ff;
        border-radius: 3px;
        font-size: 11px;
        text-align: center;
    `;

    const commitBridgeInline = () => {
        const val = clamp(parseFloat(bridgeInlineInput.value) || 0.1, 0.1, 30.0);
        state.bridgeSec = val;
        bridgeInlineInput.style.display = "none";
        bridgeDurationDisplay.style.display = "inline-block";
        updateUI();
    };

    bridgeDurationDisplay.addEventListener("click", (e) => {
        e.stopPropagation();
        bridgeInlineInput.value = String(state.bridgeSec.toFixed(1));
        bridgeDurationDisplay.style.display = "none";
        bridgeInlineInput.style.display = "inline-block";
        bridgeInlineInput.focus();
        bridgeInlineInput.select();
    });

    bridgeInlineInput.addEventListener("change", commitBridgeInline);
    bridgeInlineInput.addEventListener("blur", commitBridgeInline);
    bridgeInlineInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            commitBridgeInline();
        } else if (e.key === "Escape") {
            e.preventDefault();
            bridgeInlineInput.style.display = "none";
            bridgeDurationDisplay.style.display = "inline-block";
        }
    });

    const bridgeSlider = document.createElement("input");
    bridgeSlider.type = "range";
    bridgeSlider.min = "0.2";
    bridgeSlider.max = "10.0";
    bridgeSlider.step = "0.1";
    bridgeSlider.value = String(state.bridgeSec);
    bridgeSlider.style.cssText = "width:100%;cursor:pointer;accent-color:#5ba4ff;";

    bridgeSlot.append(bridgeTitle, bridgeDurationDisplay, bridgeInlineInput, bridgeSlider);

    const slotA = buildVideoSlot("a", "VIDEO A", "#4cc9f0");
    const slotB = buildVideoSlot("b", "VIDEO B", "#f72585");
    tracksRow.append(slotA.el, bridgeSlot, slotB.el);

    const heightsStorageKey = "cuih3b_section_heights_v1";

    function writeBackupHeights(hObj) {
        try {
            const payload = JSON.stringify({
                previewH: hObj.previewH,
                waveH: hObj.waveH,
                refH: hObj.refH,
                promptH: hObj.promptH,
            });
            window.localStorage?.setItem(heightsStorageKey, payload);
        } catch {
            // ignore
        }
    }

    function readBackupHeights() {
        try {
            const raw = window.localStorage?.getItem(heightsStorageKey);
            if (!raw) return null;
            const obj = JSON.parse(raw);
            if (obj && typeof obj === "object") return obj;
        } catch {
            // ignore
        }
        return null;
    }

    function applySectionHeightsToDom(targetState) {
        if (!targetState) return;
        tracksRow.style.height = `${targetState.previewH}px`;
        waveSection.style.height = `${targetState.waveH}px`;
        for (const sv of refSlotViews) {
            sv.card.style.height = `${targetState.refH}px`;
        }
        promptTextarea.style.height = `${targetState.promptH}px`;
    }

    const persistHeights = () => {
        const snap = {
            previewH: clamp(Number(state.previewH) || DEFAULT_PREVIEW_H, MIN_PREVIEW_H, MAX_PREVIEW_H),
            waveH: clamp(Number(state.waveH) || DEFAULT_WAVE_H, MIN_WAVE_H, MAX_WAVE_H),
            refH: clamp(Number(state.refH) || DEFAULT_REF_H, MIN_REF_H, MAX_REF_H),
            promptH: clamp(Number(state.promptH) || DEFAULT_PROMPT_H, MIN_PROMPT_H, MAX_PROMPT_H),
        };
        state.previewH = snap.previewH;
        state.waveH = snap.waveH;
        state.refH = snap.refH;
        state.promptH = snap.promptH;
        node.properties = node.properties || {};
        node.properties.cuih3bSavedHeights = { ...snap };
        writeBackupHeights(snap);
        syncWidgetValue(node, state);
        if (typeof app.graph?.setDirtyCanvas === "function") {
            app.graph.setDirtyCanvas(true, true);
        }
    };

    const previewResizeHandle = createResizeHandle(
        "Drag to resize preview height",
        (dy) => {
            state.previewH = clamp(state.previewH + dy, MIN_PREVIEW_H, MAX_PREVIEW_H);
            tracksRow.style.height = `${state.previewH}px`;
            refreshDomWidgetHeight(true);
        },
        persistHeights
    );

    const waveSection = document.createElement("div");
    waveSection.style.cssText = `
        display: flex;
        flex-direction: column;
        gap: 3px;
        padding: 6px 8px;
        background: #10141b;
        border: 1px solid #262e3d;
        border-radius: 5px;
        height: ${state.waveH}px;
        min-height: ${MIN_WAVE_H}px;
        flex-shrink: 0;
    `;

    const waveHeader = document.createElement("div");
    waveHeader.style.cssText = "display:flex;justify-content:space-between;color:#8fa0bd;font-size:10px;flex-shrink:0;";
    waveHeader.innerHTML = `<span>AUDIO WAVEFORM (A / BRIDGE / B)</span><span>Trimmed Active</span>`;

    const waveCanvas = document.createElement("canvas");
    waveCanvas.style.cssText = "width:100%;flex:1;min-height:24px;display:block;border-radius:3px;";

    waveSection.append(waveHeader, waveCanvas);

    const waveResizeHandle = createResizeHandle(
        "Drag to resize audio waveform height",
        (dy) => {
            state.waveH = clamp(state.waveH + dy, MIN_WAVE_H, MAX_WAVE_H);
            waveSection.style.height = `${state.waveH}px`;
            refreshDomWidgetHeight(true);
            drawWaveform();
        },
        persistHeights
    );

    const promptSection = document.createElement("div");
    promptSection.style.cssText = `
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 6px 8px;
        background: #171c25;
        border: 1px solid #2b3446;
        border-radius: 5px;
        flex-shrink: 0;
    `;

    const promptHeader = document.createElement("div");
    promptHeader.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;color:#9eb0cc;font-size:10px;flex-shrink:0;";

    const promptTitle = document.createElement("span");
    promptTitle.textContent = "PROMPT";
    promptTitle.style.cssText = "font-weight:700;color:#c8d6ec;";

    const promptSocketBtn = document.createElement("button");
    promptSocketBtn.type = "button";
    promptSocketBtn.title = "Drag a STRING wire here, click to connect selected STRING node, or click when connected to unlink";
    promptSocketBtn.style.cssText = `
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 8px;
        border-radius: 999px;
        background: #101722;
        border: 1px solid #43688f;
        color: #9bd8ff;
        font-size: 9.5px;
        font-weight: 600;
        cursor: pointer;
    `;

    promptHeader.append(promptTitle, promptSocketBtn);

    const promptTextarea = document.createElement("textarea");
    promptTextarea.rows = 2;
    promptTextarea.placeholder = "Enter prompt or drop a STRING wire onto prompt_input...";
    promptTextarea.value = state.prompt || "";
    promptTextarea.style.cssText = `
        width: 100%;
        box-sizing: border-box;
        resize: none;
        height: ${state.promptH}px;
        min-height: ${MIN_PROMPT_H}px;
        max-height: ${MAX_PROMPT_H}px;
        padding: 5px 7px;
        background: #0d1016;
        color: #f0f5fc;
        border: 1px solid #354054;
        border-radius: 4px;
        font-family: inherit;
        font-size: 11px;
        line-height: 1.35;
        user-select: text;
    `;

    promptTextarea.addEventListener("input", () => {
        state.prompt = promptTextarea.value;
        syncWidgetValue(node, state);
    });

    const handleWireDropOnPrompt = (e) => {
        const dragged = findDraggedStringSource();
        if (dragged) {
            const ok = connectSourceToPromptInput(node, dragged.fromNode, dragged.fromSlot, promptSocketBtn, promptTextarea);
            if (ok) {
                e.preventDefault();
                e.stopPropagation();
            }
        }
    };

    promptSection.addEventListener("mouseup", handleWireDropOnPrompt);
    promptSection.addEventListener("pointerup", handleWireDropOnPrompt);

    promptSocketBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const dragged = findDraggedStringSource();
        if (dragged) {
            connectSourceToPromptInput(node, dragged.fromNode, dragged.fromSlot, promptSocketBtn, promptTextarea);
            return;
        }

        const inp = ensurePromptInput(node);
        if (inp.link !== null && inp.link !== undefined && typeof node.disconnectInput === "function") {
            const slotIdx = node.inputs.indexOf(inp);
            if (slotIdx !== -1) node.disconnectInput(slotIdx);
        } else {
            const selectedNodes = Object.values(app.canvas?.selected_nodes || {});
            const otherStrNode = selectedNodes.find((n) => n && n.id !== node.id && Array.isArray(n.outputs) && n.outputs.some((o) => o && (o.type === "STRING" || o.type === "*")));
            if (otherStrNode) {
                const outIdx = otherStrNode.outputs.findIndex((o) => o && (o.type === "STRING" || o.type === "*"));
                if (outIdx !== -1) {
                    connectSourceToPromptInput(node, otherStrNode, outIdx, promptSocketBtn, promptTextarea);
                }
            }
        }
        syncPromptConnectionUI(node, promptSocketBtn, promptTextarea);
    });

    const promptResizeHandle = createResizeHandle(
        "Drag to resize prompt box height",
        (dy) => {
            state.promptH = clamp(state.promptH + dy, MIN_PROMPT_H, MAX_PROMPT_H);
            promptTextarea.style.height = `${state.promptH}px`;
            refreshDomWidgetHeight(true);
        },
        persistHeights
    );


    const refSection = document.createElement("div");
    refSection.style.cssText = `
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 5px 8px;
        background: #151a22;
        border: 1px solid #2b3446;
        border-radius: 5px;
        flex-shrink: 0;
    `;

    const refHeader = document.createElement("div");
    refHeader.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;color:#9eb0cc;font-size:10px;";
    refHeader.innerHTML = `<span style="font-weight:700;color:#c8d6ec;">REFERENCE IMAGES (0–4, Optional — Drag slots 0–3 to reorder)</span><span style="font-size:9px;color:#7f91ad;">Drop image or click folder</span>`;

    const refGrid = document.createElement("div");
    refGrid.style.cssText = `
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 6px;
    `;

    let draggedRefIndex = null;
    const refSlotViews = [];

    for (let idx = 0; idx < 4; idx++) {
        const card = document.createElement("div");
        card.draggable = true;
        card.dataset.refIdx = String(idx);
        card.style.cssText = `
            position: relative;
            height: ${state.refH}px;
            background: #0d1016;
            border: 1px solid #323c4f;
            border-radius: 4px;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            cursor: grab;
        `;

        const idxBadge = document.createElement("span");
        idxBadge.textContent = `REF ${idx}`;
        idxBadge.style.cssText = `
            position: absolute;
            top: 3px;
            left: 4px;
            padding: 1px 4px;
            border-radius: 2px;
            background: rgba(20, 26, 36, 0.85);
            color: #9bd8ff;
            font-size: 8.5px;
            font-weight: 700;
            z-index: 3;
            pointer-events: none;
        `;

        const thumbImg = document.createElement("img");
        thumbImg.alt = `Ref ${idx}`;
        thumbImg.style.cssText = `
            display: none;
            width: 100%;
            height: 100%;
            object-fit: cover;
            pointer-events: none;
        `;

        const emptyLbl = document.createElement("span");
        emptyLbl.textContent = "Empty (Optional)";
        emptyLbl.style.cssText = `
            font-size: 9px;
            color: #6c7c96;
            pointer-events: none;
        `;

        const actionBar = document.createElement("div");
        actionBar.style.cssText = `
            position: absolute;
            top: 3px;
            right: 3px;
            display: flex;
            gap: 2px;
            z-index: 4;
        `;

        const pickBtn = document.createElement("button");
        pickBtn.type = "button";
        pickBtn.title = `Select reference image ${idx}`;
        pickBtn.textContent = "📁";
        pickBtn.style.cssText = `
            width: 18px;
            height: 16px;
            padding: 0;
            border: 1px solid #3e4b63;
            border-radius: 2px;
            background: rgba(24, 31, 43, 0.9);
            color: #dce6f7;
            font-size: 9px;
            line-height: 1;
            cursor: pointer;
        `;

        const clearBtn = document.createElement("button");
        clearBtn.type = "button";
        clearBtn.title = `Clear reference image ${idx}`;
        clearBtn.textContent = "×";
        clearBtn.style.cssText = `
            width: 16px;
            height: 16px;
            padding: 0;
            border: 1px solid #523842;
            border-radius: 2px;
            background: rgba(45, 20, 28, 0.9);
            color: #fca5a5;
            font-size: 10px;
            font-weight: 700;
            line-height: 1;
            cursor: pointer;
        `;

        const refFileInput = document.createElement("input");
        refFileInput.type = "file";
        refFileInput.accept = "image/*,.png,.jpg,.jpeg,.webp";
        refFileInput.style.display = "none";

        actionBar.append(pickBtn, clearBtn, refFileInput);
        card.append(idxBadge, thumbImg, emptyLbl, actionBar);

        const renderCard = () => {
            const name = state.refImages?.[idx] || "";
            if (name && name !== "none") {
                thumbImg.src = buildInputViewUrl(name);
                thumbImg.style.display = "block";
                emptyLbl.style.display = "none";
                card.title = `Slot ${idx}: ${name} (Drag to reorder 0–3)`;
            } else {
                thumbImg.removeAttribute("src");
                thumbImg.style.display = "none";
                emptyLbl.style.display = "block";
                card.title = `Slot ${idx}: Empty (Drop image, click 📁, or drag another slot here)`;
            }
        };

        const setRefImageFile = async (file) => {
            if (!file) return;
            const localUrl = URL.createObjectURL(file);
            thumbImg.src = localUrl;
            thumbImg.style.display = "block";
            emptyLbl.style.display = "none";
            if (!Array.isArray(state.refImages)) state.refImages = ["", "", "", ""];
            state.refImages[idx] = file.name;
            syncWidgetValue(node, state);
            try {
                const uploaded = await uploadMediaFile(file);
                state.refImages[idx] = uploaded;
                renderCard();
                syncWidgetValue(node, state);
            } catch (err) {
                console.warn(`[${EXTENSION_NAME}] ref upload warning:`, err);
            }
        };

        pickBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            refFileInput.click();
        });

        refFileInput.addEventListener("change", () => {
            const f = refFileInput.files?.[0];
            if (f) setRefImageFile(f);
            refFileInput.value = "";
        });

        clearBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (!Array.isArray(state.refImages)) state.refImages = ["", "", "", ""];
            state.refImages[idx] = "";
            renderCard();
            syncWidgetValue(node, state);
        });

        card.addEventListener("dragstart", (e) => {
            draggedRefIndex = idx;
            card.style.opacity = "0.65";
            if (e.dataTransfer) {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(idx));
            }
        });

        card.addEventListener("dragend", () => {
            draggedRefIndex = null;
            card.style.opacity = "1";
            for (const sv of refSlotViews) {
                sv.card.style.borderColor = "#323c4f";
            }
        });

        card.addEventListener("dragover", (e) => {
            e.preventDefault();
            e.stopPropagation();
            card.style.borderColor = "#5ba4ff";
        });

        card.addEventListener("dragleave", (e) => {
            e.preventDefault();
            e.stopPropagation();
            card.style.borderColor = "#323c4f";
        });

        card.addEventListener("drop", (e) => {
            e.preventDefault();
            e.stopPropagation();
            card.style.borderColor = "#323c4f";

            const droppedFile = e.dataTransfer?.files?.[0];
            if (droppedFile) {
                setRefImageFile(droppedFile);
                return;
            }

            let srcIdx = draggedRefIndex;
            if (srcIdx === null && e.dataTransfer) {
                const raw = parseInt(e.dataTransfer.getData("text/plain"), 10);
                if (!Number.isNaN(raw) && raw >= 0 && raw < 4) srcIdx = raw;
            }
            if (srcIdx !== null && srcIdx !== idx) {
                if (!Array.isArray(state.refImages)) state.refImages = ["", "", "", ""];
                const tmp = state.refImages[idx] || "";
                state.refImages[idx] = state.refImages[srcIdx] || "";
                state.refImages[srcIdx] = tmp;
                for (const sv of refSlotViews) {
            sv.card.style.height = `${state.refH}px`;
            sv.renderCard();
        }
                syncWidgetValue(node, state);
            }
            draggedRefIndex = null;
        });

        refGrid.appendChild(card);
        refSlotViews.push({ card, renderCard });
    }

    refSection.append(refHeader, refGrid);

    const refResizeHandle = createResizeHandle(
        "Drag to resize reference images height",
        (dy) => {
            state.refH = clamp(state.refH + dy, MIN_REF_H, MAX_REF_H);
            for (const sv of refSlotViews) {
                sv.card.style.height = `${state.refH}px`;
            }
            refreshDomWidgetHeight(true);
        },
        persistHeights
    );

    promptSection.append(promptHeader, promptTextarea);
    leftColumn.append(
        topBar,
        tracksRow,
        previewResizeHandle,
        waveSection,
        waveResizeHandle,
        refSection,
        refResizeHandle,
        promptSection,
        promptResizeHandle
    );

    const samplerSide = createSamplerSidePanel(
        node,
        state,
        () => {
            syncWidgetValue(node, state);
        },
        () => {
            refreshDomWidgetHeight();
            syncWidgetValue(node, state);
        }
    );

    root.append(leftColumn, samplerSide.panel);

    function getTotalDomHeight() {
        const leftH = 44 + state.previewH + 24 + state.waveH + 24 + (state.refH + 34) + 24 + (state.promptH + 34) + 24;
        const rightH = state.samplerCollapsed ? 164 : 455;
        return Math.round(Math.max(leftH, rightH));
    }

    let domWidgetRef = null;

    function enforceNodeDimensions() {
        const w = Math.max(MIN_WIDTH, Number(state.size[0]) || DEFAULT_WIDTH);
        const h = Math.max(MIN_HEIGHT, Number(state.size[1]) || DEFAULT_HEIGHT, getTotalDomHeight() + 120);
        state.size = [w, h];
        if (Array.isArray(node.size)) {
            const curW = Number(node.size[0]) || 0;
            const curH = Number(node.size[1]) || 0;
            if (Math.abs(curW - w) > 2 || Math.abs(curH - h) > 2) {
                if (typeof node.setSize === "function") {
                    node.setSize([w, h]);
                } else {
                    node.size[0] = w;
                    node.size[1] = h;
                }
            }
        } else if (typeof node.setSize === "function") {
            node.setSize([w, h]);
        }
    }

    function refreshDomWidgetHeight(skipNodeResize = false) {
        if (domWidgetRef) {
            domWidgetRef.computeSize = function () {
                const w = Math.max(MIN_WIDTH - 24, Number(state.size[0] - 24) || (DEFAULT_WIDTH - 24));
                return [w, getTotalDomHeight()];
            };
        }
        if (!skipNodeResize) {
            enforceNodeDimensions();
        }
        if (app.canvas && typeof app.canvas.setDirty === "function") {
            app.canvas.setDirty(true, true);
        }
    }

    function drawWaveform() {
        const dpr = window.devicePixelRatio || 1;
        const rect = waveCanvas.getBoundingClientRect();
        const w = Math.max(120, Math.floor(rect.width || 560));
        const h = Math.max(24, Math.floor(rect.height || (state.waveH - 26)));
        if (waveCanvas.width !== w * dpr || waveCanvas.height !== h * dpr) {
            waveCanvas.width = w * dpr;
            waveCanvas.height = h * dpr;
        }

        const ctx = waveCanvas.getContext("2d");
        if (!ctx) return;
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, w, h);

        const aW = Math.floor(w * 0.4);
        const bridgeW = Math.floor(w * 0.2);
        const bW = Math.max(20, w - aW - bridgeW);

        ctx.fillStyle = "rgba(91, 164, 255, 0.12)";
        ctx.fillRect(aW, 0, bridgeW, h);
        ctx.strokeStyle = "rgba(91, 164, 255, 0.45)";
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(aW + 0.5, 0.5, Math.max(1, bridgeW - 1), h - 1);
        ctx.setLineDash([]);

        function renderSegmentWave(xStart, segW, peaks, trimRange, activeColor, mutedColor) {
            const bars = Math.max(24, Math.floor(segW / 3));
            const barStep = segW / bars;
            const midY = h / 2;

            for (let i = 0; i < bars; i++) {
                const normPos = i / bars;
                const isActive = normPos >= trimRange[0] && normPos <= trimRange[1];
                let amp = 0.15;
                if (peaks && peaks.length > 0) {
                    const pIdx = Math.min(peaks.length - 1, Math.floor(normPos * peaks.length));
                    amp = Math.max(0.06, peaks[pIdx]);
                } else {
                    amp = 0.18 + 0.45 * Math.abs(Math.sin(i * 0.42 + xStart * 0.05) * Math.cos(i * 0.17));
                }
                const barH = Math.max(2, amp * (h - 6));
                const bx = xStart + i * barStep;
                ctx.fillStyle = isActive ? activeColor : mutedColor;
                ctx.fillRect(bx, midY - barH / 2, Math.max(1.5, barStep - 1), barH);
            }
        }

        renderSegmentWave(0, aW, audioPeaks.a, state.aTrim, "#4cc9f0", "rgba(76, 201, 240, 0.22)");
        renderSegmentWave(aW + bridgeW, bW, audioPeaks.b, state.bTrim, "#f72585", "rgba(247, 37, 133, 0.22)");

        ctx.restore();
    }

    function updateUI() {
        slotA.renderSlotTrim();
        slotB.renderSlotTrim();

        tracksRow.style.height = `${state.previewH}px`;
        waveSection.style.height = `${state.waveH}px`;
        promptTextarea.style.height = `${state.promptH}px`;

        const bridgeWidthPx = clamp(Math.round(80 + (state.bridgeSec / 10.0) * 110), 86, 190);
        bridgeSlot.style.width = `${bridgeWidthPx}px`;
        bridgeDurationDisplay.textContent = `${state.bridgeSec.toFixed(1)}s`;
        bridgeSlider.value = String(state.bridgeSec);

        if (document.activeElement !== promptTextarea && promptTextarea.value !== state.prompt) {
            promptTextarea.value = state.prompt;
        }

        const aActive = clamp(state.aTrim[1] - state.aTrim[0], 0.05, 1.0);
        const bActive = clamp(state.bTrim[1] - state.bTrim[0], 0.05, 1.0);
        const frames = Math.round(state.bridgeSec * 24);
        infoLabel.innerHTML = `
            <span><b>A</b>: ${(aActive * state.videoADuration).toFixed(2)}s</span>
            <span><b>BRIDGE</b>: ${state.bridgeSec.toFixed(1)}s (${frames}f@24fps)</span>
            <span><b>B</b>: ${(bActive * state.videoBDuration).toFixed(2)}s</span>
        `;

        renderModeButtons();
        const isRetakeEdge = (
            state.bridgeMode === "a_retake"
            && Array.isArray(state.aTrim)
            && state.aTrim.length === 2
            && (Number(state.aTrim[0]) <= 0.005 || Number(state.aTrim[1]) >= 0.995)
        );
        if (isRetakeEdge) {
            statusStageText.textContent = "Warning: Retake requires interior trim";
            statusStageText.style.color = "#fbbf24";
            statusStageText.title = "Retake mode requires an interior range (both before and after trim must remain).";
            slotA.el.style.borderColor = "#fbbf24";
        } else {
            statusStageText.title = "";
            if (!isNodeActive && statusStageText.textContent.startsWith("Warning:")) {
                statusStageText.textContent = "Idle";
                statusStageText.style.color = "#9fb0c9";
            }
            slotA.el.style.borderColor = "#30394a";
        }
        samplerSide.syncFromWidgets();
        syncPromptConnectionUI(node, promptSocketBtn, promptTextarea);
        syncWidgetValue(node, state);
        for (const sv of refSlotViews) sv.renderCard();
        drawWaveform();
    }

    bridgeInput.addEventListener("change", () => {
        state.bridgeSec = clamp(parseFloat(bridgeInput.value) || 0.1, 0.1, 30.0);
        updateUI();
    });

    bridgeSlider.addEventListener("input", () => {
        state.bridgeSec = clamp(parseFloat(bridgeSlider.value) || 0.1, 0.1, 30.0);
        updateUI();
    });

    if (typeof node.addDOMWidget === "function") {
        domWidgetRef = node.addDOMWidget("timeline_slot_ui", "TIMELINE_SLOT_UI", root, {
            serialize: false,
            hideOnZoom: false,
        });
        if (domWidgetRef) {
            domWidgetRef.computeSize = function () {
                const w = Math.max(MIN_WIDTH - 24, Number(state.size[0] - 24) || (DEFAULT_WIDTH - 24));
                return [w, getTotalDomHeight()];
            };
        }
    }

    for (const hiddenName of ["timeline_state", "prompt", ...SAMPLER_WIDGET_NAMES]) {
        const w = node.widgets?.find((item) => item.name === hiddenName);
        if (w) {
            w.hidden = true;
            w.computeSize = () => [0, -4];
            if (w.element && w.element.style) {
                w.element.style.display = "none";
            }
            if (w.inputEl && w.inputEl.style) {
                w.inputEl.style.display = "none";
            }
        }
    }

    pruneStrayWidgetsAndInputs(node);
    ensureNodeState(node);
    const initSeedWidget = node.widgets?.find((w) => w.name === "noise_seed");
    if (initSeedWidget && state.seedMode === "randomize" && (!initSeedWidget.value || Number(initSeedWidget.value) === 0)) {
        const randSeed = Math.floor(Math.random() * 1000000000);
        initSeedWidget.value = randSeed;
        if (typeof initSeedWidget.callback === "function") initSeedWidget.callback(randSeed);
    }
    enforceNodeDimensions();

    function applyStoredSize(forceNodeResize = false) {
        const currentState = ensureNodeState(node);
        const w = Math.max(MIN_WIDTH, Number(currentState.size[0]) || DEFAULT_WIDTH);
        const h = Math.max(MIN_HEIGHT, Number(currentState.size[1]) || DEFAULT_HEIGHT);
        currentState.size = [w, h];

        if (forceNodeResize && Array.isArray(node.size)) {
            if (Math.abs(node.size[0] - w) > 1 || Math.abs(node.size[1] - h) > 1) {
                node.setSize([w, h]);
            }
        }
        drawWaveform();
        syncWidgetValue(node, currentState);
    }

    const prevOnResize = node.onResize;
    node.onResize = function (size) {
        if (Array.isArray(size)) {
            pruneStrayWidgetsAndInputs(node);
            const st = ensureNodeState(node);
            st.size = [
                Math.max(MIN_WIDTH, Number(size[0]) || DEFAULT_WIDTH),
                Math.max(MIN_HEIGHT, Number(size[1]) || DEFAULT_HEIGHT),
            ];
            size[0] = st.size[0];
            size[1] = st.size[1];
        }
        if (typeof prevOnResize === "function") {
            prevOnResize.apply(this, arguments);
        }
        drawWaveform();
        syncWidgetValue(node, state);
    };

    const prevOnConnectionsChange = node.onConnectionsChange;
    node.onConnectionsChange = function () {
        if (typeof prevOnConnectionsChange === "function") {
            prevOnConnectionsChange.apply(this, arguments);
        }
        syncPromptConnectionUI(node, promptSocketBtn, promptTextarea);
    };

    if (typeof ResizeObserver !== "undefined") {
        const ro = new ResizeObserver(() => {
            drawWaveform();
        });
        ro.observe(root);
    }

    const stateWidget = node.widgets?.find((w) => w.name === "timeline_state");
    const promptWidget = node.widgets?.find((w) => w.name === "prompt");

    const prevOnConfigure = node.onConfigure;
    node.onConfigure = function () {
        if (typeof prevOnConfigure === "function") {
            prevOnConfigure.apply(this, arguments);
        }
        pruneStrayWidgetsAndInputs(node);
        const st = ensureNodeState(node);
        const propSaved = (node.properties && typeof node.properties.cuih3bSavedState === "object")
            ? node.properties.cuih3bSavedState
            : null;
        const w = stateWidget?.value;
        let parsed = null;
        if (typeof w === "string" && w.trim()) {
            try {
                parsed = JSON.parse(w);
            } catch {
                parsed = null;
            }
        }
        const src = (parsed && typeof parsed === "object") ? parsed : (propSaved || {});
        if (Array.isArray(src.uiSize) && src.uiSize.length === 2) {
            st.size = [
                Math.max(MIN_WIDTH, Number(src.uiSize[0]) || DEFAULT_WIDTH),
                Math.max(MIN_HEIGHT, Number(src.uiSize[1]) || DEFAULT_HEIGHT),
            ];
        } else if (Array.isArray(src.size) && src.size.length === 2) {
            st.size = [
                Math.max(MIN_WIDTH, Number(src.size[0]) || DEFAULT_WIDTH),
                Math.max(MIN_HEIGHT, Number(src.size[1]) || DEFAULT_HEIGHT),
            ];
        }
        if (Array.isArray(src.aTrim) && src.aTrim.length === 2) st.aTrim = [...src.aTrim];
        if (Array.isArray(src.bTrim) && src.bTrim.length === 2) st.bTrim = [...src.bTrim];
        const pBridge = src.bridgeSec !== undefined ? src.bridgeSec : (src.duration !== undefined ? src.duration : src.gapSec);
        if (typeof pBridge === "number" && Number.isFinite(pBridge)) {
            st.bridgeSec = Math.max(0.1, pBridge);
        } else if (propSaved && typeof propSaved.bridgeSec === "number" && Number.isFinite(propSaved.bridgeSec)) {
            st.bridgeSec = Math.max(0.1, propSaved.bridgeSec);
        }
        if (["ab", "head_b", "a_loop", "a_retake"].includes(src.bridgeMode)) {
            st.bridgeMode = src.bridgeMode;
        } else if (propSaved && ["ab", "head_b", "a_loop", "a_retake"].includes(propSaved.bridgeMode)) {
            st.bridgeMode = propSaved.bridgeMode;
        }
        if (typeof src.prompt === "string") st.prompt = src.prompt;
        if (typeof src.videoAName === "string") st.videoAName = src.videoAName;
        if (typeof src.videoBName === "string") st.videoBName = src.videoBName;
        if (typeof src.videoADuration === "number") st.videoADuration = src.videoADuration;
        if (typeof src.videoBDuration === "number") st.videoBDuration = src.videoBDuration;
        if (typeof src.previewH === "number") st.previewH = clamp(src.previewH, MIN_PREVIEW_H, MAX_PREVIEW_H);
        if (typeof src.waveH === "number") st.waveH = clamp(src.waveH, MIN_WAVE_H, MAX_WAVE_H);
        if (typeof src.promptH === "number") st.promptH = clamp(src.promptH, MIN_PROMPT_H, MAX_PROMPT_H);
        if (typeof src.refH === "number") st.refH = clamp(src.refH, MIN_REF_H, MAX_REF_H);
        if (typeof src.samplerCollapsed === "boolean") st.samplerCollapsed = src.samplerCollapsed;
        if (["fixed", "increment", "decrement", "randomize"].includes(src.seedMode)) st.seedMode = src.seedMode;
        if (Array.isArray(src.refImages)) {
            st.refImages = [0, 1, 2, 3].map((idx) => (typeof src.refImages[idx] === "string" ? src.refImages[idx] : ""));
        }

        // Sync active `state` object directly from `st` so `updateUI()` renders restored bridgeSec & bridgeMode
        state.size = [...st.size];
        state.aTrim = [...st.aTrim];
        state.bTrim = [...st.bTrim];
        state.bridgeSec = st.bridgeSec;
        state.bridgeMode = st.bridgeMode;
        state.videoAName = st.videoAName;
        state.videoBName = st.videoBName;
        state.videoADuration = st.videoADuration;
        state.videoBDuration = st.videoBDuration;
        state.samplerCollapsed = st.samplerCollapsed;
        state.seedMode = st.seedMode;

        const savedH = readBackupHeights() || node.properties?.cuih3bSavedHeights;
        if (savedH && typeof savedH === "object") {
            if (typeof savedH.previewH === "number") st.previewH = clamp(savedH.previewH, MIN_PREVIEW_H, MAX_PREVIEW_H);
            if (typeof savedH.waveH === "number") st.waveH = clamp(savedH.waveH, MIN_WAVE_H, MAX_WAVE_H);
            if (typeof savedH.refH === "number") st.refH = clamp(savedH.refH, MIN_REF_H, MAX_REF_H);
            if (typeof savedH.promptH === "number") st.promptH = clamp(savedH.promptH, MIN_PROMPT_H, MAX_PROMPT_H);
        }
        state.previewH = st.previewH;
        state.waveH = st.waveH;
        state.refH = st.refH;
        state.promptH = st.promptH;
        applySectionHeightsToDom(st);

        try {
            const rawPR = window.localStorage?.getItem("cuih3b_prompt_ref_v1");
            if (rawPR) {
                const parsedPR = JSON.parse(rawPR);
                if (typeof parsedPR.prompt === "string" && (!st.prompt || st.prompt.length === 0)) {
                    st.prompt = parsedPR.prompt;
                }
                if (Array.isArray(parsedPR.refImages)) {
                    for (let rIdx = 0; rIdx < 4; rIdx++) {
                        if (!st.refImages?.[rIdx] && typeof parsedPR.refImages[rIdx] === "string" && parsedPR.refImages[rIdx]) {
                            if (!Array.isArray(st.refImages)) st.refImages = ["", "", "", ""];
                            st.refImages[rIdx] = parsedPR.refImages[rIdx];
                        }
                    }
                }
            }
        } catch {
            // ignore
        }

        if (promptWidget && typeof promptWidget.value === "string" && promptWidget.value.length > 0 && !st.prompt) {
            st.prompt = promptWidget.value;
        }
        state.prompt = st.prompt;
        state.refImages = Array.isArray(st.refImages)
            ? [0, 1, 2, 3].map((idx) => (typeof st.refImages[idx] === "string" ? st.refImages[idx] : ""))
            : ["", "", "", ""];
        promptTextarea.value = state.prompt;

        node.properties.cuih3bSavedState = { ...st, refImages: [...state.refImages] };
        players.a?.restoreFromSavedState(st.videoAName, st.videoADuration, st.aTrim);
        players.b?.restoreFromSavedState(st.videoBName, st.videoBDuration, st.bTrim);

        applyStoredSize(true);
        updateUI();
    };

    requestAnimationFrame(() => {
        players.a?.restoreFromSavedState(state.videoAName, state.videoADuration, state.aTrim);
        players.b?.restoreFromSavedState(state.videoBName, state.videoBDuration, state.bTrim);
        const savedH = readBackupHeights() || node.properties?.cuih3bSavedHeights;
        if (savedH && typeof savedH === "object") {
            if (typeof savedH.previewH === "number") state.previewH = clamp(savedH.previewH, MIN_PREVIEW_H, MAX_PREVIEW_H);
            if (typeof savedH.waveH === "number") state.waveH = clamp(savedH.waveH, MIN_WAVE_H, MAX_WAVE_H);
            if (typeof savedH.refH === "number") state.refH = clamp(savedH.refH, MIN_REF_H, MAX_REF_H);
            if (typeof savedH.promptH === "number") state.promptH = clamp(savedH.promptH, MIN_PROMPT_H, MAX_PROMPT_H);
        }
        applySectionHeightsToDom(state);
        applyStoredSize(true);
        updateUI();
    });

    let isNodeActive = false;
    const applyProgressState = (stageText, ratioVal) => {
        const clampedRatio = clamp(Number(ratioVal) || 0, 0, 1);
        const pct = Math.round(clampedRatio * 100);
        statusStageText.textContent = stageText || "Processing...";
        statusStageText.style.color = pct >= 100 ? "#6ee7b7" : "#9bd8ff";
        progressFill.style.width = `${pct}%`;
        progressPctLabel.textContent = `${pct}%`;
        if (pct >= 100) {
            isNodeActive = false;
        }
    };

    if (api && typeof api.addEventListener === "function") {


        api.addEventListener("cuih3b_progress", (ev) => {
            const detail = ev?.detail || {};
            if (detail.node_id !== undefined && String(detail.node_id) !== String(node.id)) {
                return;
            }
            const stg = String(detail.stage || "Processing...");
            applyProgressState(stg, detail.progress ?? 0);
            if (stg.startsWith("Warning:")) {
                statusStageText.style.color = "#fbbf24";
            }
        });

        api.addEventListener("executing", (ev) => {
            const detail = ev?.detail;
            const activeNodeId = typeof detail === "object" && detail !== null ? detail.node : detail;
            if (activeNodeId === null || activeNodeId === undefined) {
                if (isNodeActive) {
                    applyProgressState("Completed", 1.0);
                }
                return;
            }
            if (String(activeNodeId) === String(node.id)) {
                isNodeActive = true;
                const hasA = Boolean(state.videoAName && state.videoAName !== "none");
                const hasB = Boolean(state.videoBName && state.videoBName !== "none");
                if (state.bridgeMode === "ab" && (!hasA || !hasB)) {
                    statusStageText.textContent = "Warning: Video A & B required";
                    statusStageText.style.color = "#fbbf24";
                    isNodeActive = false;
                    return;
                }
                if (state.bridgeMode === "head_b" && !hasB) {
                    statusStageText.textContent = "Warning: Video B required";
                    statusStageText.style.color = "#fbbf24";
                    isNodeActive = false;
                    return;
                }
                if ((state.bridgeMode === "a_loop" || state.bridgeMode === "a_retake") && !hasA) {
                    statusStageText.textContent = "Warning: Video A required";
                    statusStageText.style.color = "#fbbf24";
                    isNodeActive = false;
                    return;
                }
                applyProgressState("Starting bridge pipeline...", 0.05);
            } else if (isNodeActive) {
                applyProgressState("Completed", 1.0);
            }
        });

        api.addEventListener("progress", (ev) => {
            const detail = ev?.detail || {};
            if (detail.node !== undefined && String(detail.node) !== String(node.id)) {
                return;
            }
            const maxSteps = Math.max(1, Number(detail.max) || 1);
            const curVal = Math.max(0, Number(detail.value) || 0);
            const ratio = clamp(curVal / maxSteps, 0, 1);
            applyProgressState(`Sampling (${curVal}/${maxSteps})...`, 0.40 + ratio * 0.25);
        });

        api.addEventListener("executed", (ev) => {
            const detail = ev?.detail || {};
            if (detail.node === undefined || detail.node === null || String(detail.node) === String(node.id) || isNodeActive) {
                applyProgressState("Completed", 1.0);
            }
        });

        api.addEventListener("execution_success", (ev) => {
            const detail = ev?.detail || {};
            if (detail.node_id === undefined || String(detail.node_id) === String(node.id) || isNodeActive) {
                applyProgressState("Completed", 1.0);
            }
        });

        api.addEventListener("execution_error", (ev) => {
            const detail = ev?.detail || {};
            if (detail.node_id !== undefined && String(detail.node_id) !== String(node.id)) {
                return;
            }
            const errMsg = String(detail.exception_message || detail.message || "");
            if (errMsg.includes("Warning:") || state.bridgeMode === "a_retake") {
                statusStageText.textContent = errMsg.includes("Warning:")
                    ? errMsg.slice(errMsg.indexOf("Warning:"))
                    : "Warning: Retake requires interior trim";
                statusStageText.style.color = "#fbbf24";
            } else {
                statusStageText.textContent = "Error";
                statusStageText.style.color = "#f87171";
            }
        });
    }

    return { root, updateUI, players };
}

function isTargetBridgeNode(nodeOrData) {
    if (!nodeOrData) return false;
    const candidates = [
        nodeOrData.name,
        nodeOrData.comfyClass,
        nodeOrData.type,
        nodeOrData.display_name,
        nodeOrData.constructor?.comfyClass,
        nodeOrData.constructor?.type,
    ].filter(Boolean);
    return candidates.some((v) =>
        v === "ComfyUIH3Bridge" ||
        v === "ComfyUIH3BridgeAllInOne" ||
        v === "ComfyUI-H3-Bridge"
    );
}

app.registerExtension({
    name: EXTENSION_NAME,

    beforeRegisterNodeDef(nodeType, nodeData) {
        if (!isTargetBridgeNode(nodeData)) return;

        const origOnNodeCreated = nodeType.prototype.onNodeCreated;
        nodeType.prototype.onNodeCreated = function () {
            const res = origOnNodeCreated ? origOnNodeCreated.apply(this, arguments) : undefined;
            if (!this.__cuih3bAllInOneCtrl) {
                this.__cuih3bAllInOneCtrl = createTimelineController(this);
            }
            return res;
        };
    },

    nodeCreated(node) {
        if (isTargetBridgeNode(node)) {
            if (!node.__cuih3bAllInOneCtrl) {
                node.__cuih3bAllInOneCtrl = createTimelineController(node);
            }
        }
    },
});
