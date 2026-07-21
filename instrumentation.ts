export async function register() {
  // Node.js v25+ provides a broken localStorage global when --localstorage-file
  // flag is passed without a valid path. Patch it to avoid crashes in SSR.
  if (typeof localStorage !== "undefined" && typeof localStorage.getItem !== "function") {
    const store: Record<string, string> = {};
    (globalThis as any).localStorage = {
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, value: string) => { store[key] = value; },
      removeItem: (key: string) => { delete store[key]; },
      clear: () => { Object.keys(store).forEach(k => delete store[k]); },
      get length() { return Object.keys(store).length; },
      key: (i: number) => Object.keys(store)[i] ?? null,
    };
  }
}
