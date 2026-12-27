// "New chat" was chosen in the sidebar, the menu or the command palette. A private chat stays on /chats/new, so the navigation to the
// same address changes nothing on screen: the open chat learns of the click through this event and starts over.

const EVENT = "pp:new-chat";

export function announceNewChat() {
  window.dispatchEvent(new Event(EVENT));
}

/** Returns the way to stop listening, ready for an effect. */
export function onNewChat(listener: () => void) {
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
