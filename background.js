const MENU_ID = "wallflow-make";
const QUICK_MENU_ID = "wallflow-quick-apply";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_ID, title: "\u4f7f\u7528 WallFlow \u5236\u4f5c\u58c1\u7eb8", contexts: ["image", "video", "page"] });
    chrome.contextMenus.create({ id: QUICK_MENU_ID, title: "\u76f4\u63a5\u8bbe\u4e3a\u58c1\u7eb8", contexts: ["image"] });
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.id) return;
  let selected;
  try { selected = await chrome.tabs.sendMessage(tab.id, { type: "get-context-media" }); } catch { /* protected page */ }
  const media = selected || (info.srcUrl ? { src: info.srcUrl, type: info.mediaType || "image", pageUrl: tab.url } : null);
  if (!media?.src) return;
  if (info.menuItemId === QUICK_MENU_ID) { await quickApply(media).catch(() => openEditor({ ...media, pageUrl: media.pageUrl || tab.url })); return; }
  if (info.menuItemId === MENU_ID) await openEditor({ ...media, pageUrl: media.pageUrl || tab.url });
});

async function quickApply(media) {
  if (media.type !== "image") throw new Error("Quick apply supports images only.");
  const response = await fetch(media.src); if (!response.ok) throw new Error("Media fetch failed.");
  const bitmap = await createImageBitmap(await response.blob()), maxSide = 3840, scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const outputWidth = Math.max(1, Math.round(bitmap.width * scale));
  const outputHeight = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = new OffscreenCanvas(outputWidth, outputHeight);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer()); let binary = "";
  for (let index = 0; index < bytes.length; index += 8192) binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
  const native = await chrome.runtime.sendNativeMessage("com.wallflow.bridge", { action: "set-wallpaper", target: "all", span: false, image: btoa(binary) });
  if (!native?.ok) throw new Error(native?.error || "Bridge unavailable.");
}

async function openEditor(media) { const id = crypto.randomUUID(); await chrome.storage.session.set({ [`wallflow_job_${id}`]: media }); await chrome.tabs.create({ url: chrome.runtime.getURL(`editor.html?job=${id}`) }); }

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "open-editor") { openEditor(message.media).then(() => sendResponse({ ok: true })); return true; }
  if (message.type === "download-bridge-setup") { (async () => { const bytes = new Uint8Array(await (await fetch(chrome.runtime.getURL("WallFlowBridgeSetup.exe"))).arrayBuffer()); let binary = ""; for (let index = 0; index < bytes.length; index += 8192) binary += String.fromCharCode(...bytes.subarray(index, index + 8192)); const id = await chrome.downloads.download({ url: `data:application/octet-stream;base64,${btoa(binary)}`, filename: "WallFlow/WallFlowBridgeSetup.exe", conflictAction: "uniquify", saveAs: false }); sendResponse({ ok: true, id }); })().catch(error => sendResponse({ ok: false, error: error.message })); return true; }
  if (message.type === "download") { chrome.downloads.download({ url: message.url, filename: message.filename, saveAs: true }).then(id => sendResponse({ ok: true, id })).catch(error => sendResponse({ ok: false, error: error.message })); return true; }
  if (message.type === "add-history") { addHistory(message.item).then(() => sendResponse({ ok: true })); return true; }
  if (message.type === "get-history") { getHistory().then(items => sendResponse(items)); return true; }
  if (message.type === "clear-history") { chrome.storage.local.set({ wallflow_history: [] }).then(() => sendResponse({ ok: true })); return true; }
});

async function addHistory(item) {
  const { wallflow_history: history = [] } = await chrome.storage.local.get("wallflow_history"), saved = { ...item, id: item.id || crypto.randomUUID() };
  // A source appears once in history. Saving again refreshes its thumbnail,
  // edit state and position instead of producing a stack of duplicates.
  const remaining = saved.sourceKey ? history.filter(entry => entry.sourceKey !== saved.sourceKey) : history;
  await chrome.storage.local.set({ wallflow_history: [saved, ...remaining].slice(0, 100) });
}
async function getHistory() {
  const history = (await chrome.storage.local.get("wallflow_history")).wallflow_history || [], seen = new Set();
  const unique = history.filter(item => { const key = item.sourceKey || `${item.type || "image"}:${item.src || item.name || item.id}`; if (seen.has(key)) return false; seen.add(key); return true; });
  if (unique.length !== history.length) await chrome.storage.local.set({ wallflow_history: unique });
  return unique;
}
