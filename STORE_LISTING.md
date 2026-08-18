# HiddenFind — Chrome Web Store Draft

## Name

HiddenFind

Re-check store-name and trademark availability before public launch.

## Short description

Find hidden and collapsed text that Chrome Ctrl+F misses.

## Long description

Ctrl+F says 0 results, but you know the text is somewhere on the page?

HiddenFind searches text inside collapsed and hidden page sections that are already present in the page DOM. When it finds a hidden match, it safely reveals the relevant section, scrolls to the text, and highlights it.

Useful for:

- closed details and FAQ sections;
- collapsed documentation;
- hidden panels and tabs;
- technical dashboards;
- long developer pages.

HiddenFind runs locally in your browser. No account. No AI. No analytics. No server.

Important: HiddenFind cannot search content that a website has not loaded into the page, such as unloaded virtual-list rows or content behind “Load more.” It does not search cross-origin frames, closed shadow roots, PDFs, or browser-internal pages, and it prioritizes safety over forcibly opening every application-specific component.

## Single-purpose statement

HiddenFind's single purpose is to find text inside hidden or collapsed content on the active webpage and reveal the matching content for the user.

## Permission justification

### activeTab

Used only after the user invokes HiddenFind so the extension can read and reveal matching content on the current page.

### scripting

Used to inject HiddenFind's packaged local search/reveal code and highlight CSS into the active page after user action.

## Privacy summary

Page text and search queries are processed locally. HiddenFind has no account, AI, analytics, telemetry, advertising, backend, or external data transmission.

## Screenshot concept

Headline: **Find What Ctrl+F Misses**

Secondary line: **Search collapsed and hidden page content.**

Show a split scene:

- Before: Chrome Ctrl+F searches “authentication timeout” and shows `0 / 0`.
- After: HiddenFind shows `✓ 1 hidden match`, `Inside: Advanced settings`, with the revealed phrase highlighted on the page.
