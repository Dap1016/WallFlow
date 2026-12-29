document.querySelector("#library").addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("history.html") }));
