(() => {
  let lastMedia = null;

  function largestSrcset(srcset) {
    const candidates = (srcset || "").split(",").map(part => {
      const [url, descriptor = "1x"] = part.trim().split(/\s+/);
      return { url, score: Number.parseFloat(descriptor) || 1 };
    }).filter(item => item.url);
    return candidates.sort((a, b) => b.score - a.score)[0]?.url;
  }
  function imageSource(image) {
    return largestSrcset(image.getAttribute("srcset")) || image.getAttribute("data-original") || image.getAttribute("data-src") || image.getAttribute("data-lazy-src") || image.currentSrc || image.src;
  }
  function videoSource(video) {
    return video.currentSrc || video.src || video.querySelector("source")?.src || video.getAttribute("data-src") || "";
  }
  function backgroundSource(element) {
    const match = /url\(["']?(.+?)["']?\)/.exec(getComputedStyle(element).backgroundImage);
    return match?.[1] || "";
  }
  function canvasSource(canvas) {
    if (canvas.width < 120 || canvas.height < 80) return "";
    try {
      const limit = 3840 / Math.max(canvas.width, canvas.height, 1);
      if (limit < 1) {
        const copy = document.createElement("canvas"); copy.width = Math.round(canvas.width * limit); copy.height = Math.round(canvas.height * limit);
        copy.getContext("2d").drawImage(canvas, 0, 0, copy.width, copy.height);
        return copy.toDataURL("image/jpeg", .92);
      }
      return canvas.toDataURL("image/png");
    } catch { return ""; }
  }
  function resolveMedia(start) {
    const image = start.closest?.("img");
    if (image) return { src: imageSource(image), type: "image", width: image.naturalWidth, height: image.naturalHeight, pageUrl: location.href };
    const video = start.closest?.("video");
    if (video) return { src: videoSource(video), type: "video", width: video.videoWidth, height: video.videoHeight, pageUrl: location.href };
    const canvas = start.closest?.("canvas");
    if (canvas) return { src: canvasSource(canvas), type: "image", width: canvas.width, height: canvas.height, pageUrl: location.href };
    for (let node = start; node && node !== document.documentElement; node = node.parentElement) {
      const src = backgroundSource(node);
      if (src) return { src, type: "image", width: node.clientWidth, height: node.clientHeight, pageUrl: location.href };
    }
    return null;
  }
  document.addEventListener("contextmenu", event => { lastMedia = resolveMedia(event.target); }, true);
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "get-context-media") sendResponse(lastMedia);
  });
})();
