# Contributing to Vocab Tracker

Thanks for helping out! Bug reports, ideas and pull requests are all welcome.

## Reporting bugs and ideas

[Open an issue](https://github.com/s-4-m-a-n/auto-flash-card-creator/issues) with:

- what you did, what you expected, and what happened instead
- your Chrome version (`chrome://version`)
- a screenshot if it's a visual problem

## Making a change

1. Fork the repo and create a branch for your change.
2. Load the folder as an unpacked extension (`chrome://extensions` → **Developer mode** → **Load unpacked**) and reload it after each edit.
3. Run the tests:

   ```
   npm test
   ```

4. Keep the style of the surrounding code: plain JavaScript modules, no build step, no new dependencies unless they're really needed.
5. If you add a permission or send any new data off the user's computer, update [PRIVACY.md](PRIVACY.md) and the permission justifications in [store/listing.md](store/listing.md).
6. Open a pull request describing what changed and why, and tick the contribution terms box in the template.

## Contribution terms

Vocab Tracker is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE.md). To keep the project's licensing clear, everyone who contributes agrees to the terms below. **By submitting a pull request, patch or other contribution, you agree that:**

1. **It's yours to give.** The contribution is your own original work, or you otherwise have the right to submit it under these terms. If your employer has rights to work you create, you have their permission to contribute it.
2. **It's shared under the project license.** Your contribution is licensed to everyone under the PolyForm Noncommercial License 1.0.0, the same as the rest of the project.
3. **The project owner may also use it under other terms.** You additionally grant the project owner, s-4-m-a-n, a perpetual, worldwide, non-exclusive, royalty-free, irrevocable license to use, copy, modify, distribute, sublicense and relicense your contribution under any terms, including commercial ones. This lets the owner offer the project under other licenses in the future (for example, a commercial license) without having to track down every contributor.
4. **You keep your copyright.** This is a license, not a transfer of ownership. You can still use your own contribution however you like.
5. **No warranty.** You provide the contribution "as is", without warranties of any kind.

If you don't agree to these terms, please don't submit a contribution. You're still welcome to open issues.
