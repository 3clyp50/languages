import { callJsonApi } from "/js/api.js";
import { toastFrontendError } from "/components/notifications/notification-store.js";
import { store as settings } from "/components/settings/settings-store.js";
import { FILES, RTL, SOURCE, lookup, resolveLanguage } from "./lookup.js";

const PLUGIN = "languages";
const LOCALE_FIELDS = "/plugins/languages/webui/locale.html";
const ATTRS = ["title", "placeholder", "aria-label", "data-bs-original-title"];
const SKIP = [
  "script, style, code, pre, textarea, svg, x-icon, [contenteditable], [translate=no]",
  ".material-symbols-outlined, .material-icons-outlined",
  // user and agent content
  ".message-body, .message-text, .kvps-val, .process-step-detail-scroll, .file-title, .queue-item-text",
  ".cm-editor, .monaco-editor, .xterm",
  // names and text the user wrote: a file called images keeps its name
  '[x-text$=".name"]:not([x-text="rule.name"], [x-text="line.name"]), [x-text$=".path"], [x-text*="displayName("]',
  '[x-text*="roject.title"], [x-text*="roject?.title"], [x-text="chat.title"]',
  '[x-text*="content_full"], [x-text$="commit.message"], [x-text="row.message"]',
].join(", ");
const LETTER = /\p{L}/u;

const seen = new WeakMap(); // text node -> memo, element -> { attr: memo }; memo = { source, shown }
let language = SOURCE;
let dictionaries = {};

async function setLanguage(setting) {
  const next = resolveLanguage(setting, navigator.languages);
  const files = next === SOURCE ? [] : FILES;
  try {
    const parts = await Promise.all(files.map((file) => import(`./languages/${next}/${file}.js`)));
    dictionaries = Object.assign({}, ...parts.map((part) => part.default));
  } catch (error) {
    console.error(error);
    return toastFrontendError("Could not load the interface language", "Languages");
  }
  language = document.documentElement.lang = next;
  document.documentElement.dir = RTL.includes(next) ? "rtl" : "ltr";
  translateTree(document.body); // also restores English
}

async function applySavedLanguage() {
  const result = await callJsonApi("plugins", { action: "get_config", plugin_name: PLUGIN });
  await setLanguage(result.data?.language);
}

// The nearest component or modal records the path it was loaded from; a plugin path names the namespace.
function namespaceOf(el) {
  const owner = el.closest("x-component[path], [data-modal-path]");
  const path = owner?.getAttribute("path") ?? owner?.dataset.modalPath ?? "";
  return path.match(/^\/?(?:usr\/)?plugins\/([^/]+)\//)?.[1] ?? "core";
}

// Translate one value, remembering its source so later passes and language switches start from English.
function render(memo, current, el, scope) {
  const source = memo && current === memo.shown ? memo.source : current;
  if (!LETTER.test(source) || scope?.closest(SKIP)) return null;
  const key = source.trim().replace(/\s+/g, " ");
  const out = lookup(dictionaries, key, namespaceOf(el));
  return { source, shown: out === key ? source : source.replace(source.trim(), () => out) };
}

function translateText(node) {
  const memo = node.parentElement && render(seen.get(node), node.data, node.parentElement, node.parentElement);
  if (!memo) return;
  seen.set(node, memo);
  if (node.data !== memo.shown) node.data = memo.shown;
}

function translateAttr(el, name) {
  const value = el.getAttribute(name);
  if (value === null) return;
  const memos = seen.get(el) ?? {};
  // Bootstrap moves title aside: keep its English source
  const known = memos[name] ?? (name === "data-bs-original-title" ? memos.title : undefined);
  // a skipped element's own attributes still translate (a textarea placeholder), its content does not
  const memo = render(known, value, el, el.parentElement);
  if (!memo) return;
  memos[name] = memo;
  seen.set(el, memos);
  if (value !== memo.shown) el.setAttribute(name, memo.shown);
}

// content of a skipped element is never visited, so a streamed reply costs one check per change
const visit = {
  acceptNode: (node) => (node.parentElement?.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
};

function translateTree(root) {
  if (root.parentElement?.closest(SKIP)) return;
  if (root.nodeType === Node.TEXT_NODE) return translateText(root);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, visit);
  for (let node = root; node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) translateText(node);
    else for (const name of ATTRS) translateAttr(node, name);
  }
}

// Settings → Locale has no slot for plugins: add the language fields when the section appears.
function addLocaleFields() {
  const section = document.getElementById("section-locale");
  if (!section || section.querySelector(`x-component[path="${LOCALE_FIELDS}"]`)) return;
  const fields = document.createElement("x-component");
  fields.setAttribute("path", LOCALE_FIELDS);
  section.append(fields);
}

// Every text node and attribute, however it was rendered: markup, x-text, toasts, DOM built in JS.
const observer = new MutationObserver((records) => {
  addLocaleFields();
  if (language === SOURCE) return;
  for (const record of records) {
    if (record.type === "childList") record.addedNodes.forEach(translateTree);
    else if (record.type === "characterData") translateText(record.target);
    else translateAttr(record.target, record.attributeName);
  }
});

// The settings search compares English names: let it find the translated ones too.
function translateSettingsSearch() {
  const english = settings.getNavSearchText;
  if (english) settings.getNavSearchText = (item) => `${english(item)} ${lookup(dictionaries, item.label, "core").toLowerCase()}`;
}

export async function start() {
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRS,
  });
  window.addEventListener("plugin-config-saved", (event) => {
    if (event.detail?.pluginName === PLUGIN) applySavedLanguage();
  });
  translateSettingsSearch();
  await applySavedLanguage();
}
