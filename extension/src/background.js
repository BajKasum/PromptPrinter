import { ideaUrl } from "./idea-url.js";

// Runs as a service worker in Chrome and as an event page in Firefox, which knows the `chrome` namespace too. Both stop it when idle
// and start it again for an event, so the listeners are registered at the top level and nothing is kept in variables.
const MENU_ID = "make-prompt";

// Also fires after an update of the extension or the browser. The browser keeps the entry in between.
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: chrome.i18n.getMessage("menuEntry"),
      contexts: ["selection"],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID) return;
  // The window of the click: a selection from a private window must not open in a normal one. Without a real tab (a side panel, for
  // example) both values are missing or -1 and the browser picks the place.
  const place = tab?.windowId >= 0 && tab.index >= 0 ? { windowId: tab.windowId, index: tab.index + 1 } : {};
  chrome.tabs.create({ url: ideaUrl(info.selectionText), ...place });
});
