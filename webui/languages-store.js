import { createStore } from "/js/AlpineStore.js";
import { callJsonApi } from "/js/api.js";
import { toastFrontendError } from "/components/notifications/notification-store.js";

const PLUGIN = "languages";

// The fields in Settings → Locale: loaded with that section and saved by the Save button of the settings.
export const store = createStore("languages", {
  config: null,

  async load() {
    const result = await callJsonApi("plugins", { action: "get_config", plugin_name: PLUGIN });
    this.config = result.data;
  },

  async save() {
    if (!this.config) return;
    try {
      await callJsonApi("plugins", { action: "save_config", plugin_name: PLUGIN, settings: this.config });
      window.dispatchEvent(new CustomEvent("plugin-config-saved", { detail: { pluginName: PLUGIN } }));
    } catch (error) {
      console.error(error);
      toastFrontendError("Failed to save settings", "Languages");
    }
  },
});

document.addEventListener("settings-updated", () => store.save());
// saved from the plugin's own page while the settings are open behind it
window.addEventListener("plugin-config-saved", (event) => {
  if (event.detail?.pluginName === PLUGIN && store.config) store.load();
});
