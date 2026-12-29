const $ = selector => document.querySelector(selector);
const preview = $("#preview"), video = $("#video"), status = $("#status");
window.addEventListener("error", event => { status.textContent = `Editor error: ${event.message || "unknown error"}`; });
window.addEventListener("unhandledrejection", event => { status.textContent = `Editor error: ${event.reason?.message || event.reason || "unknown error"}`; });
let media, source, sourceWidth = 0, sourceHeight = 0, rotation = 0, originalPreview = false, lastAutoHistoryKey = "";
let kvPreviewing = false, kvProgress = 0, kvRequest = 0, repairStrokes = [], activeStroke = null, painting = false;
let kvPalette = ["#b9c7e9", "#8bb4c8", "#d9b27f", "#9f8fcc"], kvParticles = [], kvSpatialOrbs = [], analyzedMicroMode = "ambient", analyzedScene = "atmosphere";
const duplicateMist = document.querySelectorAll("#kv-mist"), duplicateLight = document.querySelectorAll("#kv-light");
if (duplicateMist.length > 1) duplicateMist[0].id = "kv-mist-enabled";
if (duplicateLight.length > 1) duplicateLight[0].id = "kv-light-enabled";
document.querySelector(".kv-switches").insertAdjacentHTML("beforeend", '<label class="check"><input id="kv-spatial-enabled" type="checkbox"><span data-i18n="spatial">Spatial depth</span></label>');
document.querySelector(".kv-switches").insertAdjacentHTML("beforeend", '<label class="check"><input id="live-enabled" type="checkbox" checked><span data-i18n="liveDesktop">Animate desktop after apply</span></label>');
document.querySelector(".kv-switches").insertAdjacentHTML("beforeend", '<label class="check"><input id="micro-enabled" type="checkbox" checked><span data-i18n="microMotion">Content micro-motion</span></label>');
document.querySelector(".kv-switches").insertAdjacentHTML("beforeend", '<label class="check"><input id="scene-enabled" type="checkbox" checked><span data-i18n="sceneEffects">Scene effects</span></label>');
$("#kv-duration").closest("label").insertAdjacentHTML("beforebegin", '<label><span data-i18n="spatialStrength">Spatial depth strength</span><output id="kv-spatial-value">45%</output><input id="kv-spatial" type="range" min="0" max="100" value="45"></label>');
$("#kv-duration").closest("label").insertAdjacentHTML("beforebegin", '<label><span data-i18n="cameraStrength">Camera float strength</span><output id="kv-camera-strength-value">65%</output><input id="kv-camera-strength" type="range" min="0" max="100" value="65"></label>');
$("#kv-duration").closest("label").insertAdjacentHTML("beforebegin", '<label><span data-i18n="microMode">Micro-motion mode</span><select id="micro-mode"><option value="auto" data-i18n="microAuto">Auto analysis</option><option value="breeze" data-i18n="microBreeze">Grass breeze</option><option value="hair" data-i18n="microHair">Hair flow</option><option value="fabric" data-i18n="microFabric">Fabric ripple</option><option value="ambient" data-i18n="microAmbient">Ambient drift</option></select></label><label><span data-i18n="microStrength">Micro-motion strength</span><output id="micro-strength-value">32%</output><input id="micro-strength" type="range" min="0" max="100" value="32"></label>');
$("#kv-duration").closest("label").insertAdjacentHTML("beforebegin", '<label><span data-i18n="sceneMode">Scene profile</span><select id="scene-mode"><option value="auto" data-i18n="sceneAuto">Auto scene analysis</option><option value="nature" data-i18n="sceneNature">Nature breeze</option><option value="portrait" data-i18n="scenePortrait">Portrait aura</option><option value="water" data-i18n="sceneWater">Water and sky</option><option value="embers" data-i18n="sceneEmbers">Warm embers</option><option value="neon" data-i18n="sceneNeon">Neon energy</option><option value="snow" data-i18n="sceneSnow">Snow and frost</option><option value="atmosphere" data-i18n="sceneAtmosphere">Atmosphere drift</option></select></label><label><span data-i18n="performance">Performance</span><select id="performance-profile"><option value="eco" data-i18n="eco">Eco</option><option value="balanced" selected data-i18n="balanced">Balanced</option><option value="smooth" data-i18n="smooth">Smooth</option></select></label>');
$("#kv-density").max = 90; $("#kv-density").value = 70; $("#kv-density-value").textContent = "70";
$("#kv-strength").value = 50; $("#kv-strength-value").textContent = "50%";
$("#preset").value = "original";
$("#lens-warp").closest("label").insertAdjacentHTML("afterend", '<label class="check"><input id="subject-focus" type="checkbox"><span>\u4e3b\u4f53\u51f8\u663e\u4e0e\u80cc\u666f\u865a\u5316</span></label><button id="detect-subject" type="button">\u81ea\u52a8\u8bc6\u522b\u4e3b\u4f53</button><label><span>\u80cc\u666f\u865a\u5316\u5f3a\u5ea6</span><output id="background-blur-value">12px</output><input id="background-blur" type="range" min="0" max="40" value="12"></label><label><span>\u4e3b\u4f53\u5c3a\u5bf8</span><output id="subject-size-value">42%</output><input id="subject-size" type="range" min="20" max="75" value="42"></label><label><span>\u4e3b\u4f53\u6a2a\u5411\u4f4d\u7f6e</span><output id="subject-x-value">50%</output><input id="subject-x" type="range" min="0" max="100" value="50"></label><label><span>\u4e3b\u4f53\u7eb5\u5411\u4f4d\u7f6e</span><output id="subject-y-value">50%</output><input id="subject-y" type="range" min="0" max="100" value="50"></label><label><span>RGB \u5206\u79bb</span><output id="rgb-split-value">0px</output><input id="rgb-split" type="range" min="0" max="18" value="0"></label>');
$("#lens-warp").closest("label").insertAdjacentHTML("afterend", '<label><span>\u4e2d\u5fc3\u6df1\u5ea6</span><output id="center-depth-value">0</output><input id="center-depth" type="range" min="-30" max="30" value="0"></label><label><span>\u8fb9\u7f18\u6df1\u5ea6</span><output id="edge-depth-value">0</output><input id="edge-depth" type="range" min="-30" max="30" value="0"></label><label><span>\u6d88\u5931\u70b9</span><output id="vanishing-point-value">0</output><input id="vanishing-point" type="range" min="-50" max="50" value="0"></label><label><span>\u900f\u89c6\u7126\u70b9\u6a2a\u5411</span><output id="focus-x-value">50%</output><input id="focus-x" type="range" min="0" max="100" value="50"></label><label><span>\u900f\u89c6\u7126\u70b9\u7eb5\u5411</span><output id="focus-y-value">50%</output><input id="focus-y" type="range" min="0" max="100" value="50"></label><label><span>\u7126\u70b9\u7f29\u653e</span><output id="focus-scale-value">0</output><input id="focus-scale" type="range" min="-35" max="35" value="0"></label>');
$("#clear-repair").insertAdjacentHTML("afterend", '<button id="magic-clean" type="button">\u667a\u80fd\u6e05\u7406</button>');
$("#original-preview").insertAdjacentHTML("beforebegin", '<label class="check"><input id="compare-toggle" type="checkbox"><span>\u8c03\u6574\u524d / \u540e</span></label>');
const compareControl = $("#compare-toggle").closest("label"), previewTools = document.createElement("div"); compareControl.id = "preview-compare"; previewTools.id = "preview-tools"; previewTools.append(compareControl); previewTools.insertAdjacentHTML("beforeend", '<button id="reset-preview" type="button" title="\u91cd\u7f6e\u8c03\u6574">\u91cd\u7f6e</button>'); document.querySelector(".canvas-wrap").append(previewTools); $("#original-preview").closest(".row").remove();
document.querySelector(".canvas-wrap").insertAdjacentHTML("afterend", '<div id="history-rail" aria-label="Recent wallpapers"></div>');
const lookSection = [...document.querySelectorAll("aside section")].find(section => section.querySelector("#preset"));
lookSection.insertAdjacentHTML("beforeend", '<div class="row preset-row"><select id="saved-preset"><option value="">\u5df2\u4fdd\u5b58\u65b9\u6848</option></select><button id="save-preset" type="button">\u4fdd\u5b58\u65b9\u6848</button></div>');
lookSection.insertAdjacentHTML("beforeend", '<details class="advanced-panel" open><summary>\u4e13\u4e1a\u8c03\u8272</summary><label><span>\u8272\u76f8</span><output id="hue-value">0deg</output><input id="hue" type="range" min="-180" max="180" value="0"></label><label><span>\u4eae\u5ea6</span><output id="brightness-value">100%</output><input id="brightness" type="range" min="50" max="150" value="100"></label><label><span>\u8272\u8c03</span><output id="tint-value">0</output><input id="tint" type="range" min="-30" max="30" value="0"></label><label><span>\u66f2\u7ebf\uff08S \u5f62\uff09</span><output id="tone-curve-value">0</output><input id="tone-curve" type="range" min="-50" max="50" value="0"></label></details><details class="advanced-panel"><summary>\u5149\u6548\u4e0e\u8d28\u611f</summary><label><span>\u8f89\u5149</span><output id="glow-value">0%</output><input id="glow" type="range" min="0" max="100" value="0"></label><label><span>\u67d4\u7126</span><output id="soft-focus-value">0px</output><input id="soft-focus" type="range" min="0" max="16" value="0"></label><label><span>\u6697\u89d2</span><output id="vignette-value">0%</output><input id="vignette" type="range" min="0" max="100" value="0"></label><label><span>\u76f8\u673a\u9897\u7c92</span><output id="grain-value">0%</output><input id="grain" type="range" min="0" max="100" value="0"></label></details><details class="advanced-panel"><summary>\u88c1\u5207\u4e0e\u7126\u70b9</summary><label><span>\u88c1\u5207\u6bd4\u4f8b</span><select id="crop-ratio"><option value="free">\u539f\u59cb\u6bd4\u4f8b</option><option value="1">1:1</option><option value="1.3333">4:3</option><option value="1.7778">16:9</option><option value="2.3333">21:9</option></select></label><label><span>\u88c1\u5207\u6c34\u5e73</span><output id="crop-x-value">50%</output><input id="crop-x" type="range" min="0" max="100" value="50"></label><label><span>\u88c1\u5207\u5782\u76f4</span><output id="crop-y-value">50%</output><input id="crop-y" type="range" min="0" max="100" value="50"></label><label class="check"><input id="click-focus" type="checkbox" checked><span>\u70b9\u51fb\u753b\u9762\u9009\u53d6\u7126\u70b9</span></label></details>');
organizeStudioPanels();

