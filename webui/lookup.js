// Dictionaries map { namespace: { english: translation } }; the namespace is "core" or a plugin name.
// Keys may hold {name} placeholders to match text built at runtime: "Project: {name}".
export const SOURCE = "en";
export const LANGUAGES = ["it"]; // each has webui/languages/<code>/core.js and plugins.js

const LETTER = /\p{L}/u;
const PLACEHOLDER = /\{(\w+)\}/g;
const patternCache = new WeakMap(); // dictionary -> [[regex, names, translation]]

/** The language to show for a setting; "auto" follows the browser, trying pt-BR before pt. */
export function resolveLanguage(setting, preferred) {
  const wanted = setting === "auto" ? preferred.flatMap((tag) => [tag, tag.split("-")[0]]) : [setting];
  return wanted.find((code) => code === SOURCE || LANGUAGES.includes(code)) ?? SOURCE;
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
