# Interface Language

Use Agent Zero in your own language. Italian is included, and you can add others.

![The Agent Zero welcome screen in Italian](screenshots/welcome.webp)

## Choose your language

Agent Zero stays in English until you pick another language.

1. Open **Settings → Agent** and find **Interface Language** in the plugin list.
2. Choose a language, or **Automatic (browser)** to follow your browser.
3. Select **Save**. The interface changes right away, with no reload.

The choice applies to everyone who uses this Agent Zero. To go back, choose **English** or turn the plugin off and reload the page.

## What changes and what doesn't

Menus, buttons, settings, notifications and the bundled plugins are translated. Your messages, the agent's replies, code, file names, and the names of your chats and projects stay exactly as they are.

Some text stays in English: names such as Plugin Hub, dates and times, the sign-in page, other community plugins, and anything Agent Zero has added or reworded since the last update of this plugin.

This only changes the interface. The agent already answers in the language you write in.

## Add a language

You need the language's code, such as `fr` or `pt-BR`, and two files.

1. Copy `webui/languages/it` to a folder with your code, for example `webui/languages/fr`.
2. Translate the text on the right of each line in `core.js` and `plugins.js`. The English text on the left must not change.
3. Keep words in braces, such as `{name}`, as they are. Agent Zero fills them in.
4. Leave out a line to keep it in English.
5. Add your code to `LANGUAGES` in `webui/lookup.js`.

Then check your work from the plugin's folder:

```bash
node --test tests/test_lookup.mjs
```

```bash
python3 scripts/keys.py fr
```

The first command catches empty lines and lost placeholders. The second lists the text that has no translation yet, and the lines whose English text no longer exists. If the plugin is not inside an Agent Zero folder, add the path to one at the end.

Restart Agent Zero to see changes to the files. Keep each file under 256 KB, so browsers can store it.

## How it works

The plugin watches the page and swaps English text for its translation as it appears, so Agent Zero and other plugins need no changes. It has no dependencies, sends nothing to outside services, and downloads language files only when you use a language other than English.

## License

[MIT](LICENSE)