function organizeStudioPanels() {
  const aside = document.querySelector("aside"), layout = $("#layout").closest("section"), composition = $("#fit").closest("section"), repair = $("#repair-enabled").closest("section"), motion = $("#motion-controls"), video = $("#video-controls"), apply = $("#apply").closest("section");
  const rename = (section, title) => { const heading = section.querySelector("h2"); heading.textContent = title; heading.removeAttribute("data-i18n"); };
  rename(layout, "1. 屏幕与布局"); rename(composition, "2. 构图与裁切"); rename(lookSection, "4. 画面风格"); rename(repair, "5. 画面清理"); rename(motion, "6. 动态与性能"); rename(video, "视频片段"); rename(apply, "应用壁纸");
  const lens = document.createElement("section"); lens.className = "collapsed lens-panel"; lens.innerHTML = "<h2>3. 镜头与景深</h2>"; composition.insertAdjacentElement("afterend", lens);
  ["perspective-x", "perspective-y", "lens-warp", "center-depth", "edge-depth", "vanishing-point", "focus-x", "focus-y", "focus-scale", "subject-focus", "background-blur", "subject-size", "subject-x", "subject-y", "click-focus"].forEach(id => { const control = $("#" + id); if (control) lens.append(control.closest("label")); });
  const detect = $("#detect-subject"); if (detect) lens.append(detect);
  const cropPanel = [...lookSection.querySelectorAll(".advanced-panel")].find(panel => panel.querySelector("#crop-ratio")); if (cropPanel) composition.append(cropPanel);
  const rgb = $("#rgb-split"); const colorPanel = [...lookSection.querySelectorAll(".advanced-panel")].find(panel => panel.querySelector("#tone-curve")); if (rgb && colorPanel) colorPanel.append(rgb.closest("label"));
  [repair, motion].forEach(section => section.classList.add("collapsed")); composition.classList.add("collapsed"); apply.classList.add("sticky-apply");
  aside.insertBefore(lens, lookSection); aside.append(apply);
}

const controls = ["layout", "screen-target", "w1", "h1", "w2", "h2", "fit", "flip-x", "flip-y", "zoom", "perspective-x", "perspective-y", "lens-warp", "subject-focus", "background-blur", "subject-size", "subject-x", "subject-y", "rgb-split", "center-depth", "edge-depth", "vanishing-point", "focus-x", "focus-y", "focus-scale", "x", "y", "preset", "intensity", "exposure", "contrast", "saturation", "warmth", "hue", "brightness", "tint", "tone-curve", "glow", "soft-focus", "vignette", "grain", "crop-ratio", "crop-x", "crop-y", "click-focus", "repair-enabled", "repair-size", "kv-enabled", "kv-strength", "kv-camera", "kv-particles", "kv-mist-enabled", "kv-light-enabled", "kv-spatial-enabled", "live-enabled", "micro-enabled", "scene-enabled", "micro-mode", "scene-mode", "performance-profile", "micro-strength", "kv-camera-strength", "kv-density", "kv-mist", "kv-light", "kv-spatial", "kv-duration"];
let undoStack = [], pendingUndoState = null;
function snapshotState() { return JSON.parse(JSON.stringify(readState())); }
function beginUndo() { if (!pendingUndoState) pendingUndoState = snapshotState(); }
function commitUndo() { if (!pendingUndoState) return; undoStack.push(pendingUndoState); if (undoStack.length > 40) undoStack.shift(); pendingUndoState = null; }
function restoreState(state) { Object.entries(state || {}).forEach(([key, value]) => { const control = $("#" + key); if (control) control.type === "checkbox" ? control.checked = value === true || value === "true" : control.value = value; }); rotation = state.rotation || 0; repairStrokes = state.repairStrokes || []; $("#rotation-value").textContent = `${rotation} deg`; Object.entries(labels).forEach(([id, suffix]) => { if ($("#" + id)) $("#" + id + "-value").textContent = `${$("#" + id).value}${suffix}`; }); updateFeaturePanels(); renderPreview(); }
function undoLastChange() { const state = undoStack.pop(); if (!state) return; pendingUndoState = null; restoreState(state); status.textContent = "\u5df2\u64a4\u9500\u4e0a\u4e00\u6b65\u8c03\u6574\u3002"; }
controls.forEach(id => { const control = $("#" + id); control.addEventListener("pointerdown", beginUndo); control.addEventListener("keydown", beginUndo); control.addEventListener("input", renderPreview); control.addEventListener("change", commitUndo); });
document.querySelectorAll('input[type="range"]').forEach(control => { control.dataset.resetValue = control.value; control.addEventListener("contextmenu", event => { event.preventDefault(); beginUndo(); control.value = control.dataset.resetValue; control.dispatchEvent(new Event("input", { bubbles: true })); control.dispatchEvent(new Event("change", { bubbles: true })); status.textContent = "\u6ed1\u5757\u5df2\u6062\u590d\u9ed8\u8ba4\u503c\u3002"; }); });
document.addEventListener("keydown", event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && !event.shiftKey) { event.preventDefault(); undoLastChange(); } });
$("#layout").addEventListener("change", updateLayout);
$("#open-library").addEventListener("click", () => location.href = "history.html");
$("#language").addEventListener("change", event => setLanguage(event.target.value));
$("#local-file").addEventListener("change", event => event.target.files[0] && loadLocalFile(event.target.files[0]));
$("#apply").addEventListener("click", applyWallpaper);
$("#frame").addEventListener("click", applyWallpaper);
$("#clip").addEventListener("click", exportClip);
$("#preview-kv").addEventListener("click", previewKv);
$("#export-kv").addEventListener("click", exportKv);
$("#repair-enabled").addEventListener("change", updateFeaturePanels);
$("#kv-enabled").addEventListener("change", updateFeaturePanels);
$("#clear-repair").addEventListener("click", () => { repairStrokes = []; renderPreview(); });
$("#magic-clean").addEventListener("click", magicCleanup);
$("#compare-toggle").addEventListener("change", event => { originalPreview = event.target.checked; renderPreview(); });
$("#reset-preview").addEventListener("click", () => { beginUndo(); resetEdits(); commitUndo(); });
$("#save-preset").addEventListener("click", savePreset);
$("#saved-preset").addEventListener("change", loadSavedPreset);
$("#detect-subject").addEventListener("click", detectSubject);
$("#rotate-left").addEventListener("click", () => { beginUndo(); setRotation(rotation - 90); commitUndo(); });
$("#rotate-right").addEventListener("click", () => { beginUndo(); setRotation(rotation + 90); commitUndo(); });

