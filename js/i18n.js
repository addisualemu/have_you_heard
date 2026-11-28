// Internationalization: every visible string lives in locales/<code>.json.
// To add a language: add it to locales/languages.json and create locales/<code>.json.
// Missing keys automatically fall back to the default language.
window.I18N = (() => {
  const STORAGE_KEY = "hyh-lang";
  let registry = { default: "en", languages: [] };
  let fallback = {};
  let dict = {};
  let current = "en";
  const cache = {};

  const fetchJSON = (url) =>
    fetch(url).then((r) => { if (!r.ok) throw new Error(url + " " + r.status); return r.json(); });

  const load = (code) => cache[code] || (cache[code] = fetchJSON(`locales/${code}.json`));

  const lookup = (obj, path) =>
    path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);

  const known = (code) => registry.languages.some((l) => l.code === code);

  function pickInitial() {
    const fromUrl = new URLSearchParams(location.search).get("lang");
    if (fromUrl && known(fromUrl)) return fromUrl;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && known(saved)) return saved;
    } catch (_) {}
    for (const pref of navigator.languages || [navigator.language || ""]) {
      const base = String(pref).toLowerCase().split("-")[0];
      if (known(base)) return base;
    }
    return registry.default;
  }

  async function setLang(code) {
    if (!known(code)) code = registry.default;
    try {
      dict = code === registry.default ? fallback : await load(code);
    } catch (e) {
      console.warn("Could not load language", code, e);
      dict = fallback;
      code = registry.default;
    }
    current = code;
    try { localStorage.setItem(STORAGE_KEY, code); } catch (_) {}
    const meta = registry.languages.find((l) => l.code === code) || {};
    document.documentElement.lang = code;
    document.documentElement.dir = meta.dir || "ltr";
  }

  async function init() {
    registry = await fetchJSON("locales/languages.json");
    fallback = await load(registry.default);
    await setLang(pickInitial());
  }

  // t("ui.back") or t("ui.step", { n: 2 }) — returns strings, arrays or objects.
  function t(path, vars) {
    let v = lookup(dict, path);
    if (v === undefined) v = lookup(fallback, path);
    if (v === undefined) return "";
    if (typeof v === "string" && vars) {
      v = v.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
    }
    return v;
  }

  return {
    init, setLang, t,
    get current() { return current; },
    get languages() { return registry.languages; },
  };
})();
