# HiddenFind

HiddenFind is a small Chrome extension that finds text Chrome Ctrl+F can miss because it is inside collapsed or hidden page content. It searches the active page after an explicit user action, safely reveals a selected hidden result, scrolls to it, highlights it, and can restore its own changes.

> HiddenFind can search hidden/collapsed text already present in the page DOM. It cannot search content the website has not loaded yet.

## Development

Requirements:

- Node.js 24.15 or newer
- npm 11 or newer
- Google Chrome 120 or newer for the extension

```bash
npm install
npm run check
npm run build
```

Useful individual commands:

```bash
npm run typecheck
npm run test
npm run test:watch
npm run clean
```

`npm run build` creates a production-only `dist/` directory containing the Manifest V3 extension.

## Load unpacked

1. Run `npm install` and `npm run build`.
2. Open Chrome's Extensions page.
3. Enable **Developer mode**.
4. Choose **Load unpacked**.
5. Select this project's `dist/` directory.
6. Pin HiddenFind to the toolbar.
7. Open `tests/fixtures/manual-fixture.html` or a supported webpage.
8. Click HiddenFind and search for `hf-details-bravo`.

For a local fixture, Chrome may require enabling **Allow access to file URLs** for HiddenFind on its extension details page.

## How it works

HiddenFind uses a user-triggered `activeTab` grant to inject its local search runtime and highlight stylesheet. The runtime walks eligible text nodes in the document and open shadow roots, classifies only textual matches, and reveals the selected hidden result with reversible property-level mutations. It never clicks a webpage control to reveal content.

Supported P0 hidden states:

- closed `<details>` content;
- the `hidden` attribute;
- `aria-hidden="true"`;
- safe `aria-expanded="false"` state and `aria-controls` relationships;
- `display: none`;
- `visibility: hidden` or `collapse`;
- `content-visibility: hidden`;
- supported states inside open shadow roots.

Previous and Next cycle through hidden matches only. Restore removes the current highlight and reverses only mutations made by HiddenFind. Closing the popup does not restore the page; reopening it recovers the in-page search session.

## Permissions

HiddenFind requests only:

- `activeTab`: temporary access to the current tab after the user invokes the extension;
- `scripting`: injects HiddenFind's packaged search/reveal JavaScript and highlight CSS into that active tab.

There are no host permissions, permanent content scripts, background service worker, `tabs`, `history`, `cookies`, or `webRequest` permissions.

## Testing

Automated Vitest/jsdom tests cover search, Unicode offset mapping (including context-sensitive case folding), open shadow roots, composed ancestor traversal, hidden-state classification, controller labels, controller indexing, mutation preservation, reverse restoration, transaction rollback, production reveal verification, Highlight fallback, navigation serialization, stale nodes, message validation, Chrome injection errors, popup error recovery, and popup rendering.

Run all automated gates:

```bash
npm run check
```

### Manual Chrome acceptance checklist

- [ ] Search `hf-details-bravo`: Advanced settings opens, centers, highlights, and Restore closes it.
- [ ] Search `hf-hidden-charlie`: the `hidden` element appears and Restore reinstates the attribute.
- [ ] Search `hf-display-echo`: only `display` is temporarily overridden and exactly restored.
- [ ] Search `hf-nested-india`: both closed details and hidden inner container reveal and restore.
- [ ] Search `hf-visible-alpha`: one visible match is reported and the page is unchanged.
- [ ] Search `hf-does-not-exist`: no result is reported and the page is unchanged.
- [ ] Search `hf-multiple-juliet`: Previous/Next wrap across three results without duplicate mutations.
- [ ] Open HiddenFind on a browser-owned page: a friendly unsupported-page message appears.
- [ ] Search `hf-shadow-golf`: the open shadow-root details reveals, scrolls, and highlights.
- [ ] Search `hf-dialog-hotel`: the closed dialog remains closed and the popup reports it cannot safely reveal the container.
- [ ] Search `hf-menu-safety-sierra`: the hidden tokenized application menu remains hidden and the popup reports it cannot safely reveal the container.
- [ ] Search `hf-unicode-offset`: the hidden Unicode result reveals and highlights the intended text after `Aİ`.
- [ ] Search `ΟΣ`: the hidden Greek result is found, revealed, highlighted, and restored.
- [ ] Search `hf-summary-shadow-victor`: it is counted as visible and its closed details container stays closed.
- [ ] Search `hf-svg-whiskey`: the hidden HTML wrapper around SVG text reveals and Restore hides it again.
- [ ] Search `hf-limit-kilo`: results stop at 200 and the popup reports `200+`.
- [ ] Search `hf-char-cap-tango`: no match is revealed and the popup reports that the page is large and results may be incomplete.
- [ ] Search `x`: the exact text-budget node stops at 200 matches without a noticeable memory spike.
- [ ] Reopen the popup after a search: the query, counts, current result, and Restore state return.

## Known limitations

1. Only text already loaded into the current page DOM is searchable.
2. Virtualized or unmounted rows are not searchable.
3. HiddenFind does not click “Load more” or arbitrary controls.
4. Cross-origin iframe content is not searched.
5. Closed shadow roots are not searched.
6. PDF viewers and browser-internal pages are unsupported.
7. A phrase split across multiple text nodes may not match.
8. Application-specific states are skipped when HiddenFind cannot reveal them safely.
9. `opacity: 0`, zero-size layouts, clipping, transforms, and offscreen positioning are not generically overridden.
10. A dynamic application can remove or change a stored result after a search; HiddenFind then asks the user to search again.
11. Search occurrences are capped at 200, text nodes at 100,000, and indexed text at 5,000,000 characters.
12. Basic case folding uses JavaScript `toLowerCase()` rather than locale-aware collation.

See [PRIVACY.md](PRIVACY.md) for the privacy policy and [STORE_LISTING.md](STORE_LISTING.md) for draft store copy.