const labels = { zoom: "%", "perspective-x": "", "perspective-y": "", "lens-warp": "", "center-depth": "", "edge-depth": "", "vanishing-point": "", "focus-x": "%", "focus-y": "%", "focus-scale": "", "background-blur": "px", "subject-size": "%", "subject-x": "%", "subject-y": "%", "rgb-split": "px", intensity: "%", exposure: "%", contrast: "%", saturation: "%", warmth: " deg", hue: "deg", brightness: "%", tint: "", "tone-curve": "", glow: "%", "soft-focus": "px", vignette: "%", grain: "%", "crop-x": "%", "crop-y": "%", "repair-size": "%", "kv-strength": "%", "kv-camera-strength": "%", "micro-strength": "%", "kv-density": "", "kv-mist": "%", "kv-light": "%", "kv-spatial": "%", "kv-duration": "s" };
Object.entries(labels).forEach(([id, suffix]) => $("#" + id).addEventListener("input", () => { const value = $("#" + id).value; $("#" + id + "-value").textContent = `${value}${suffix}`; }));
const translations = {
  en: { subtitle: "Web media to wallpaper", import: "Import file", library: "Library", layoutTitle: "1. Layout", layout: "Wallpaper layout", single: "Single display", span: "Span both displays", separate: "Separate display composition", target: "Edit target", full: "Full canvas", left: "Left display", right: "Right display", display1: "Display 1 width", display2: "Display 2 width", height: "Height", compositionTitle: "2. Composition", fit: "Fit mode", smart: "Smart extend", cover: "Cover and crop", pad: "Keep all content", rotateLeft: "Rotate -90", rotateRight: "Rotate +90", zoom: "Zoom", horizontal: "Horizontal position", vertical: "Vertical position", subjectLeft: "Subject left", center: "Center", subjectRight: "Subject right", flipX: "Mirror horizontal", flipY: "Mirror vertical", lookTitle: "3. Look", preset: "Color preset", original: "Original", cinematic: "Cinematic", cyber: "Cyber neon", anime: "Anime clear", landscape: "Landscape clear", oled: "OLED deep", soft: "Eye comfort", presetStrength: "Preset strength", fine: "Fine adjustment", exposure: "Exposure", contrast: "Contrast", saturation: "Saturation", warmth: "Warmth", holdOriginal: "Hold for original", reset: "Reset", repairTitle: "4. Local cleanup", repairNote: "For your own or licensed media only. Brush over a small defect or annotation to locally soften it.", repairEnabled: "Enable brush repair", brushSize: "Brush size", clearBrush: "Clear brush strokes", motionTitle: "5. Animated KV", motionNote: "A natural poster loop with camera drift, image-color particles, and moving mist.", motionEnabled: "Enable KV motion", motionStrength: "Motion strength", duration: "Loop duration", previewMotion: "Preview loop", exportMotion: "Export KV WebM", videoTitle: "Video clip", start: "Start", end: "End", applyFrame: "Apply current frame", exportClip: "Export clip WebM", applyTitle: "6. Apply", apply: "Apply as wallpaper", brushHint: "Enable brush repair, then drag on the image." },
  zh: { subtitle: "\u7F51\u9875\u7D20\u6750\u5230\u58C1\u7EB8", import: "\u5BFC\u5165\u6587\u4EF6", library: "\u5386\u53F2\u5E93", layoutTitle: "1. \u5E03\u5C40", layout: "\u58C1\u7EB8\u5E03\u5C40", single: "\u5355\u5C4F", span: "\u53CC\u5C4F\u5168\u666F", separate: "\u53CC\u5C4F\u72EC\u7ACB\u6784\u56FE", target: "\u7F16\u8F91\u76EE\u6807", full: "\u5B8C\u6574\u753B\u5E03", left: "\u5DE6\u4FA7\u5C4F\u5E55", right: "\u53F3\u4FA7\u5C4F\u5E55", display1: "\u5C4F\u5E55 1 \u5BBD", display2: "\u5C4F\u5E55 2 \u5BBD", height: "\u9AD8\u5EA6", compositionTitle: "2. \u6784\u56FE", fit: "\u9002\u914D\u65B9\u5F0F", smart: "\u667A\u80FD\u8865\u8FB9", cover: "\u94FA\u6EE1\u88C1\u5207", pad: "\u4FDD\u7559\u5B8C\u6574\u753B\u9762", rotateLeft: "\u65CB\u8F6C -90", rotateRight: "\u65CB\u8F6C +90", zoom: "\u7F29\u653E", horizontal: "\u6A2A\u5411\u4F4D\u7F6E", vertical: "\u7EB5\u5411\u4F4D\u7F6E", subjectLeft: "\u4E3B\u4F53\u9760\u5DE6", center: "\u5C45\u4E2D", subjectRight: "\u4E3B\u4F53\u9760\u53F3", flipX: "\u6C34\u5E73\u7FFB\u8F6C", flipY: "\u5782\u76F4\u7FFB\u8F6C", lookTitle: "3. \u8C03\u8272", preset: "\u8272\u5F69\u9884\u8BBE", original: "\u539F\u59CB\u753B\u9762", cinematic: "\u7535\u5F71\u611F", cyber: "\u8D5B\u535A\u9713\u8679", anime: "\u4E8C\u6B21\u5143\u901A\u900F", landscape: "\u6E05\u900F\u98CE\u666F", oled: "OLED \u6DF1\u9083", soft: "\u62A4\u773C\u4F4E\u523A\u6FC0", presetStrength: "\u9884\u8BBE\u5F3A\u5EA6", fine: "\u7CBE\u7EC6\u8C03\u6574", exposure: "\u66DD\u5149", contrast: "\u5BF9\u6BD4\u5EA6", saturation: "\u9971\u548C\u5EA6", warmth: "\u8272\u6E29", holdOriginal: "\u6309\u4F4F\u770B\u539F\u56FE", reset: "\u91CD\u7F6E", repairTitle: "4. \u5C40\u90E8\u4FEE\u8865", repairNote: "\u4EC5\u7528\u4E8E\u81EA\u6709\u6216\u83B7\u6388\u6743\u7D20\u6750\u3002\u5728\u5C0F\u8303\u56F4\u7455\u75B5\u6216\u6CE8\u91CA\u4E0A\u6D82\u62B9\u4EE5\u8FDB\u884C\u672C\u5730\u67D4\u5316\u4FEE\u8865\u3002", repairEnabled: "\u542F\u7528\u4FEE\u8865\u753B\u7B14", brushSize: "\u7B14\u5237\u5927\u5C0F", clearBrush: "\u6E05\u9664\u7B14\u5237\u8F68\u8FF9", motionTitle: "5. \u52A8\u6001 KV", motionNote: "\u81EA\u7136\u6D77\u62A5\u5FAA\u73AF\uFF1A\u955C\u5934\u6F02\u79FB\u3001\u53D6\u81EA\u753B\u9762\u989C\u8272\u7684\u7C92\u5B50\u548C\u4E91\u96FE\u6D41\u52A8\u3002", motionEnabled: "\u542F\u7528 KV \u52A8\u6548", motionStrength: "\u52A8\u6548\u5F3A\u5EA6", duration: "\u5FAA\u73AF\u65F6\u957F", previewMotion: "\u9884\u89C8\u5FAA\u73AF", exportMotion: "\u5BFC\u51FA KV WebM", videoTitle: "\u89C6\u9891\u7247\u6BB5", start: "\u5F00\u59CB", end: "\u7ED3\u675F", applyFrame: "\u8BBE\u4E3A\u5F53\u524D\u5E27\u58C1\u7EB8", exportClip: "\u5BFC\u51FA\u7247\u6BB5 WebM", applyTitle: "6. \u5E94\u7528", apply: "\u76F4\u63A5\u5E94\u7528\u4E3A\u58C1\u7EB8", brushHint: "\u542F\u7528\u4FEE\u8865\u753B\u7B14\u540E\uFF0C\u5728\u753B\u9762\u4E0A\u62D6\u52A8\u6D82\u62B9\u3002" }
};
function setLanguage(language) { document.documentElement.lang = language === "zh" ? "zh-CN" : "en"; document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = translations[language][el.dataset.i18n] || el.textContent; }); chrome.storage.sync.set({ wallflow_language: language }); }
chrome.storage.sync.get({ wallflow_language: "zh" }).then(({ wallflow_language }) => { $("#language").value = wallflow_language; setLanguage(wallflow_language); });
Object.assign(translations.en, { themeAurora: "Aurora", themeGraphite: "Graphite", themeEmber: "Ember", camera: "Camera drift", particles: "Color particles", mist: "Moving mist", light: "Light sweep", spatial: "Spatial depth", perspectiveX: "Horizontal perspective", perspectiveY: "Vertical perspective", lensWarp: "Lens curve", liveDesktop: "Animate desktop after apply", cameraStrength: "Camera float strength", microMotion: "Content micro-motion", sceneEffects: "Scene effects", microMode: "Micro-motion mode", sceneMode: "Scene profile", performance: "Performance", eco: "Eco", balanced: "Balanced", smooth: "Smooth", microStrength: "Micro-motion strength", microAuto: "Auto analysis", microBreeze: "Grass breeze", microHair: "Hair flow", microFabric: "Fabric ripple", microAmbient: "Ambient drift", sceneAuto: "Auto scene analysis", sceneNature: "Nature breeze", scenePortrait: "Portrait aura", sceneWater: "Water and sky", sceneEmbers: "Warm embers", sceneNeon: "Neon energy", sceneSnow: "Snow and frost", sceneAtmosphere: "Atmosphere drift", particleDensity: "Particle density", mistAmount: "Mist amount", lightAmount: "Light sweep strength", spatialStrength: "Spatial depth strength" });
Object.assign(translations.zh, { themeAurora: "\u6781\u5149", themeGraphite: "\u77f3\u58a8", themeEmber: "\u7425\u73c0", camera: "\u955c\u5934\u6f02\u79fb", particles: "\u753b\u9762\u53d6\u8272\u7c92\u5b50", mist: "\u6d41\u52a8\u4e91\u96fe", light: "\u626b\u5149", spatial: "\u7a7a\u95f4\u6df1\u5ea6", perspectiveX: "\u6c34\u5e73\u900f\u89c6", perspectiveY: "\u5782\u76f4\u900f\u89c6", lensWarp: "\u955c\u5934\u5f2f\u66f2", liveDesktop: "\u5e94\u7528\u540e\u4fdd\u6301\u684c\u9762\u52a8\u6548", cameraStrength: "\u955c\u5934\u98d8\u9038\u5f3a\u5ea6", microMotion: "\u5185\u5bb9\u5fae\u52a8\u6001", sceneEffects: "\u573a\u666f\u52a8\u6548", microMode: "\u5fae\u52a8\u6001\u6a21\u5f0f", sceneMode: "\u573a\u666f\u914d\u7f6e", performance: "\u6027\u80fd\u6863\u4f4d", eco: "\u7701\u7535", balanced: "\u5e73\u8861", smooth: "\u4e1d\u6ed1", microStrength: "\u5fae\u52a8\u6001\u5f3a\u5ea6", microAuto: "\u81ea\u52a8\u5206\u6790", microBreeze: "\u8349\u6728\u5fae\u98ce", microHair: "\u53d1\u4e1d\u98d8\u52a8", microFabric: "\u5e03\u6599\u6ce2\u7eb9", microAmbient: "\u73af\u5883\u6d6e\u52a8", sceneAuto: "\u81ea\u52a8\u573a\u666f\u5206\u6790", sceneNature: "\u81ea\u7136\u5fae\u98ce", scenePortrait: "\u4eba\u50cf\u5149\u666f", sceneWater: "\u6c34\u9762\u4e0e\u5929\u7a7a", sceneEmbers: "\u6696\u8272\u706b\u661f", sceneNeon: "\u9713\u8679\u80fd\u91cf", sceneSnow: "\u96ea\u96fe\u971c\u7c92", sceneAtmosphere: "\u6c1b\u56f4\u6d6e\u52a8", particleDensity: "\u7c92\u5b50\u5bc6\u5ea6", mistAmount: "\u4e91\u96fe\u5f3a\u5ea6", lightAmount: "\u626b\u5149\u5f3a\u5ea6", spatialStrength: "\u7a7a\u95f4\u6df1\u5ea6\u5f3a\u5ea6" });
function setTheme(theme) { document.body.dataset.theme = theme; chrome.storage.sync.set({ wallflow_theme: theme }); }
$("#theme").addEventListener("change", event => setTheme(event.target.value));
chrome.storage.sync.get({ wallflow_theme: "aurora" }).then(({ wallflow_theme }) => { $("#theme").value = wallflow_theme; setTheme(wallflow_theme); });
document.querySelectorAll("[data-position]").forEach(button => button.addEventListener("click", () => { beginUndo(); $("#x").value = ({ left: 15, center: 50, right: 85 })[button.dataset.position]; renderPreview(); commitUndo(); }));
function brushPoint(event) { const rect = preview.getBoundingClientRect(); return { x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) }; }
preview.addEventListener("pointerdown", event => { if (!source) return; if (!$("#repair-enabled").checked && $("#click-focus").checked) { beginUndo(); const point = brushPoint(event), x = Math.round(point.x * 100), y = Math.round(point.y * 100); ["focus-x", "subject-x"].forEach(id => { $("#" + id).value = x; $("#" + id + "-value").textContent = `${x}%`; }); ["focus-y", "subject-y"].forEach(id => { $("#" + id).value = y; $("#" + id + "-value").textContent = `${y}%`; }); status.textContent = "\u7126\u70b9\u5df2\u5bf9\u9f50\u5230\u70b9\u51fb\u4f4d\u7f6e\u3002"; renderPreview(); commitUndo(); return; } if (!$("#repair-enabled").checked) return; beginUndo(); painting = true; preview.setPointerCapture(event.pointerId); activeStroke = [brushPoint(event)]; repairStrokes.push(activeStroke); renderPreview(); });
preview.addEventListener("pointermove", event => { if (!painting || !activeStroke) return; activeStroke.push(brushPoint(event)); renderPreview(); });
preview.addEventListener("pointerup", () => { painting = false; activeStroke = null; commitUndo(); });
preview.addEventListener("pointercancel", () => { painting = false; activeStroke = null; commitUndo(); });
const originalButton = $("#original-preview"); if (originalButton) { originalButton.addEventListener("pointerdown", () => { originalPreview = true; renderPreview(); }); ["pointerup", "pointerleave", "pointercancel"].forEach(event => originalButton.addEventListener(event, () => { originalPreview = false; renderPreview(); })); }
const resetButton = $("#reset"); if (resetButton) resetButton.addEventListener("click", resetEdits);

