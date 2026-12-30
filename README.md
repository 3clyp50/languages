# Languages

Use Agent Zero in your own language. Choose from 42 translations, or add another one.

![The Agent Zero welcome screen in Italian](screenshots/welcome.webp)

It needs Agent Zero 3.2 or later.

## Choose your language

Agent Zero stays in English until you pick another language.

1. Open **Settings → Agent Settings → Locale**.
2. Under **Interface language**, choose a language, or **Automatic (browser)** to follow your browser.
3. Select **Save**. The interface changes right away, with no reload.

The choice applies to everyone who uses this Agent Zero. To go back, choose **English** or turn the plugin off and reload the page.

## Choose the agent's language

The agent usually answers in the language you write in. To make it stick to one, choose it under **Agent language** in the same place and select **Save**.

This adds one line to the agent's instructions: "Talk with the user in Italiano, unless they ask for another language." With **Default**, nothing is added.

## Languages

Arabic, Bulgarian, Catalan, Chinese (Simplified and Traditional), Croatian, Czech, Danish, Dutch, Estonian, Filipino, Finnish, French, German, Greek, Hebrew, Hindi, Hungarian, Icelandic, Indonesian, Italian, Japanese, Korean, Latvian, Lithuanian, Malay, Norwegian Bokmål, Persian, Polish, Portuguese (Brazil and Portugal), Romanian, Russian, Serbian (Latin), Slovak, Slovenian, Spanish, Swedish, Thai, Turkish, Ukrainian and Vietnamese.

In Arabic, Hebrew and Persian the whole page reads from right to left. Code stays left to right.

| Chinese | Arabic |
| --- | --- |
| ![The welcome screen in Simplified Chinese](screenshots/welcome-chinese.webp) | ![The welcome screen in Arabic, reading from right to left](screenshots/welcome-arabic.webp) |

The translations were written with AI, and most have not been checked by a native speaker yet. If a word reads wrong in your language, please open an issue or a pull request.

## What changes and what doesn't

Menus, buttons, settings, notifications and the bundled plugins are translated. Your messages, the agent's replies, code, file names, and the names of your chats and projects stay exactly as they are.

Some text stays in English: names such as Plugin Hub, dates and times, the sign-in page, other community plugins, and anything Agent Zero has added or reworded since the last update of this plugin.

The interface language doesn't change how the agent talks. That is the **Agent language** setting.

## Add a language

You need the language's code, such as `eu` for Basque, and three files.

1. Copy `webui/languages/it` to a folder with your code, for example `webui/languages/eu`.
2. Translate the text on the right of each line in the three files. `core.js` is Agent Zero itself, and the other two are its plugins, split by name. The English text on the left must not change.
3. Keep words in braces, such as `{name}`, as they are. Agent Zero fills them in.
4. Leave out a line to keep it in English.
5. Add your code and the language's own name to `LANGUAGES` in `webui/lookup.js`. Add the code to `RTL` too if the language reads from right to left.

Then check your work from the plugin's folder:

```bash
node --test tests/test_lookup.mjs
```

```bash
python3 scripts/keys.py eu
```

The first command catches empty lines and lost placeholders. The second lists the text that has no translation yet, and the lines whose English text no longer exists. If the plugin is not inside an Agent Zero folder, add the path to one at the end.

Restart Agent Zero to see changes to the files. Keep each file under 256 KB, so browsers can store it.

## How it works

The plugin watches the page and swaps English text for its translation as it appears, so Agent Zero and other plugins need no changes. It has no dependencies, sends nothing to outside services, and downloads language files only when you use a language other than English.

## License

[MIT](LICENSE)
