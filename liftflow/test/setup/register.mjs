// Preloaded by `npm test` (node --import). Registers the module hooks and installs a minimal
// browser environment: the libs check `typeof window` and read localStorage at call time.
import { register } from "node:module";

register("./hooks.mjs", import.meta.url);

class MemoryStorage {
  #data = new Map();
  get length() {
    return this.#data.size;
  }
  key(index) {
    return [...this.#data.keys()][index] ?? null;
  }
  getItem(key) {
    return this.#data.has(String(key)) ? this.#data.get(String(key)) : null;
  }
  setItem(key, value) {
    this.#data.set(String(key), String(value));
  }
  removeItem(key) {
    this.#data.delete(String(key));
  }
  clear() {
    this.#data.clear();
  }
}

globalThis.localStorage = new MemoryStorage();
globalThis.window = globalThis;