function getNum(id) { return Math.max(1, Number($("#" + id).value) || 1); }
function setRotation(value) { rotation = ((value % 360) + 360) % 360; $("#rotation-value").textContent = `${rotation} deg`; renderPreview(); }
function sourceSize() { return rotation === 90 || rotation === 270 ? { width: sourceHeight, height: sourceWidth } : { width: sourceWidth, height: sourceHeight }; }
function outputSize() {
  const w1 = getNum("w1"), h1 = getNum("h1"), w2 = getNum("w2"), h2 = getNum("h2"), target = $("#screen-target").value;
  if ($("#layout").value !== "single" && target === "left") return { width: w1, height: h1, w1, h1, w2, h2 };
  if ($("#layout").value !== "single" && target === "right") return { width: w2, height: h2, w1, h1, w2, h2 };
  return $("#layout").value === "single" ? { width: w1, height: h1, w1, h1, w2, h2 } : { width: w1 + w2, height: Math.max(h1, h2), w1, h1, w2, h2 };
}
function updateLayout() {
  const dual = $("#layout").value !== "single";
  document.querySelectorAll(".screen2").forEach(el => el.style.display = dual ? "block" : "none");
  $("#screen-target-wrap").style.display = dual ? "block" : "none";
  if (!dual) $("#screen-target").value = "all";
  $("#layout-note").textContent = !dual ? "One display composition." : $("#layout").value === "span" ? "One wide image across both displays." : "Edit one physical display or the full canvas.";
  renderPreview();
}
function updateFeaturePanels() {
  $("#repair-options").hidden = !$("#repair-enabled").checked;
  $("#kv-options").hidden = !$("#kv-enabled").checked;
  document.querySelector(".canvas-wrap").classList.toggle("brushing", $("#repair-enabled").checked);
  renderPreview();
}
document.querySelectorAll("aside section > h2").forEach(title => title.addEventListener("click", () => title.parentElement.classList.toggle("collapsed"))); document.querySelector("#fit").closest("section").classList.add("collapsed");
function resetEdits() {
  ["flip-x", "flip-y", "repair-enabled", "kv-enabled"].forEach(id => $("#" + id).checked = false);
  ["kv-particles", "kv-mist-enabled", "kv-light-enabled", "live-enabled", "micro-enabled", "scene-enabled"].forEach(id => $("#" + id).checked = true);
  ["kv-camera", "kv-spatial-enabled"].forEach(id => $("#" + id).checked = false);
  const defaults = { fit: "smart", zoom: 0, "perspective-x": 0, "perspective-y": 0, "lens-warp": 0, "subject-focus": false, "background-blur": 12, "subject-size": 42, "subject-x": 50, "subject-y": 50, "rgb-split": 0, "center-depth": 0, "edge-depth": 0, "vanishing-point": 0, "focus-x": 50, "focus-y": 50, "focus-scale": 0, x: 50, y: 50, preset: "original", intensity: 70, exposure: 100, contrast: 100, saturation: 100, warmth: 0, hue: 0, brightness: 100, tint: 0, "tone-curve": 0, glow: 0, "soft-focus": 0, vignette: 0, grain: 0, "crop-ratio": "free", "crop-x": 50, "crop-y": 50, "click-focus": true, "repair-size": 10, "kv-strength": 50, "kv-camera-strength": 65, "micro-mode": "auto", "scene-mode": "auto", "performance-profile": "balanced", "micro-strength": 32, "kv-density": 70, "kv-mist": 40, "kv-light": 35, "kv-spatial": 45, "kv-duration": 6 };
  Object.entries(defaults).forEach(([id, value]) => { const control = $("#" + id); if (control.type === "checkbox") control.checked = value === true; else control.value = value; if (labels[id]) $("#" + id + "-value").textContent = `${value}${labels[id]}`; });
  setRotation(0); updateFeaturePanels(); renderPreview();
}
function filterString() {
  if (originalPreview) return "none";
  const recipes = { cinematic: [.95, 1.16, .9, .08, -4], cyber: [.98, 1.18, 1.32, .05, 8], anime: [1.06, 1.08, 1.2, 0, 0], landscape: [1.05, 1.08, 1.14, 0, -2], oled: [.88, 1.25, 1.04, 0, 0], soft: [1.04, .91, .77, .03, 4] };
  const [brightness, contrast, saturation, sepia, hue] = recipes[$("#preset").value] || [1, 1, 1, 0, 0];
  const mix = value => 1 + (value - 1) * Number($("#intensity").value) / 100;
  const curve = Number($("#tone-curve").value) / 100, colorHue = Number($("#hue").value) + Number($("#warmth").value) + Number($("#tint").value) * .35;
  return `brightness(${mix(brightness) * Number($("#exposure").value) * Number($("#brightness").value) / 10000}) contrast(${mix(contrast) * Number($("#contrast").value) / 100 * (1 + curve)}) saturate(${mix(saturation) * Number($("#saturation").value) / 100}) sepia(${sepia * Number($("#intensity").value) / 100}) hue-rotate(${hue * Number($("#intensity").value) / 100 + colorHue}deg)`;
}
function useSmartPadding(width, height) {
  if ($("#fit").value === "pad") return true;
  if ($("#fit").value === "cover") return false;
  const size = sourceSize(), sourceRatio = size.width / size.height, targetRatio = width / height;
  return sourceRatio < targetRatio * .72 || sourceRatio > targetRatio * 1.6;
}
function drawRotated(ctx, left, top, width, height) {
  const swapped = rotation === 90 || rotation === 270;
  let sx = 0, sy = 0, sw = sourceWidth, sh = sourceHeight, cropRatio = Number($("#crop-ratio").value);
  if (cropRatio) { const sourceRatio = sw / sh; if (sourceRatio > cropRatio) { sw = sh * cropRatio; sx = (sourceWidth - sw) * Number($("#crop-x").value) / 100; } else if (sourceRatio < cropRatio) { sh = sw / cropRatio; sy = (sourceHeight - sh) * Number($("#crop-y").value) / 100; } }
  ctx.save(); ctx.translate(left + width / 2, top + height / 2); ctx.rotate(rotation * Math.PI / 180);
  ctx.drawImage(source, sx, sy, sw, sh, swapped ? -height / 2 : -width / 2, swapped ? -width / 2 : -height / 2, swapped ? height : width, swapped ? width : height);
  ctx.restore();
}
function applyRepair(ctx, target, width, height) {
  if (!$("#repair-enabled").checked || !repairStrokes.length) return;
  const mask = document.createElement("canvas"), softened = document.createElement("canvas"), brush = Math.max(8, width * Number($("#repair-size").value) / 100);
  mask.width = softened.width = width; mask.height = softened.height = height;
  const maskCtx = mask.getContext("2d"); maskCtx.strokeStyle = "#fff"; maskCtx.lineCap = "round"; maskCtx.lineJoin = "round"; maskCtx.lineWidth = brush;
  repairStrokes.forEach(stroke => { if (!stroke.length) return; maskCtx.beginPath(); maskCtx.moveTo(stroke[0].x * width, stroke[0].y * height); stroke.slice(1).forEach(point => maskCtx.lineTo(point.x * width, point.y * height)); maskCtx.stroke(); if (stroke.length === 1) { maskCtx.beginPath(); maskCtx.arc(stroke[0].x * width, stroke[0].y * height, brush / 2, 0, Math.PI * 2); maskCtx.fill(); } });
  const softCtx = softened.getContext("2d"); softCtx.filter = `blur(${Math.max(4, brush / 5)}px)`; softCtx.drawImage(target, 0, 0); softCtx.globalCompositeOperation = "destination-in"; softCtx.drawImage(mask, 0, 0); ctx.drawImage(softened, 0, 0);
}
function magicCleanup() {
  if (!sourceWidth) return;
  const sample = document.createElement("canvas"); sample.width = 160; sample.height = 90; const ctx = sample.getContext("2d", { willReadFrequently: true }); ctx.drawImage(preview, 0, 0, sample.width, sample.height);
  const pixels = ctx.getImageData(0, 0, sample.width, sample.height).data;
  const regionScore = (x, y, width, height) => { let sum = 0, edge = 0, count = 0; for (let row = y; row < y + height; row++) for (let column = x; column < x + width; column++) { const index = (row * sample.width + column) * 4, value = (pixels[index] * .3 + pixels[index + 1] * .59 + pixels[index + 2] * .11); sum += value; count++; if (column > x) { const left = index - 4, leftValue = pixels[left] * .3 + pixels[left + 1] * .59 + pixels[left + 2] * .11; edge += Math.abs(value - leftValue); } if (row > y) { const up = index - sample.width * 4, upValue = pixels[up] * .3 + pixels[up + 1] * .59 + pixels[up + 2] * .11; edge += Math.abs(value - upValue); } } return { mean: sum / count, edge: edge / Math.max(1, count * 2) }; };
  const whole = regionScore(0, 0, sample.width, sample.height), candidates = [];
  for (let row = 0; row < 5; row++) for (let column = 0; column < 5; column++) { const x = column * 32 + 3, y = row * 18 + 3, width = 26, height = 12, score = regionScore(x, y, width, height); const distance = Math.abs(score.mean - whole.mean) + score.edge * 1.7; if (distance > 38) candidates.push({ x, y, width, height, distance }); }
  const hits = candidates.sort((a, b) => b.distance - a.distance).filter((hit, index, all) => !all.slice(0, index).some(other => Math.abs(other.x - hit.x) < 30 && Math.abs(other.y - hit.y) < 18)).slice(0, 3);
  if (!hits.length) { status.textContent = "No high-confidence overlay was found. Use the repair brush to mark the exact area."; return; }
  $("#repair-enabled").checked = true; hits.forEach(hit => repairStrokes.push([{ x: hit.x / sample.width, y: (hit.y + hit.height / 2) / sample.height }, { x: (hit.x + hit.width) / sample.width, y: (hit.y + hit.height / 2) / sample.height }]));
  updateFeaturePanels(); renderPreview(); status.textContent = `Selected ${hits.length} likely overlay area(s). Review the cyan marks before applying.`;
}
async function refreshSavedPresets() {
  const { wallflow_saved_presets: presets = [] } = await chrome.storage.sync.get("wallflow_saved_presets"), select = $("#saved-preset"), current = select.value;
  select.innerHTML = '<option value="">\u5df2\u4fdd\u5b58\u65b9\u6848</option>'; presets.forEach(recipe => { const option = document.createElement("option"); option.value = recipe.id; option.textContent = recipe.name; select.append(option); }); select.value = current;
}
async function savePreset() {
  const name = prompt("\u65b9\u6848\u540d\u79f0"); if (!name?.trim()) return;
  const { wallflow_saved_presets: presets = [] } = await chrome.storage.sync.get("wallflow_saved_presets");
  const state = readState(); await chrome.storage.sync.set({ wallflow_saved_presets: [{ id: crypto.randomUUID(), name: name.trim().slice(0, 40), state }, ...presets].slice(0, 20) }); await refreshSavedPresets(); status.textContent = "\u65b9\u6848\u5df2\u4fdd\u5b58\u3002";
}
async function loadSavedPreset(event) {
  if (!event.target.value) return;
  const { wallflow_saved_presets: presets = [] } = await chrome.storage.sync.get("wallflow_saved_presets"), recipe = presets.find(item => item.id === event.target.value); if (!recipe) return;
  Object.entries(recipe.state || {}).forEach(([key, value]) => { const control = $("#" + key); if (control) control.type === "checkbox" ? control.checked = value === true || value === "true" : control.value = value; }); updateFeaturePanels(); renderPreview(); status.textContent = `Loaded recipe: ${recipe.name}`;
}
async function loadHistoryRail() {
  const items = await chrome.runtime.sendMessage({ type: "get-history" }), rail = $("#history-rail"); rail.textContent = "";
  const currentKey = media ? `${media.type || "image"}:${media.src || media.name || "local"}` : "";
  if (sourceWidth) { const current = document.createElement("button"), image = document.createElement("img"), label = document.createElement("span"); current.className = "history-card current-card"; image.src = preview.toDataURL("image/jpeg", .72); image.alt = ""; label.textContent = "当前图片"; current.append(image, label); current.addEventListener("click", () => { rail.scrollTo({ left: 0, behavior: "smooth" }); }); rail.append(current); }
  items.filter(item => item.sourceKey !== currentKey).slice(0, 12).forEach(item => { const card = document.createElement("button"), image = document.createElement("img"), label = document.createElement("span"); card.className = "history-card"; image.src = item.thumbnail || item.src || ""; image.alt = ""; label.textContent = item.title || "WallFlow"; card.append(image, label); card.addEventListener("click", () => chrome.runtime.sendMessage({ type: "open-editor", media: item })); rail.append(card); });
}
$("#history-rail").addEventListener("wheel", event => { if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return; event.preventDefault(); $("#history-rail").scrollBy({ left: event.deltaY, behavior: "smooth" }); }, { passive: false });
function updateKvPalette() {
  if (!source || !sourceWidth) return;
  try {
    const sample = document.createElement("canvas"); sample.width = 40; sample.height = 40; const context = sample.getContext("2d", { willReadFrequently: true }); context.drawImage(source, 0, 0, 40, 40);
    const buckets = new Map(); const data = context.getImageData(0, 0, 40, 40).data; let green = 0, skin = 0, cool = 0, dark = 0, warm = 0, pale = 0, samples = 0;
    for (let i = 0; i < data.length; i += 16) { const r = data[i], g = data[i + 1], b = data[i + 2], max = Math.max(r, g, b), min = Math.min(r, g, b); samples++; if (g > r * 1.13 && g > b * 1.05 && g > 55) green++; if (r > 85 && r > g && g > b && r - g > 10 && r - b > 28) skin++; if (b > r * 1.12 && b > g * .94) cool++; if (max < 78) dark++; if (r > b * 1.25 && r > g * 1.06) warm++; if (min > 165 && max - min < 42) pale++; if (max < 35 || max - min < 18) continue; const key = `${Math.round(r / 32) * 32},${Math.round(g / 32) * 32},${Math.round(b / 32) * 32}`; buckets.set(key, (buckets.get(key) || 0) + 1); }
    kvPalette = [...buckets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([key]) => `rgb(${key})`); if (!kvPalette.length) kvPalette = ["#b9c7e9", "#8bb4c8", "#d9b27f", "#9f8fcc"];
    document.body.style.setProperty("--image-accent", kvPalette[0]); document.body.style.setProperty("--image-accent-2", kvPalette[1] || kvPalette[0]);
    analyzedScene = green / samples > .25 ? "nature" : skin / samples > .15 ? "portrait" : cool / samples > .36 ? "water" : pale / samples > .42 ? "snow" : dark / samples > .48 && warm / samples > .13 ? "embers" : dark / samples > .45 ? "neon" : "atmosphere";
    analyzedMicroMode = analyzedScene === "nature" ? "breeze" : analyzedScene === "portrait" ? "hair" : analyzedScene === "water" ? "fabric" : "ambient";
    kvParticles = Array.from({ length: 90 }, (_, index) => ({ x: (index * 37 % 100) / 100, y: (index * 53 % 100) / 100, speed: .04 + (index % 9) * .011, size: .7 + (index % 6) * .65, color: kvPalette[index % kvPalette.length], phase: index * .71 }));
    kvSpatialOrbs = Array.from({ length: 12 }, (_, index) => ({ x: (index * 29 % 100) / 100, y: (index * 47 % 100) / 100, size: .04 + (index % 4) * .025, depth: .3 + (index % 5) * .16, color: kvPalette[(index + 1) % kvPalette.length], phase: index * 1.13 }));
  } catch { /* leave the fallback palette when media pixels cannot be sampled */ }
}
function applyKvEffects(ctx, width, height, progress) {
  if (!$("#kv-enabled").checked || progress === null) return;
  const strength = Number($("#kv-strength").value) / 100, fogColor = kvPalette[0] || "#9eb8d6";
  if ($("#kv-mist-enabled").checked) { const fog = ctx.createRadialGradient(width * (.15 + progress * .7), height * .95, 0, width * (.15 + progress * .7), height * .95, width * .55); fog.addColorStop(0, fogColor); fog.addColorStop(.45, fogColor); fog.addColorStop(1, "rgba(255,255,255,0)"); ctx.save(); ctx.globalCompositeOperation = "screen"; ctx.globalAlpha = Number($("#kv-mist").value) / 100 * strength; ctx.fillStyle = fog; ctx.fillRect(0, 0, width, height); ctx.restore(); }
  if ($("#kv-spatial-enabled").checked) { const depthStrength = Number($("#kv-spatial").value) / 100 * strength; ctx.save(); ctx.globalCompositeOperation = "screen"; kvSpatialOrbs.forEach(orb => { const x = (orb.x + Math.sin(progress * Math.PI * 2 + orb.phase) * orb.depth * .09) * width, y = (orb.y + Math.cos(progress * Math.PI * 2 + orb.phase) * orb.depth * .05) * height, radius = width * orb.size * (1 + Math.sin(progress * Math.PI * 2 + orb.phase) * .12); const glow = ctx.createRadialGradient(x, y, 0, x, y, radius); glow.addColorStop(0, orb.color); glow.addColorStop(.25, orb.color); glow.addColorStop(1, "rgba(255,255,255,0)"); ctx.globalAlpha = .18 * depthStrength * orb.depth; ctx.fillStyle = glow; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2); }); ctx.restore(); }
  if ($("#kv-particles").checked) { const count = Number($("#kv-density").value); ctx.save(); ctx.globalCompositeOperation = "screen"; kvParticles.slice(0, count).forEach(particle => { const y = (particle.y - progress * particle.speed + 1) % 1, x = particle.x + Math.sin(progress * Math.PI * 2 + particle.phase) * .022; ctx.globalAlpha = (.18 + Math.sin(progress * Math.PI * 2 + particle.phase) * .1) * strength; ctx.fillStyle = particle.color; ctx.beginPath(); ctx.arc(x * width, y * height, particle.size + strength * 2.8, 0, Math.PI * 2); ctx.fill(); }); ctx.restore(); }
  if (!$("#kv-light-enabled").checked) return;
  const sweep = (progress * 1.4 - .2) * width;
  const gradient = ctx.createLinearGradient(sweep - width * .22, 0, sweep + width * .22, 0);
  gradient.addColorStop(0, "rgba(255,255,255,0)"); gradient.addColorStop(.5, `rgba(255,255,255,${.16 * strength * Number($("#kv-light").value) / 100})`); gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.save(); ctx.globalCompositeOperation = "screen"; ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height); ctx.restore();
}
function applyLensWarp(target, width, height) {
  const amount = (Number($("#lens-warp").value) + Number($("#edge-depth").value)) / 100;
  if (Math.abs(amount) < .005) return;
  const copy = document.createElement("canvas"); copy.width = width; copy.height = height; copy.getContext("2d").drawImage(target, 0, 0);
  const ctx = target.getContext("2d"), cellsX = 10, cellsY = 6, cellW = width / cellsX, cellH = height / cellsY, cx = width / 2, cy = height / 2;
  ctx.clearRect(0, 0, width, height);
  for (let row = 0; row < cellsY; row++) for (let column = 0; column < cellsX; column++) {
    const dx = column * cellW, dy = row * cellH, nx = (dx + cellW / 2 - cx) / cx, ny = (dy + cellH / 2 - cy) / cy, radial = nx * nx + ny * ny;
    const sx = Math.max(0, Math.min(width - cellW, dx + nx * radial * width * amount * .18));
    const sy = Math.max(0, Math.min(height - cellH, dy + ny * radial * height * amount * .18));
    ctx.drawImage(copy, sx, sy, cellW + 1, cellH + 1, dx, dy, cellW + 1, cellH + 1);
  }
}
function applySubjectFocus(target, width, height) {
  if (!$("#subject-focus").checked) return;
  const sourceLayer = document.createElement("canvas"), sharpLayer = document.createElement("canvas"), mask = document.createElement("canvas"); sourceLayer.width = sharpLayer.width = mask.width = width; sourceLayer.height = sharpLayer.height = mask.height = height; sourceLayer.getContext("2d").drawImage(target, 0, 0); sharpLayer.getContext("2d").drawImage(target, 0, 0);
  const ctx = target.getContext("2d"), blur = Number($("#background-blur").value), centerX = width * Number($("#subject-x").value) / 100, centerY = height * Number($("#subject-y").value) / 100, subjectSize = Number($("#subject-size").value) / 100, radiusX = width * subjectSize * .5, radiusY = height * subjectSize * .78;
  const maskCtx = mask.getContext("2d"); maskCtx.save(); maskCtx.translate(centerX, centerY); maskCtx.scale(radiusX, radiusY); const feather = maskCtx.createRadialGradient(0, 0, .08, 0, 0, 1); feather.addColorStop(0, "rgba(255,255,255,1)"); feather.addColorStop(.52, "rgba(255,255,255,1)"); feather.addColorStop(.78, "rgba(255,255,255,.74)"); feather.addColorStop(1, "rgba(255,255,255,0)"); maskCtx.fillStyle = feather; maskCtx.fillRect(-1, -1, 2, 2); maskCtx.restore();
  sharpLayer.getContext("2d").globalCompositeOperation = "destination-in"; sharpLayer.getContext("2d").drawImage(mask, 0, 0);
  ctx.clearRect(0, 0, width, height); ctx.filter = `blur(${blur}px)`; ctx.drawImage(sourceLayer, 0, 0); ctx.filter = "none"; ctx.drawImage(sharpLayer, 0, 0);
}
function applyLightEffects(target, width, height) {
  const ctx = target.getContext("2d"), glow = Number($("#glow").value) / 100, soft = Number($("#soft-focus").value), vignette = Number($("#vignette").value) / 100, grain = Number($("#grain").value) / 100;
  if (glow || soft) { const layer = document.createElement("canvas"); layer.width = width; layer.height = height; const layerCtx = layer.getContext("2d"); layerCtx.filter = `blur(${Math.max(soft, glow * 18)}px)`; layerCtx.drawImage(target, 0, 0); ctx.save(); ctx.globalAlpha = Math.min(.55, soft / 28 + glow * .32); ctx.globalCompositeOperation = glow ? "screen" : "source-over"; ctx.drawImage(layer, 0, 0); ctx.restore(); }
  if (vignette) { const gradient = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * .18, width / 2, height / 2, Math.max(width, height) * .76); gradient.addColorStop(.5, "rgba(0,0,0,0)"); gradient.addColorStop(1, `rgba(0,0,0,${vignette * .72})`); ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height); }
  if (grain) { const count = Math.round(120 + grain * 780); ctx.save(); ctx.globalAlpha = .025 + grain * .11; for (let i = 0; i < count; i++) { const x = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * width, y = (Math.sin(i * 78.233) * 12345.678 % 1 + 1) % 1 * height; ctx.fillStyle = i % 2 ? "#fff" : "#000"; ctx.fillRect(x, y, 1, 1); } ctx.restore(); }
}
function detectSubject() {
  if (!sourceWidth) return;
  const sample = document.createElement("canvas"); sample.width = 80; sample.height = 60; const ctx = sample.getContext("2d", { willReadFrequently: true }); ctx.drawImage(preview, 0, 0, sample.width, sample.height);
  const pixels = ctx.getImageData(0, 0, sample.width, sample.height).data; let best = { score: -Infinity, x: 40, y: 30 };
  for (let row = 1; row < 5; row++) for (let column = 1; column < 7; column++) { const x = column * 10, y = row * 10; let contrast = 0, skin = 0, total = 0; for (let yy = y; yy < y + 10; yy++) for (let xx = x; xx < x + 10; xx++) { const index = (yy * sample.width + xx) * 4, r = pixels[index], g = pixels[index + 1], b = pixels[index + 2]; contrast += Math.max(r, g, b) - Math.min(r, g, b); if (r > 85 && r > g && g > b && r - b > 28) skin++; total++; } const centralBias = 1 - Math.abs(x + 5 - 40) / 90 - Math.abs(y + 5 - 30) / 150, score = contrast / total + skin / total * 75 + centralBias * 20; if (score > best.score) best = { score, x: x + 5, y: y + 5 }; }
  $("#subject-focus").checked = true; $("#subject-x").value = Math.round(best.x / sample.width * 100); $("#subject-y").value = Math.round(best.y / sample.height * 100); $("#subject-x-value").textContent = `${$("#subject-x").value}%`; $("#subject-y-value").textContent = `${$("#subject-y").value}%`; renderPreview(); status.textContent = "\u5df2\u8bc6\u522b\u6700\u663e\u8457\u7684\u4e3b\u4f53\u533a\u57df\uff0c\u53ef\u624b\u52a8\u5fae\u8c03\u4e3b\u4f53\u4f4d\u7f6e\u3002";
}
function applyRgbSplit(target, width, height) {
  const distance = Number($("#rgb-split").value); if (!distance) return;
  // Keep pixel readback off the preview canvas. Chrome only applies the hint
  // when a context is created, so this dedicated canvas is always created with it.
  const pixelsCanvas = document.createElement("canvas"); pixelsCanvas.width = width; pixelsCanvas.height = height;
  const pixelCtx = pixelsCanvas.getContext("2d", { willReadFrequently: true }); pixelCtx.drawImage(target, 0, 0);
  const sourceData = pixelCtx.getImageData(0, 0, width, height), result = pixelCtx.createImageData(width, height), sourcePixels = sourceData.data, output = result.data;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const at = (y * width + x) * 4, redX = Math.max(0, Math.min(width - 1, x - distance)), blueX = Math.max(0, Math.min(width - 1, x + distance)); output[at] = sourcePixels[(y * width + redX) * 4]; output[at + 1] = sourcePixels[at + 1]; output[at + 2] = sourcePixels[(y * width + blueX) * 4 + 2]; output[at + 3] = sourcePixels[at + 3]; }
  pixelCtx.putImageData(result, 0, 0); target.getContext("2d").drawImage(pixelsCanvas, 0, 0);
}
function draw(target, width, height, motionProgress = null) {
  const ctx = target.getContext("2d", { willReadFrequently: true }); ctx.save(); ctx.clearRect(0, 0, width, height); ctx.fillStyle = "#10131a"; ctx.fillRect(0, 0, width, height);
  if (!source || !sourceWidth) { ctx.restore(); return; }
  const perspectiveX = Number($("#perspective-x").value) / 100, perspectiveY = Number($("#perspective-y").value) / 100, centerDepth = Number($("#center-depth").value) / 100, vanishingPoint = Number($("#vanishing-point").value) / 100, focusX = width * Number($("#focus-x").value) / 100, focusY = height * Number($("#focus-y").value) / 100 + height * vanishingPoint * .32, focusScale = Number($("#focus-scale").value) / 100;
  if (perspectiveX || perspectiveY || centerDepth || vanishingPoint || focusScale) { ctx.translate(focusX, focusY); ctx.scale(1 + centerDepth * .16 + focusScale * .26, 1 + centerDepth * .10 + focusScale * .18); ctx.transform(1, perspectiveY * .18, perspectiveX * .18, 1, 0, 0); ctx.translate(-focusX, -focusY); }
  if ($("#flip-x").checked || $("#flip-y").checked) { ctx.translate($("#flip-x").checked ? width : 0, $("#flip-y").checked ? height : 0); ctx.scale($("#flip-x").checked ? -1 : 1, $("#flip-y").checked ? -1 : 1); }
  const sourceDims = sourceSize(), strength = Number($("#kv-strength").value) / 100, cameraOn = $("#kv-camera").checked, cameraStrength = Number($("#kv-camera-strength").value) / 100 * strength;
  const drift = motionProgress === null || !cameraOn ? 0 : Math.sin(motionProgress * Math.PI * 2) * cameraStrength * 36;
  const motionZoom = motionProgress === null || !cameraOn ? 1 : 1 + Math.sin(motionProgress * Math.PI) * cameraStrength * .14;
  const zoom = (1 + Number($("#zoom").value) / 100) * motionZoom;
  const x = Math.max(0, Math.min(100, Number($("#x").value) + drift)), y = Number($("#y").value);
  if (useSmartPadding(width, height)) {
    const backScale = Math.max(width / sourceDims.width, height / sourceDims.height), backWidth = sourceDims.width * backScale, backHeight = sourceDims.height * backScale;
    ctx.filter = "blur(18px) brightness(.58) saturate(.8)"; drawRotated(ctx, (width - backWidth) / 2, (height - backHeight) / 2, backWidth, backHeight);
    const scale = Math.min(width / sourceDims.width, height / sourceDims.height) * zoom, drawWidth = sourceDims.width * scale, drawHeight = sourceDims.height * scale;
    ctx.filter = filterString(); drawRotated(ctx, (width - drawWidth) * x / 100, (height - drawHeight) * y / 100, drawWidth, drawHeight);
  } else {
    const scale = Math.max(width / sourceDims.width, height / sourceDims.height) * zoom, drawWidth = sourceDims.width * scale, drawHeight = sourceDims.height * scale;
    ctx.filter = filterString(); drawRotated(ctx, (width - drawWidth) * x / 100, (height - drawHeight) * y / 100, drawWidth, drawHeight);
  }
  ctx.restore(); applyRepair(target.getContext("2d"), target, width, height); applyKvEffects(target.getContext("2d"), width, height, motionProgress); if (motionProgress === null) { applyLensWarp(target, width, height); applySubjectFocus(target, width, height); applyLightEffects(target, width, height); applyRgbSplit(target, width, height); }
}
function drawBrushOverlay() {
  if (!$("#repair-enabled").checked || !repairStrokes.length) return;
  const ctx = preview.getContext("2d"), brush = Math.max(8, preview.width * Number($("#repair-size").value) / 100);
  ctx.save(); ctx.strokeStyle = "rgba(96, 220, 255, .9)"; ctx.fillStyle = "rgba(96, 220, 255, .2)"; ctx.lineWidth = brush; ctx.lineCap = "round"; ctx.lineJoin = "round";
  repairStrokes.forEach(stroke => { if (!stroke.length) return; ctx.beginPath(); ctx.moveTo(stroke[0].x * preview.width, stroke[0].y * preview.height); stroke.slice(1).forEach(point => ctx.lineTo(point.x * preview.width, point.y * preview.height)); ctx.stroke(); if (stroke.length === 1) { ctx.beginPath(); ctx.arc(stroke[0].x * preview.width, stroke[0].y * preview.height, brush / 2, 0, Math.PI * 2); ctx.fill(); } }); ctx.restore();
}
function renderPreview() {
  if (!sourceWidth) return;
  const size = outputSize(), maxWidth = 1500; preview.width = Math.min(maxWidth, size.width); preview.height = Math.max(1, Math.round(preview.width * size.height / size.width));
  draw(preview, preview.width, preview.height, kvPreviewing ? kvProgress : null); drawBrushOverlay();
  const fullDual = $("#layout").value !== "single" && $("#screen-target").value === "all";
  document.querySelector(".screen-line.one").style.display = fullDual ? "block" : "none";
  if (fullDual) document.querySelector(".screen-line.one").style.left = `${size.w1 / size.width * 100}%`;
  const dims = sourceSize(), small = dims.width < size.width || dims.height < size.height;
  $("#quality").textContent = `${useSmartPadding(size.width, size.height) ? "Smart extend preserves the complete subject." : "Cover mode crops to fill the display."}${small ? " Source image may look soft at this target size." : " Source resolution is sufficient."}`;
}
function makeCanvas(width, height, progress = null) { const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height; draw(canvas, width, height, progress); return canvas; }
function canvasBlob(canvas, type = "image/png") { return new Promise(resolve => canvas.toBlob(resolve, type)); }
function blobBase64(blob) { return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1]); reader.onerror = reject; reader.readAsDataURL(blob); }); }
function filename(suffix, ext) { return `wallflow-${new Date().toISOString().slice(0, 10)}-${suffix}.${ext}`; }
async function downloadBlob(blob, name) { const url = URL.createObjectURL(blob); await chrome.runtime.sendMessage({ type: "download", url, filename: name }); setTimeout(() => URL.revokeObjectURL(url), 30000); }
function readState() { const state = Object.fromEntries(controls.map(id => { const control = $("#" + id); return [id, control.type === "checkbox" ? control.checked : control.value]; })); return { ...state, rotation, repairStrokes }; }
async function saveHistory(kind) {
  const size = outputSize(), thumbnail = makeCanvas(480, Math.max(1, Math.round(480 * size.height / size.width)));
  const title = media?.name || (() => { try { return new URL(media?.pageUrl || media?.src).hostname; } catch { return "WallFlow media"; } })();
  const autoSaved = kind === "Auto-saved source", sourceKey = `${media?.type || "image"}:${media?.src || media?.name || "local"}`;
  await chrome.runtime.sendMessage({ type: "add-history", item: { ...media, createdAt: Date.now(), title: `${title} - ${kind}`, layout: $("#layout").value, preset: $("#preset").value, thumbnail: thumbnail.toDataURL("image/jpeg", .76), state: readState(), autoSaved, sourceKey } }); await loadHistoryRail();
}
async function autoSaveCurrentSource() {
  const key = `${media?.type || "image"}:${media?.src || media?.name || "local"}`;
  if (!media || key === lastAutoHistoryKey) return;
  lastAutoHistoryKey = key;
  try { await saveHistory("Auto-saved source"); } catch { /* history saving must not block editing */ }
}
async function applyWallpaper() {
  if (!source) return;
  try {
    const size = outputSize(), blob = await canvasBlob(makeCanvas(size.width, size.height)); if (!blob) throw new Error("Image rendering failed.");
    const live = $("#kv-enabled").checked && $("#live-enabled").checked;
    if (live && $("#layout").value !== "single" && $("#screen-target").value !== "all") throw new Error("Live desktop spans both displays on this Windows setup. Choose the full canvas target.");
    status.textContent = live ? "Starting low-memory animated desktop..." : "Applying wallpaper through WallFlow Bridge...";
    const target = $("#layout").value === "single" ? "all" : $("#screen-target").value;
    const strength = Number($("#kv-strength").value) / 100;
    const response = await chrome.runtime.sendNativeMessage("com.wallflow.bridge", { action: live ? "set-live-wallpaper" : "set-wallpaper", target, span: $("#layout").value === "span" && target === "all", image: await blobBase64(blob), camera: $("#kv-camera").checked ? Math.round(Number($("#kv-camera-strength").value) * strength) : 0, particles: $("#kv-particles").checked ? Number($("#kv-density").value) : 0, mist: $("#kv-mist-enabled").checked ? Math.round(Number($("#kv-mist").value) * strength) : 0, light: $("#kv-light-enabled").checked ? Math.round(Number($("#kv-light").value) * strength) : 0, spatial: $("#kv-spatial-enabled").checked ? Math.round(Number($("#kv-spatial").value) * strength) : 0, micro: $("#micro-enabled").checked ? Math.round(Number($("#micro-strength").value) * strength) : 0, microMode: $("#micro-mode").value === "auto" ? analyzedMicroMode : $("#micro-mode").value, scene: $("#scene-enabled").checked ? ($("#scene-mode").value === "auto" ? analyzedScene : $("#scene-mode").value) : "off", profile: $("#performance-profile").value });
    if (!response?.ok) throw new Error(response?.error || "WallFlow Bridge did not apply the wallpaper.");
    await saveHistory(live ? "Animated desktop" : "Applied wallpaper"); status.textContent = live ? "Animated desktop is running. Applying a static wallpaper stops it." : "Wallpaper applied.";
  } catch (error) { const message = error?.message || ""; status.textContent = /native messaging host not found|host not found/i.test(message) ? "此电脑尚未安装 WallFlow Bridge：请关闭 Chrome，双击插件文件夹内的“安装WallFlow桥接.cmd”，完成后重新打开 Chrome。" : `无法应用壁纸：${message || "请先安装 WallFlow Bridge。"}`; }
}
function previewKv() {
  if (!source) return;
  $("#kv-enabled").checked = true; updateFeaturePanels();
  cancelAnimationFrame(kvRequest); kvPreviewing = true; const start = performance.now(), duration = Number($("#kv-duration").value) * 1000;
  const tick = now => { kvProgress = ((now - start) % duration) / duration; renderPreview(); if (now - start < duration) kvRequest = requestAnimationFrame(tick); else { kvPreviewing = false; renderPreview(); } };
  kvRequest = requestAnimationFrame(tick);
}
async function exportKv() {
  if (!source) return;
  $("#kv-enabled").checked = true; updateFeaturePanels();
  const size = outputSize(), canvas = document.createElement("canvas"); canvas.width = Math.min(1920, size.width); canvas.height = Math.round(canvas.width * size.height / size.width);
  const stream = canvas.captureStream(24), chunks = [], recorder = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp8" }), duration = Number($("#kv-duration").value) * 1000, start = performance.now();
  recorder.addEventListener("dataavailable", event => event.data.size && chunks.push(event.data));
  recorder.addEventListener("stop", async () => { const blob = new Blob(chunks, { type: "video/webm" }); await downloadBlob(blob, filename("animated-kv", "webm")); await saveHistory("Animated KV"); status.textContent = "Animated KV WebM added to downloads."; });
  status.textContent = "Rendering animated KV..."; recorder.start();
  const render = now => { const progress = Math.min(1, (now - start) / duration); draw(canvas, canvas.width, canvas.height, progress); if (progress < 1) requestAnimationFrame(render); else recorder.stop(); };
  requestAnimationFrame(render);
}
function waitFor(event, element) { return new Promise(resolve => element.addEventListener(event, resolve, { once: true })); }
async function exportClip() {
  if (!media || media.type !== "video") return;
  const startAt = Number($("#start").value), endAt = Number($("#end").value); if (endAt <= startAt + .2) { status.textContent = "Video clip must be at least 0.2 seconds."; return; }
  const size = outputSize(), canvas = document.createElement("canvas"); canvas.width = Math.min(size.width, 2560); canvas.height = Math.round(canvas.width * size.height / size.width);
  const stream = canvas.captureStream(24), chunks = [], recorder = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp8" });
  recorder.addEventListener("dataavailable", event => event.data.size && chunks.push(event.data));
  recorder.addEventListener("stop", async () => { await downloadBlob(new Blob(chunks, { type: "video/webm" }), filename("clip", "webm")); await saveHistory("Video clip"); status.textContent = "Video clip added to downloads."; });
  video.pause(); video.currentTime = startAt; await waitFor("seeked", video); recorder.start(); status.textContent = "Rendering video clip...";
  const render = () => { draw(canvas, canvas.width, canvas.height); if (video.currentTime >= endAt || video.ended) { video.pause(); recorder.stop(); return; } requestAnimationFrame(render); };
  await video.play(); render();
}
function setupVideo() {
  $("#video-controls").hidden = false;
  const duration = Math.min(video.duration || 0, 60), start = $("#start"), end = $("#end"); [start, end].forEach(input => input.max = duration); end.value = Math.min(duration, 5);
  start.addEventListener("input", () => { if (+start.value >= +end.value) end.value = Math.min(duration, +start.value + .2); video.currentTime = +start.value; $("#start-value").textContent = `${(+start.value).toFixed(1)}s`; $("#end-value").textContent = `${(+end.value).toFixed(1)}s`; });
  end.addEventListener("input", () => { if (+end.value <= +start.value) start.value = Math.max(0, +end.value - .2); $("#start-value").textContent = `${(+start.value).toFixed(1)}s`; $("#end-value").textContent = `${(+end.value).toFixed(1)}s`; });
  video.addEventListener("timeupdate", renderPreview);
}
function inferType(file) { return file.type.startsWith("video/") || /\.(m4v|mov|mp4|ogv|webm)$/i.test(file.name) ? "video" : "image"; }
async function bridgeAvailable() { try { await chrome.runtime.sendNativeMessage("com.wallflow.bridge", { action: "health" }); return true; } catch { return false; } }
async function downloadBridgeSetup() {
  const response = await fetch(chrome.runtime.getURL("WallFlowBridgeSetup.exe"));
  if (!response.ok) throw new Error("Installer file is unavailable");
  const blob = await response.blob(), url = URL.createObjectURL(blob), link = document.createElement("a");
  link.href = url; link.download = "WallFlowBridgeSetup.exe"; link.style.display = "none"; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function showBridgeSetup() {
  if ($("#bridge-setup")) return;
  document.body.insertAdjacentHTML("beforeend", '<div id="bridge-setup" role="dialog" aria-modal="true"><div class="bridge-card"><span class="bridge-badge">WallFlow · Windows</span><h1>部署壁纸引擎</h1><p>首次应用 Windows 桌面壁纸需要部署轻量本机引擎。点击下方按钮即可下载一键部署器；运行后返回此页重新检测。</p><button id="bridge-download" class="primary" type="button">下载一键部署器</button><button id="bridge-recheck" type="button">我已部署，重新检测</button><small>Chrome 不允许网页或扩展自动执行下载程序；该步骤仅需每台电脑一次。</small></div></div>');
  $("#bridge-download").addEventListener("click", async () => { const response = await chrome.runtime.sendMessage({ type: "download-bridge-setup" }); if (response?.ok) { $("#bridge-download").textContent = "已保存到 下载 / WallFlow：请运行 WallFlowBridgeSetup.exe"; return; } try { await downloadBridgeSetup(); $("#bridge-download").textContent = "已保存：请运行 WallFlowBridgeSetup.exe"; } catch { $("#bridge-download").textContent = "下载失败，请重试"; } });
  $("#bridge-recheck").addEventListener("click", async () => { if (await bridgeAvailable()) $("#bridge-setup").remove(); else $("#bridge-recheck").textContent = "尚未检测到：请运行已下载的部署器"; });
}
async function checkBridgeOnFirstOpen() { if (!(await bridgeAvailable())) showBridgeSetup(); }
async function loadSource(url, type, label) {
  $("#video-controls").hidden = true; kvPreviewing = false; sourceWidth = 0; sourceHeight = 0;
  if (type === "video") { source = video; video.src = url; await waitFor("loadeddata", video); sourceWidth = video.videoWidth; sourceHeight = video.videoHeight; setupVideo(); }
  else { source = new Image(); source.src = url; await source.decode(); sourceWidth = source.naturalWidth; sourceHeight = source.naturalHeight; }
  $("#media-info").textContent = `${type === "video" ? "Video" : "Image"}: ${label} - ${sourceWidth} x ${sourceHeight}`; updateKvPalette(); updateLayout(); renderPreview(); void autoSaveCurrentSource();
}
async function loadLocalFile(file) {
  try { repairStrokes = []; media = { src: "", type: inferType(file), name: file.name, pageUrl: "local-file" }; await loadSource(URL.createObjectURL(file), media.type, file.name); } catch { status.textContent = "This file format or codec is not supported by the browser."; }
}
async function loadJob() {
  const job = new URLSearchParams(location.search).get("job");
  if (!job) { status.textContent = "Right-click web media or import a local image/video file."; updateLayout(); return; }
  const result = await chrome.storage.session.get(`wallflow_job_${job}`); media = result[`wallflow_job_${job}`]; if (!media) { status.textContent = "This editing job expired. Select the media again."; return; }
  if (media.state) Object.entries(media.state).forEach(([key, value]) => { if (key === "rotation") { rotation = Number(value) || 0; return; } if (key === "repairStrokes") { repairStrokes = Array.isArray(value) ? value : []; return; } const control = $("#" + key); if (control) control.type === "checkbox" ? control.checked = value === true || value === "true" : control.value = value; });
  setRotation(rotation); updateFeaturePanels();
  try { const response = await fetch(media.src); if (!response.ok) throw new Error("Media fetch failed."); await loadSource(URL.createObjectURL(await response.blob()), media.type, media.src); } catch { status.textContent = "This web media is protected, requires sign-in, or uses a codec the browser cannot decode."; }
}
refreshSavedPresets();
loadHistoryRail();
loadJob();
checkBridgeOnFirstOpen();
