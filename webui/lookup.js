// Dictionaries map { namespace: { english: translation } }; the namespace is "core" or a plugin name.
// Keys may hold {name} placeholders to match text built at runtime: "Project: {name}".
export const SOURCE = "en";
// Each has a folder in webui/languages. pt-PT comes before pt-BR to also serve the Portuguese of Africa and Asia.
export const LANGUAGES = {
  ar: "العربية",
  bg: "Български",
  ca: "Català",
  cs: "Čeština",
  da: "Dansk",
  de: "Deutsch",
  el: "Ελληνικά",
  es: "Español",
  et: "Eesti",
  fa: "فارسی",
  fi: "Suomi",
  fil: "Filipino",
  fr: "Français",
  he: "עברית",
  hi: "हिन्दी",
  hr: "Hrvatski",
  hu: "Magyar",
  id: "Bahasa Indonesia",
  is: "Íslenska",
  it: "Italiano",
  ja: "日本語",
  ko: "한국어",
  lt: "Lietuvių",
  lv: "Latviešu",
  ms: "Bahasa Melayu",
  nb: "Norsk bokmål",
  nl: "Nederlands",
  pl: "Polski",
  "pt-PT": "Português (Portugal)",
  "pt-BR": "Português (Brasil)",
  ro: "Română",
  ru: "Русский",
  sk: "Slovenčina",
  sl: "Slovenščina",
  "sr-Latn": "Srpski (latinica)",
  sv: "Svenska",
  th: "ไทย",
  tr: "Türkçe",
  uk: "Українська",
  vi: "Tiếng Việt",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文（台灣）",
};
export const FILES = ["core", "plugins-a-m", "plugins-n-z"]; // kept apart so that browsers can cache each one
export const RTL = ["ar", "fa", "he"];

const LETTER = /\p{L}/u;
const PLACEHOLDER = /\{(\w+)\}/g;
const patternCache = new WeakMap(); // dictionary -> [[regex, names, translation]]

// The closest language to a browser tag: same region, then same script (zh-HK reads zh-TW), then the language alone.
function closest(tag) {
  const wanted = new Intl.Locale(tag.replace(/^(no|nn)\b/, "nb")).maximize();
  const same = [SOURCE, ...Object.keys(LANGUAGES)]
    .map((code) => ({ code, locale: new Intl.Locale(code).maximize() }))
    .filter(({ locale }) => locale.language === wanted.language);
  const match =
    same.find(({ locale }) => locale.script === wanted.script && locale.region === wanted.region) ??
    same.find(({ locale }) => locale.script === wanted.script) ??
    same[0];
  return match?.code;
}

/** The language to show for a setting; "auto" follows the browser's list of preferred languages. */
export function resolveLanguage(setting, preferred) {
  if (setting === "auto") return preferred.map(closest).find(Boolean) ?? SOURCE;
  return Object.hasOwn(LANGUAGES, setting) ? setting : SOURCE;
}

// One literal word is not enough to recognise a sentence: "{n} of {total}" must not catch "a list of tools".
// Such a key only takes numbers and sizes when it opens with a placeholder, and single words otherwise.
function valuePattern(key) {
  const words = key.replace(PLACEHOLDER, " ").match(/\p{L}+/gu).length;
  if (words > 1 || key.includes(":")) return "(.+?)";
  return key.startsWith("{") ? "(\\d\\S*(?: [KMGT]?i?B)?)" : "(\\S+)";
}

function patterns(dictionary) {
  if (!patternCache.has(dictionary)) {
    const list = [];
    for (const [key, translation] of Object.entries(dictionary)) {
      const names = [...key.matchAll(PLACEHOLDER)].map((match) => match[1]);
      if (!names.length || !LETTER.test(key.replace(PLACEHOLDER, ""))) continue;
      const value = valuePattern(key);
      const body = key
        .split(PLACEHOLDER)
        .map((part, i) => (i % 2 ? value : part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
        .join("");
      list.push([new RegExp(`^${body}$`, "s"), names, translation]);
    }
    patternCache.set(dictionary, list);
  }
  return patternCache.get(dictionary);
}

/** Translate whitespace-collapsed English text: its plugin, then core, then the text itself. */
export function lookup(dictionaries, key, ns) {
  for (const dictionary of new Set([dictionaries[ns], dictionaries.core])) {
    if (!dictionary) continue;
    if (Object.hasOwn(dictionary, key)) return dictionary[key];
    for (const [regex, names, translation] of patterns(dictionary)) {
      const match = key.match(regex);
      if (match) return translation.replace(PLACEHOLDER, (all, name) => match[names.indexOf(name) + 1] ?? all);
    }
  }
  // teleported or shared markup can leave its plugin's subtree: any dictionary may know it
  return Object.values(dictionaries).find((dictionary) => Object.hasOwn(dictionary, key))?.[key] ?? key;
}
