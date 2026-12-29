const $ = selector => document.querySelector(selector);
const historyEl = $("#history");

async function load() {
  const items = await chrome.runtime.sendMessage({ type: "get-history" });
  historyEl.textContent = "";
  if (!items.length) { historyEl.textContent = "\u8fd8\u6ca1\u6709\u5386\u53f2\u56fe\u7247\u3002"; return; }
  const template = $("#item");
  items.forEach(item => {
    const node = template.content.cloneNode(true), article = node.querySelector("article");
    node.querySelector("img").src = item.thumbnail || item.src || "";
    node.querySelector("strong").textContent = item.title || "\u672a\u547d\u540d\u58c1\u7eb8";
    node.querySelector(".meta").textContent = `${item.type === "video" ? "\u89c6\u9891" : "\u56fe\u7247"} | ${item.layout || "\u5355\u5c4f"} | ${item.preset || "original"} | ${new Date(item.createdAt).toLocaleString()}`;
    node.querySelector(".source").textContent = item.pageUrl || item.src || "";
    const open = node.querySelector(".open-source"); open.href = item.pageUrl || item.src || "#";
    node.querySelector(".reuse").addEventListener("click", () => chrome.runtime.sendMessage({ type: "open-editor", media: item }));
    historyEl.append(article);
  });
}
$("#sync").addEventListener("change", event => chrome.storage.sync.set({ wallflow_sync: event.target.checked }));
$("#clear").addEventListener("click", async () => { if (confirm("\u786e\u5b9a\u6e05\u7a7a\u672c\u673a\u5386\u53f2\u8bb0\u5f55\uff1f")) { await chrome.runtime.sendMessage({ type: "clear-history" }); load(); } });
chrome.storage.sync.get({ wallflow_sync: false }).then(({ wallflow_sync }) => $("#sync").checked = wallflow_sync);
load();
