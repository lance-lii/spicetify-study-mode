import type { KeyValueStore } from "../storage/memory.js";

/** Prefer Spicetify.LocalStorage, then the page localStorage if the wrapper is missing. */
export function createSpicetifyStore(): KeyValueStore {
  return {
    get(key) {
      try {
        if (Spicetify?.LocalStorage) return Spicetify.LocalStorage.get(key);
      } catch (error) {
        console.error("[study-mode] local storage read failed", error);
      }
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        if (Spicetify?.LocalStorage) {
          Spicetify.LocalStorage.set(key, value);
          return;
        }
      } catch (error) {
        console.error("[study-mode] local storage write failed", error);
      }
      try {
        window.localStorage.setItem(key, value);
      } catch (error) {
        console.error("[study-mode] local storage write failed", error);
      }
    },
    remove(key) {
      try {
        if (Spicetify?.LocalStorage) {
          Spicetify.LocalStorage.remove(key);
          return;
        }
      } catch (error) {
        console.error("[study-mode] local storage remove failed", error);
      }
      try {
        window.localStorage.removeItem(key);
      } catch (error) {
        console.error("[study-mode] local storage remove failed", error);
      }
    },
  };
}
