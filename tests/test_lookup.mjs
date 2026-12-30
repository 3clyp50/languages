import assert from "node:assert/strict";
import test from "node:test";
import { FILES, LANGUAGES, lookup, resolveLanguage } from "../webui/lookup.js";

test("a missing or unknown setting stays in English, auto follows the browser", () => {
  assert.equal(resolveLanguage(undefined, ["it"]), "en");
  assert.equal(resolveLanguage("xx", ["it"]), "en");
  assert.equal(resolveLanguage("it", ["en"]), "it");
  assert.equal(resolveLanguage("auto", ["it-CH", "en"]), "it");
  assert.equal(resolveLanguage("auto", ["en-US", "it"]), "en");
  assert.equal(resolveLanguage("auto", ["xx"]), "en");
  assert.equal(resolveLanguage("auto", ["xx", "it"]), "it");
});

test("auto finds the closest region and script", () => {
  const expected = {
    zh: "zh-CN", "zh-SG": "zh-CN", "zh-Hans-HK": "zh-CN", "zh-TW": "zh-TW", "zh-HK": "zh-TW", "zh-Hant": "zh-TW",
    pt: "pt-BR", "pt-BR": "pt-BR", "pt-PT": "pt-PT", "pt-AO": "pt-PT", no: "nb", "nn-NO": "nb", iw: "he", tl: "fil", sr: "sr-Latn", "es-419": "es",
  };
  for (const [tag, code] of Object.entries(expected)) assert.equal(resolveLanguage("auto", [tag, "en"]), code, tag);
});

test("lookup goes from the plugin to core to English and fills placeholders", () => {
  const dictionaries = {
    core: { Save: "Salva", Open: "Apri", "Project: {name}": "Progetto: {name}" },
    _x: { Open: "Aperto", Teleported: "Spostato", "{n} files": "{n} documenti" },
  };
  assert.equal(lookup(dictionaries, "Open", "_x"), "Aperto");
  assert.equal(lookup(dictionaries, "Open", "core"), "Apri");
  assert.equal(lookup(dictionaries, "Save", "_x"), "Salva");
  assert.equal(lookup(dictionaries, "Teleported", "core"), "Spostato");
  assert.equal(lookup(dictionaries, "Project: $& (a.b)", "_x"), "Progetto: $& (a.b)");
  assert.equal(lookup(dictionaries, "3 files", "_x"), "3 documenti");
  assert.equal(lookup(dictionaries, "Fix file upload bug", "_x"), "Fix file upload bug");
  assert.equal(lookup(dictionaries, "constructor", "core"), "constructor");
  assert.equal(lookup({}, "Save", "core"), "Save");
});

test("a key with one literal word does not catch whole sentences", () => {
  const core = { "{n} of {total}": "{n} di {total}", "{size} available": "{size} disponibili", "Select {name}": "Seleziona {name}", "Error: {error}": "Errore: {error}" };
  const translate = (text) => lookup({ core }, text, "core");
  assert.equal(translate("3 of 4"), "3 di 4");
  assert.equal(translate("3.2 GB available"), "3.2 GB disponibili");
  assert.equal(translate("Select main"), "Seleziona main");
  assert.equal(translate("Error: no such file"), "Errore: no such file");
  for (const text of ["A list of tools", "Not available", "3. Pick one of these", "Select a file from the list"]) assert.equal(translate(text), text);
});

test("every translation is filled in and keeps its placeholders", async () => {
  const placeholders = (text) => [...new Set(text.match(/\{\w+\}/g))].sort().join();
  for (const language of Object.keys(LANGUAGES)) {
    for (const file of FILES) {
      const { default: dictionaries } = await import(`../webui/languages/${language}/${file}.js`);
      for (const [ns, dictionary] of Object.entries(dictionaries)) {
        for (const [key, value] of Object.entries(dictionary)) {
          assert.ok(typeof value === "string" && value.trim(), `${language} ${ns}: ${key}`);
          assert.equal(placeholders(value), placeholders(key), `${language} ${ns}: ${key}`);
        }
      }
    }
  }
});

test("dictionaries stay small enough for the service worker to cache", async () => {
  const { statSync } = await import("node:fs");
  for (const language of Object.keys(LANGUAGES)) {
    for (const file of FILES) {
      const { size } = statSync(new URL(`../webui/languages/${language}/${file}.js`, import.meta.url));
      assert.ok(size <= 256 * 1024, `${language}/${file}.js is ${size} bytes`);
    }
  }
});
