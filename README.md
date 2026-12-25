# Vocab Tracker (Chrome extension)

Collects the words you look up on Google and turns them into flashcards automatically.
Search `ubiquitous meaning` from the address bar or google.com, and the word is saved with its definition.

![Popup: words you looked up, saved automatically](store/screenshot-1-popup.png)

| Full-page view | Flashcard review |
|---|---|
| ![Full-page view with definitions grouped by part of speech and synonyms](store/screenshot-2-full-view.png) | ![Flashcard review with keyboard shortcuts](store/screenshot-3-review.png) |

## What it detects

`<word> meaning`, `<word> meaning in <language>`, `<word> definition`, `<word> word meaning`,
`meaning of <word>`, `what is the meaning of <word>`, `define <word>`, `define: <word>`, `what does <word> mean`.
Terms can be 1–3 words (e.g. `carpe diem meaning`). Generic queries like `meaning of life` are ignored.

Looking up a word again bumps its count and moves it back to *Learning*.

You can also add a word directly: type it into **Add a word** in the popup or the full view and press <kbd>Enter</kbd>. Its definition is fetched the same way.

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select this folder.

## Use

- Toolbar badge = number of words still being learned.
- **Popup**: compact list with each word's first definition. Click a word to expand it, and click **↗** to open the full view.
- **Full view** (opens in a tab): word list plus a detail pane showing every definition grouped by part of speech, with examples, synonyms and lookup history. Use ↑/↓ to move between words.
- **Review**: flashcards, most-looked-up words first. In the full view, <kbd>Space</kbd> flips, <kbd>1</kbd> = again, <kbd>2</kbd> = I know it, <kbd>P</kbd> = hear it.
- **Spelling** (full view): go through your words filling in missing letters, with the definition as the clue. <kbd>Enter</kbd> checks, then moves on. Misspelled words come back once at the end, and a summary shows your first-try score.
- **Your notes**: add your own example sentences or memory tricks to any word in the full view. They save as you type and show on the back of that word's flashcards (and in the CSV export).
- **Pronunciation**: 🔊 reads a word aloud and 🐢 reads it slowly, wherever its pronunciation is shown.
- **Flashcard pop-ups**: every 30 minutes a random word pops up in a small card window. Mostly words you're still learning (each is at least 4× as likely as a known word, and known words get at most 1 in 5 cards), with the occasional known word as a refresher. About 40% of cards are spelling cards: you see the definition and fill in the missing letters. In **⚙ Settings** you can change the interval, switch to "only when I'm idle" (no keyboard/mouse input for a few minutes), or turn it off. Cards are skipped while a tab is playing sound, a window is fullscreen or the screen is locked.
- **Export CSV**: downloads a `front,back` file with every word and its definitions.

Definitions come from the free [Dictionary API](https://dictionaryapi.dev). Everything is stored locally in `chrome.storage.local`.

## Tests

```
npm test
```

## Privacy

Your word list stays in your browser. Only the looked-up word is sent to dictionaryapi.dev to fetch its definition. See [PRIVACY.md](PRIVACY.md).

## Publishing

`npm run package` builds `dist/vocab-tracker-<version>.zip` for the Chrome Web Store. Bump `version` in `manifest.json` before each upload.
Listing text, permission justifications and store images are in [`store/`](store/listing.md).

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for how to get set up and the contribution terms.

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md). You're free to use, study, modify and share this code for personal, educational, research or other **noncommercial** purposes. **Commercial use is not permitted**: you may not sell it, include it in a paid product or service, or use it for a business's commercial benefit without separate permission from the author. To ask about commercial use, [open an issue](https://github.com/s-4-m-a-n/auto-flash-card-creator/issues).

Copies you share must include the license terms and the `Required Notice` line at the top of [LICENSE.md](LICENSE.md).
