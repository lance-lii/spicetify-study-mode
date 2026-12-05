import type { Notifier } from "../app/controller.js";
import { playChime } from "./chime.js";

export function createNotifier(): Notifier {
  return {
    notify(title, body, desktop) {
      try {
        Spicetify?.showNotification?.(`${title} — ${body}`);
      } catch (error) {
        console.error("[study-mode] notification failed", error);
      }
      if (desktop) void desktopNotify(title, body);
    },
    chime() {
      try {
        playChime();
      } catch (error) {
        console.error("[study-mode] chime failed", error);
      }
    },
  };
}

async function desktopNotify(title: string, body: string): Promise<void> {
  if (typeof Notification === "undefined") return;
  try {
    let permission = Notification.permission;
    if (permission === "default") permission = await Notification.requestPermission();
    if (permission !== "granted") return;
    new Notification(title, { body });
  } catch (error) {
    console.error("[study-mode] desktop notification failed", error);
  }
}
