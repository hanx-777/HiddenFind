# HiddenFind — Chrome Extension Product & Engineering Specification

> **Document type:** Product Requirement Document + Engineering Specification + Codex Execution Contract  
> **Working project name:** HiddenFind  
> **Target:** Chrome desktop extension, Manifest V3  
> **MVP version:** `0.1.0`  
> **Document version:** `1.0`  
> **Primary implementation language:** TypeScript  
> **Primary goal:** Build a complete, installable, testable Chrome extension that finds text hidden inside collapsed/hidden DOM content already present on the current page, reveals the matching content safely, scrolls to it, highlights it, and can restore the page to its previous state.

---

# 0. Instructions to Codex

This document is the **source of truth** for the MVP.

Implement the project described here as a complete repository. Do not reinterpret HiddenFind as a general search extension, AI search product, page summarizer, site crawler, or SaaS product.

## 0.1 Required Codex behavior

Codex MUST:

1. Implement every requirement marked **P0 / MUST**.
2. Keep the product narrow.
3. Prefer the simplest implementation that satisfies this specification.
4. Use **Manifest V3**.
5. Use **TypeScript** with strict type checking.
6. Avoid React, Vue, Svelte, Angular, Plasmo, WXT, or another runtime UI framework for the MVP.
7. Avoid any backend.
8. Avoid any network request.
9. Avoid analytics and telemetry.
10. Avoid remote code.
11. Avoid `eval`, `new Function`, remote script loading, remote CSS, remote fonts, and remote images.
12. Request only the permissions explicitly listed in this document.
13. Never request `<all_urls>` in the MVP.
14. Never automatically click arbitrary webpage buttons.
15. Never modify webpage content using `innerHTML`.
16. Make all reveal mutations reversible.
17. Run tests and type checking before considering implementation complete.
18. Produce an unpacked extension in `dist/`.
19. Leave the project in a state where a developer can run:

```bash
npm install
npm run check
npm run build
```

and then load `dist/` via Chrome → Extensions → Developer mode → Load unpacked.

## 0.2 Do not silently expand scope

Do NOT add any of the following to the MVP unless this specification explicitly requires it:

- AI
- semantic search
- regex search
- fuzzy search
- account system
- login
- cloud sync
- payments
- subscriptions
- team features
- history search
- cross-tab search
- PDF search
- OCR
- browser history access
- full-site crawling
- external APIs
- server
- database
- site-specific GitHub/Notion/Confluence adapters
- automatic “Load more” clicking
- arbitrary JavaScript execution
- page scraping sent to a server
- permanent access to all websites

If a tempting enhancement is not P0, place it in a TODO or roadmap note instead of implementing it.

## 0.3 Definition of complete

The MVP is complete only when:

- the extension builds,
- the extension can be loaded unpacked,
- the popup works,
- hidden text can be found in the P0 supported cases,
- the first hidden match is revealed and highlighted,
- Next / Previous work,
- Restore returns page state to the pre-HiddenFind state,
- unsupported pages show a friendly message,
- automated tests pass,
- `npm run check` succeeds,
- `README.md`, `PRIVACY.md`, and `STORE_LISTING.md` exist,
- no unexpected permissions or network behavior are present.

---

# 1. Product definition

## 1.1 One-sentence product

**HiddenFind finds text that Chrome Ctrl+F misses because the text is inside collapsed or hidden page content, then reveals the matching content and takes the user to it.**

Store-facing alternative:

> **Find What Ctrl+F Misses.**

More precise technical wording:

> **Search hidden and collapsed text already present in the current page DOM.**

That last sentence is especially important because the extension MUST NOT claim it can magically search content that the website has not loaded into the DOM.

---

# 2. Problem

Modern web pages frequently place text inside:

- closed `<details>` elements,
- accordions,
- collapsed panels,
- hidden tabs,
- `hidden` containers,
- `aria-hidden="true"` containers,
- `aria-expanded="false"` disclosure regions,
- CSS `display: none`,
- CSS `visibility: hidden`,
- CSS `content-visibility: hidden`,
- DOM sections hidden until user interaction.

A user can know that a phrase exists somewhere on the page but Chrome's native `Ctrl+F` may return no useful result because the relevant DOM content is not currently rendered as visible/findable page content.

Example:

```text
User searches:

authentication timeout

Chrome Ctrl+F:

0 / 0

HiddenFind:

1 hidden match
Inside: Advanced Settings

→ reveal
→ scroll
→ highlight
```

The extension exists to repair this very specific browser experience.

---

# 3. Core product promise

HiddenFind MUST do exactly this:

```text
User opens extension
        ↓
enters a text query
        ↓
HiddenFind searches current page DOM
        ↓
classifies matches as visible or hidden
        ↓
if hidden matches exist:
    safely reveal first hidden match
        ↓
scroll to match
        ↓
highlight match
        ↓
allow Previous / Next
        ↓
allow Restore
```

The core loop is:

> **Search → Reveal → Locate → Restore**

---

# 4. MVP target user

Primary users:

- developers reviewing GitHub-like pages,
- technical documentation readers,
- support engineers,
- QA engineers,
- researchers,
- heavy browser users,
- people using long web dashboards,
- people reading pages with FAQ/accordion sections.

The extension is not designed for users who want:

- Google-like web search,
- AI answers,
- website summarization,
- document management,
- form filling,
- browser history search.

---

# 5. Product principles

## 5.1 Single purpose

HiddenFind has one purpose:

> Find text hidden in collapsed/hidden content on the current page and reveal it.

Every feature must support that purpose.

## 5.2 Local-first

All page processing occurs locally inside Chrome.

MVP MUST have:

- no server,
- no API,
- no telemetry,
- no analytics,
- no data transmission,
- no account.

## 5.3 User-triggered only

HiddenFind runs only after the user invokes the extension and searches.

It MUST NOT continuously scan every site in the background.

## 5.4 Minimal permissions

MVP permissions:

```json
[
  "activeTab",
  "scripting"
]
```

No other Chrome permissions should be present unless implementation becomes impossible without one and the reason is documented.

In particular, MVP MUST NOT request:

```text
tabs
history
cookies
webRequest
downloads
bookmarks
storage
<all_urls>
```

`storage` is intentionally omitted from `0.1.0` because the MVP has no persisted settings.

## 5.5 Safe reveal

HiddenFind must prefer reversible DOM mutations over simulated user actions.

**MVP MUST NOT call `.click()` on arbitrary webpage controls.**

This is a hard safety rule.

The extension may modify semantic attributes and styles that control visibility, but every mutation must be tracked and restorable.

## 5.6 Honest capability boundary

HiddenFind only searches text **already present in the DOM or supported open shadow roots**.

It cannot find:

- server-side content not fetched yet,
- virtual-list rows that do not exist in the DOM,
- “Load more” content not loaded,
- pagination not opened,
- remote content in inaccessible cross-origin frames,
- PDF viewer content,
- browser internal pages.

Do not claim otherwise.

---

# 6. Platform target

## P0 / MUST

Target:

```text
Browser: Google Chrome desktop
Manifest: V3
Minimum Chrome version: 120
OS: macOS / Windows / Linux
```

Reason for Chrome 120 minimum:

- modern Manifest V3 environment,
- modern scripting support,
- CSS Custom Highlight API can be treated as available for the target,
- avoids spending MVP effort on old-browser fallbacks.

Chrome mobile is not a target.

Firefox and Edge are future work.

---

# 7. Primary user experience

## 7.1 Opening popup

User clicks the HiddenFind toolbar icon.

Popup opens.

Initial popup:

```text
┌──────────────────────────────────┐
│ HiddenFind                       │
│ Find what Ctrl+F misses          │
│                                  │
│ [ Search hidden text...       ]  │
│                                  │
│                [ Find ]          │
│                                  │
│ 100% local · Current page only   │
└──────────────────────────────────┘
```

Requirements:

- search field autofocuses,
- pressing Enter starts search,
- Find button starts search,
- query is trimmed,
- empty query does nothing and shows an inline validation message.

## 7.2 Search success: hidden matches

Example:

```text
┌──────────────────────────────────┐
│ HiddenFind                       │
│                                  │
│ [ authentication timeout      ]  │
│                                  │
│ ✓ 3 hidden matches               │
│ 2 visible matches                │
│                                  │
│ 1 of 3                           │
│ Inside: Advanced Settings        │
│ "...authentication timeout..."   │
│                                  │
│ [ ← Previous ] [ Next → ]        │
│ [ Restore page ]                 │
└──────────────────────────────────┘
```

Behavior:

1. search all eligible text nodes,
2. classify each matching occurrence,
3. if hidden matches exist:
   - select hidden match `0`,
   - reveal it,
   - scroll it into view,
   - highlight it as current,
   - show hidden/visible counts.

Navigation is through **hidden matches only** in the MVP.

Visible matches are counted for useful feedback but are not part of HiddenFind's Previous / Next navigation.

## 7.3 Search success: visible matches only

If query exists on the page but none are hidden:

```text
✓ 4 visible matches
No hidden matches found.

Chrome Ctrl+F should already be able to find these.
```

Do not mutate the page.

## 7.4 Search failure

If no match exists:

```text
No matches found in the current page DOM.
```

Secondary copy:

```text
HiddenFind can only search content that is already loaded on this page.
```

## 7.5 Unsupported page

Example:

```text
HiddenFind can't run on this page.

Chrome blocks extensions from injecting scripts into some browser pages,
extension pages, the Chrome Web Store, and some built-in viewers.
```

The popup must not crash.

## 7.6 Restore

When user presses **Restore page**:

- remove HiddenFind highlights,
- undo every DOM/style mutation made by HiddenFind for the current search session,
- restore mutations in reverse order,
- do not reload page,
- do not change user scroll position,
- keep the query visible in popup,
- set UI status to:

```text
Page restored.
```

After Restore, user may press Next/Previous again; HiddenFind can reveal the selected match again.

## 7.7 Popup closing

Closing the popup MUST NOT automatically restore the page.

Reason:

The user needs to click/read the revealed page content after the popup loses focus.

The content-script session remains in the page until:

- user restores,
- user runs another search,
- page navigates/reloads,
- tab is closed.

Navigation naturally destroys injected state, so restoration after navigation is unnecessary.

---

# 8. Search behavior

## 8.1 Search mode

MVP search is:

- substring search,
- case-insensitive,
- literal,
- no regex,
- no fuzzy matching,
- no stemming,
- no AI.

Pseudo behavior:

```ts
haystack.toLowerCase().includes(query.toLowerCase())
```

Do not use locale-dependent search logic in MVP.

## 8.2 Query rules

- trim leading/trailing whitespace,
- allow a one-character query,
- cap returned occurrences,
- do not normalize punctuation,
- do not strip accents,
- do not interpret regex metacharacters.

## 8.3 Result limit

Hard cap:

```text
MAX_MATCHES = 200
```

If more matches exist, stop collecting after 200 and return:

```text
200+ matches
```

This protects popup usability and performance.

## 8.4 Search scope

Search:

- normal document text nodes,
- hidden document text nodes,
- open shadow roots recursively.

Do not search:

- `SCRIPT`,
- `STYLE`,
- `NOSCRIPT`,
- `TEMPLATE`,
- extension-injected UI,
- browser UI,
- cross-origin frame documents,
- closed shadow roots in P0,
- form control `.value`,
- canvas pixels,
- image OCR,
- PDFs.

## 8.5 Form elements

MVP does not search:

- `<input value>`,
- `<textarea>` current value,
- `contenteditable` special editor model.

Text nodes inside ordinary contenteditable DOM may naturally be encountered, but HiddenFind must not add special editor support.

## 8.6 Cross-node queries

P0 does **not** need to match a query split across multiple text nodes.

Example not required:

```html
<span>authentica</span><strong>tion timeout</strong>
```

Searching `authentication timeout` may miss this in `0.1.0`.

Document this as a known limitation.

This constraint keeps the MVP implementation safe and simple.

---

# 9. DOM traversal

Create a dedicated search module.

Suggested API:

```ts
interface TextOccurrence {
  node: Text;
  startOffset: number;
  endOffset: number;
  text: string;
  context: string;
}
```

Suggested function:

```ts
function findTextOccurrences(
  root: Document | ShadowRoot,
  query: string,
  options?: SearchOptions
): TextOccurrence[]
```

## 9.1 Tree walking

Use `TreeWalker` with `NodeFilter.SHOW_TEXT`.

Filtering should avoid excluded elements.

Example conceptual logic:

```ts
const walker = document.createTreeWalker(
  root,
  NodeFilter.SHOW_TEXT,
  {
    acceptNode(node) {
      if (!node.nodeValue?.trim()) {
        return NodeFilter.FILTER_REJECT;
      }

      if (isInsideExcludedElement(node)) {
        return NodeFilter.FILTER_REJECT;
      }

      return NodeFilter.FILTER_ACCEPT;
    }
  }
);
```

## 9.2 Shadow DOM

P0 supports **open shadow roots**.

While traversing normal elements:

```ts
if (element.shadowRoot) {
  searchRoot(element.shadowRoot);
}
```

The same text-search logic should work in each `Document | ShadowRoot`.

Do not use `chrome.dom.openOrClosedShadowRoot` in P0.

Closed shadow-root support is roadmap work.

## 9.3 Performance rule

Do NOT call `getComputedStyle()` on every node during initial text indexing.

That can cause unnecessary layout work.

Correct order:

```text
1. find textual matches cheaply
2. only for matched text nodes:
      inspect visibility / hidden ancestors
3. reveal only selected hidden result
```

---

# 10. Hidden-state classification

Each text occurrence must be classified.

Suggested type:

```ts
type HiddenReason =
  | "closed-details"
  | "hidden-attribute"
  | "aria-hidden"
  | "aria-expanded"
  | "display-none"
  | "visibility-hidden"
  | "content-visibility-hidden"
  | "unsupported-container";
```

Suggested result:

```ts
interface ClassifiedOccurrence extends TextOccurrence {
  isHidden: boolean;
  reasons: HiddenReason[];
  revealTargets: RevealTarget[];
  anchorElement: HTMLElement | null;
  label: string | null;
}
```

## 10.1 Ancestor traversal

For each matching text node:

1. start at `textNode.parentElement`,
2. walk toward root,
3. cross from an open shadow root to its host when necessary,
4. inspect semantic visibility conditions,
5. only compute CSS for ancestors relevant to the match,
6. collect reveal targets without mutating yet.

## 10.2 Closed `<details>`

If an ancestor is:

```html
<details>
```

and:

```ts
details.open === false
```

then classify:

```text
closed-details
```

Reveal action:

```ts
details.open = true
```

Store original `open` state.

This is the safest and most important supported case.

## 10.3 `hidden` attribute

If ancestor has:

```html
hidden
```

classify:

```text
hidden-attribute
```

Reveal:

```ts
element.removeAttribute("hidden")
```

Store:

- whether attribute existed,
- original attribute value.

Do not apply this to:

- `SCRIPT`,
- `STYLE`,
- `NOSCRIPT`,
- `TEMPLATE`.

Those elements should not have been indexed anyway.

## 10.4 `aria-hidden="true"`

If ancestor has:

```html
aria-hidden="true"
```

classify:

```text
aria-hidden
```

Reveal:

```ts
element.setAttribute("aria-hidden", "false")
```

Store old value.

If changing `aria-hidden` alone does not make content visually available, later CSS reveal steps may also be applied.

## 10.5 `aria-expanded="false"`

There are two supported safe cases.

### Case A: matching text is inside an element that itself has `aria-expanded="false"`

The extension may temporarily set:

```html
aria-expanded="true"
```

without clicking.

### Case B: matching hidden region has an `id`

Example:

```html
<button aria-expanded="false" aria-controls="faq-7">
  Advanced Settings
</button>

<div id="faq-7" hidden>
  authentication timeout
</div>
```

HiddenFind may locate a controller whose `aria-controls` token references the region id.

It may temporarily set the controller:

```html
aria-expanded="true"
```

Again:

**DO NOT CALL `controller.click()`.**

Then continue revealing the region itself if needed.

Store the controller's original attribute.

## 10.6 CSS `display: none`

If:

```ts
getComputedStyle(element).display === "none"
```

classify:

```text
display-none
```

Do not blindly overwrite `style.cssText`.

Only modify the required CSS property.

Preferred temporary mutation:

```ts
element.style.setProperty("display", "revert", "important");
```

Before mutation store:

```ts
{
  property: "display",
  oldValue: element.style.getPropertyValue("display"),
  oldPriority: element.style.getPropertyPriority("display"),
  extensionValue: "revert",
  extensionPriority: "important"
}
```

If `revert` does not cause the element to become renderable in a supported fixture, a small tag-based fallback may be used, but only if necessary.

Fallback mapping if needed:

```text
TR       → table-row
TD/TH    → table-cell
TBODY    → table-row-group
THEAD    → table-header-group
TFOOT    → table-footer-group
LI       → list-item
SPAN     → inline
A        → inline
STRONG   → inline
EM       → inline
default  → block
```

Prefer `revert` first.

## 10.7 CSS `visibility`

If computed style is:

```text
visibility: hidden
```

or:

```text
visibility: collapse
```

classify:

```text
visibility-hidden
```

Reveal:

```ts
element.style.setProperty("visibility", "visible", "important");
```

Store old inline value and priority.

## 10.8 `content-visibility: hidden`

If computed style indicates:

```text
content-visibility: hidden
```

classify:

```text
content-visibility-hidden
```

Reveal:

```ts
element.style.setProperty(
  "content-visibility",
  "visible",
  "important"
);
```

Store old state.

## 10.9 Do not treat these as P0 hidden states

Do not automatically mutate:

- `opacity: 0`,
- `max-height: 0`,
- `height: 0`,
- negative transforms,
- offscreen positioning,
- CSS clip,
- `clip-path`,
- overflow clipping,
- custom animation states,
- proprietary framework state,
- content hidden only inside canvas,
- content hidden behind a modal,
- collapsed virtual-list items not mounted.

These may be future features.

---

# 11. Containers that must not be force-opened

P0 must avoid risky or semantically special containers.

Do not force-reveal a closed:

- `<dialog>` that is not open,
- native popover whose lifecycle is controlled by the Popover API,
- browser built-in widget,
- media control,
- menu that requires application state,
- element where safe visibility cannot be determined.

If text is found inside such a structure but safe reveal is not available, result may be classified as:

```text
unsupported-container
```

Popup may say:

```text
Match found, but HiddenFind couldn't safely reveal this container.
```

Do not click it.

---

# 12. Reveal order

For a selected hidden match, reveal from semantic state to CSS state.

Recommended sequence:

```text
1. Open closed <details> ancestors
2. Set relevant aria-expanded=false → true
3. Remove relevant hidden attributes
4. Set relevant aria-hidden=true → false
5. Recompute visibility
6. Patch display:none ancestors
7. Patch visibility:hidden/collapse
8. Patch content-visibility:hidden
9. Wait for next animation frame
10. obtain Range rect
11. scroll to target
12. highlight target
```

Why this order?

A closed `<details>` may be the only real cause of a descendant appearing `display:none`. Opening the `<details>` first may eliminate the need for CSS overrides.

Do not mutate more ancestors than necessary.

---

# 13. Mutation journal

Every change HiddenFind makes must be logged.

Suggested abstraction:

```ts
interface ReversibleMutation {
  restore(): void;
  isStillApplicable?(): boolean;
}
```

Possible mutation classes/types:

```ts
type MutationEntry =
  | DetailsOpenMutation
  | AttributeMutation
  | StylePropertyMutation;
```

## 13.1 Details mutation

```ts
interface DetailsOpenMutation {
  type: "details-open";
  element: HTMLDetailsElement;
  oldOpen: boolean;
  appliedOpen: boolean;
}
```

Restore only if element is still connected.

## 13.2 Attribute mutation

```ts
interface AttributeMutation {
  type: "attribute";
  element: HTMLElement;
  name: string;
  hadAttribute: boolean;
  oldValue: string | null;
  appliedValue: string | null;
  action: "set" | "remove";
}
```

## 13.3 Style mutation

```ts
interface StylePropertyMutation {
  type: "style";
  element: HTMLElement;
  property: string;
  oldValue: string;
  oldPriority: string;
  appliedValue: string;
  appliedPriority: string;
}
```

## 13.4 Restore order

Restore entries in **reverse application order**.

Pseudo:

```ts
for (const mutation of [...journal].reverse()) {
  try {
    mutation.restore();
  } catch {
    // Do not let one stale node prevent restoration of others.
  }
}
```

## 13.5 Avoid destructive restoration

If a page mutated the same property after HiddenFind changed it, HiddenFind should avoid overwriting a clearly different current state when practical.

For style mutation:

```text
if current property still equals HiddenFind's applied value:
    restore old value
else:
    leave current page value untouched
```

For attributes, use the same principle where practical.

This prevents HiddenFind from fighting a dynamic application.

---

# 14. Search sessions

Only one active HiddenFind session should exist per page.

Suggested:

```ts
interface SearchSession {
  query: string;
  createdAt: number;
  matches: SearchMatch[];
  hiddenMatches: SearchMatch[];
  visibleMatches: SearchMatch[];
  currentHiddenIndex: number;
  mutations: MutationEntry[];
  highlightedRanges: Range[];
  truncated: boolean;
}
```

Before running a **new search query**:

1. clear current highlights,
2. restore previous HiddenFind mutations,
3. clear old session,
4. perform fresh DOM scan,
5. create new session.

This prevents reveal changes from one query leaking into another query.

---

# 15. Result identity

Each occurrence needs a stable session-local ID.

Example:

```ts
match-0
match-1
match-2
```

Do not attempt long-term DOM persistence.

Results are valid only for the page's current session.

---

# 16. Result label

Popup should tell the user where the match was hidden.

Suggested label priority:

1. closed `<details>` summary text,
2. controller text from `[aria-controls]`,
3. nearest useful `aria-label`,
4. nearest heading inside/above the reveal container if cheap to compute,
5. element ID,
6. fallback element descriptor.

Examples:

```text
Inside: Advanced Settings
Inside: Deployment options
Inside: #debug-panel
Inside: <section>
```

## 16.1 `<details>` label

For:

```html
<details>
  <summary>Advanced Settings</summary>
  ...
</details>
```

label should be:

```text
Advanced Settings
```

Trim whitespace and cap to 80 characters.

## 16.2 Context snippet

Provide a small text snippet around the match.

Suggested:

```text
CONTEXT_BEFORE = 40
CONTEXT_AFTER = 60
```

Example:

```text
"...retry the request after authentication timeout is reached..."
```

Never insert snippets into popup using `innerHTML`.

Use `textContent`.

---

# 17. Highlighting

## 17.1 Required approach

Use the **CSS Custom Highlight API** for P0.

Do not wrap matched page content in `<mark>`.

Reason:

- wrapping text nodes modifies page structure,
- can interfere with React/Vue rendering,
- can invalidate app references,
- is harder to restore.

Use `Range` objects with:

```ts
new Highlight(range)
CSS.highlights.set(...)
```

Suggested names:

```text
hiddenfind-all
hiddenfind-current
```

## 17.2 Highlight rules

`content.css` should define styles approximately like:

```css
::highlight(hiddenfind-all) {
  background: rgba(255, 213, 79, 0.45);
}

::highlight(hiddenfind-current) {
  background: rgba(255, 152, 0, 0.75);
}
```

Exact visual values may be refined.

Do not use external stylesheets.

## 17.3 Current match

All hidden matches that are currently renderable may be registered in the general highlight.

Current selected match gets a stronger highlight.

Simpler P0 alternative accepted:

- highlight only current selected hidden match.

If implementing all-match highlighting introduces complexity, prioritize current-match correctness.

## 17.4 Clear highlights

Before:

- new search,
- restore,
- content-script cleanup,

run:

```ts
CSS.highlights.delete("hiddenfind-all");
CSS.highlights.delete("hiddenfind-current");
```

---

# 18. Scrolling

After revealing the selected match:

1. create/resolve Range,
2. get a suitable element or range rect,
3. scroll into view.

Preferred:

```ts
anchorElement.scrollIntoView({
  block: "center",
  inline: "nearest",
  behavior
});
```

Respect reduced motion:

```ts
const reduceMotion = matchMedia(
  "(prefers-reduced-motion: reduce)"
).matches;

const behavior = reduceMotion ? "auto" : "smooth";
```

Do NOT steal keyboard focus from the page.

Do NOT call `.focus()` on the matched element.

---

# 19. Previous / Next navigation

Navigation applies to **hidden matches**.

Rules:

- wrap around at ends,
- Previous from index 0 → last,
- Next from last → 0,
- reveal selected match if necessary,
- scroll,
- update current highlight,
- update popup summary.

Example:

```text
1 of 3
2 of 3
3 of 3
```

If a stored node was removed from DOM by the application:

- skip stale result if possible,
- if no valid results remain, return a structured stale-session error.

Popup message:

```text
The page changed after this search.
Run the search again.
```

Do not crash.

---

# 20. Content-script lifecycle

The extension should use an injected content script, not a permanently registered `<all_urls>` content script.

Flow:

```text
User clicks extension icon
        ↓
Chrome grants activeTab for current tab
        ↓
Popup opens
        ↓
Popup injects content.css
        ↓
Popup injects content.js
        ↓
content.js establishes singleton message handler
        ↓
Popup sends commands via chrome.tabs.sendMessage
```

## 20.1 Singleton guard

The popup may inject `content.js` more than once on the same page.

Content bundle MUST safely detect existing instance.

Example concept:

```ts
declare global {
  interface Window {
    __HIDDENFIND__?: HiddenFindRuntime;
  }
}

if (!window.__HIDDENFIND__) {
  window.__HIDDENFIND__ = createRuntime();
}
```

Because the script executes in the extension's isolated world, this guard is isolated from the page's own JS namespace.

Use a sufficiently unique property name.

Alternative:

```ts
globalThis.__HIDDENFIND_RUNTIME_V1__
```

## 20.2 Do not depend on page JS globals

Content scripts must not depend on variables defined by the website.

Use DOM APIs only.

---

# 21. Extension architecture

MVP should not require a service worker.

Recommended architecture:

```text
Popup
  ├─ gets active tab
  ├─ injects content CSS
  ├─ injects content JS
  └─ sends typed messages

Content runtime
  ├─ searches DOM
  ├─ classifies hidden matches
  ├─ mutates visibility safely
  ├─ maintains search session
  ├─ highlights
  ├─ scrolls
  └─ restores

Shared
  ├─ message types
  └─ shared serializable types
```

No background worker unless an actual P0 requirement forces one.

---

# 22. Message protocol

Create explicit typed messages.

Suggested types:

```ts
type PopupToContentMessage =
  | {
      type: "HF_PING";
    }
  | {
      type: "HF_SEARCH";
      query: string;
    }
  | {
      type: "HF_NEXT";
    }
  | {
      type: "HF_PREVIOUS";
    }
  | {
      type: "HF_RESTORE";
    }
  | {
      type: "HF_GET_STATE";
    };
```

Response:

```ts
type ContentResponse =
  | {
      ok: true;
      data: HiddenFindState;
    }
  | {
      ok: false;
      error: HiddenFindError;
    };
```

Example state:

```ts
interface HiddenFindState {
  query: string;
  totalCount: number;
  hiddenCount: number;
  visibleCount: number;
  truncated: boolean;
  currentHiddenIndex: number | null;
  current?: {
    label: string | null;
    context: string;
    reasons: HiddenReason[];
  };
  pageModified: boolean;
}
```

Error:

```ts
type HiddenFindErrorCode =
  | "EMPTY_QUERY"
  | "UNSUPPORTED_PAGE"
  | "INJECTION_FAILED"
  | "NO_ACTIVE_TAB"
  | "NO_SESSION"
  | "STALE_SESSION"
  | "REVEAL_FAILED"
  | "UNKNOWN";
```

Use message runtime validation.

Do not assume incoming data is valid solely because it is TypeScript-typed.

---

# 23. Popup implementation

No UI framework.

Use:

- `popup.html`
- `popup.ts`
- `popup.css`

## 23.1 Popup size

Target approximately:

```text
width: 360px
min-height: 180px
max-height: 520px
```

Avoid horizontal scrolling.

## 23.2 Required elements

P0:

- product title,
- short subtitle,
- search input,
- Find button,
- status area,
- count area,
- current-result area,
- Previous button,
- Next button,
- Restore button,
- local/current-page footer.

## 23.3 Input behavior

- autofocus on open,
- Enter triggers search,
- if search is running, disable Find temporarily,
- trim query,
- keep query after result.

## 23.4 Loading state

Even if most searches are fast, provide state:

```text
Searching current page…
```

Avoid spinner dependency. CSS-only indicator is fine.

## 23.5 Button rules

Previous / Next:

- hidden when no hidden result,
- disabled during operation.

Restore:

- visible/enabled only when `pageModified === true`.

## 23.6 Error state

No `alert()`.

Show inline error.

Examples:

```text
HiddenFind can't run on this page.
```

```text
The page changed. Search again.
```

```text
Something went wrong while revealing this match.
The page was left unchanged where possible.
```

---

# 24. Popup accessibility

P0:

- search has visible or programmatic `<label>`,
- buttons are native `<button>`,
- status uses `aria-live="polite"`,
- visible focus states,
- logical tab order,
- no keyboard trap,
- color is not the only status indicator,
- minimum readable text size,
- reduced-motion respected for page scrolling.

Example:

```html
<div id="status" role="status" aria-live="polite"></div>
```

---

# 25. Visual direction

Product should feel like a tiny browser utility, not SaaS.

Visual goals:

- clean,
- compact,
- native-ish,
- one primary action,
- low decoration,
- no marketing carousel in popup,
- no sidebar,
- no tabs in popup,
- no onboarding wizard.

Suggested hierarchy:

```text
HiddenFind
Find what Ctrl+F misses

[ search input                     ]
[ Find ]

result status
current result details

[ Previous ] [ Next ]
[ Restore page ]

100% local · Current page only
```

Dark mode support is nice but P1.

P0 only needs a polished light UI that remains legible if Chrome is in dark mode.

If easy, implement:

```css
@media (prefers-color-scheme: dark) { ... }
```

without adding scope.

---

# 26. Unsupported URLs

Injection can fail on restricted contexts.

Before injection, inspect URL when available.

Known unsupported categories should include:

```text
chrome://
chrome-extension://
devtools://
view-source:
```

Also treat injection failure itself as authoritative because some protected pages use regular HTTPS URLs.

The Chrome Web Store and browser-owned viewers may reject injection.

Do not build brittle URL logic that assumes every restricted page can be enumerated.

Correct approach:

```text
pre-check obvious schemes
        +
attempt injection
        +
catch chrome.runtime.lastError / rejected Promise
        +
show friendly unsupported state
```

## 26.1 File URLs

`file://` support is not guaranteed because Chrome requires user-granted file URL access for an extension.

If injection fails on a file page, show:

```text
HiddenFind doesn't currently have access to this local file.
Chrome may require "Allow access to file URLs" for the extension.
```

Do not request extra permissions automatically.

---

# 27. Page safety rules

These are hard requirements.

## 27.1 No arbitrary clicks

Never:

```ts
element.click()
```

as part of generic reveal.

Never synthesize mouse events to open unknown controls.

## 27.2 No form submission

Never call:

```ts
form.submit()
form.requestSubmit()
```

## 27.3 No navigation

Never change:

```text
window.location
history
links
```

## 27.4 No content replacement

Never use:

```ts
element.innerHTML = ...
```

Never reconstruct a page container.

## 27.5 No event-handler removal

Never remove page event listeners.

## 27.6 No page-script monkeypatching

Do not override:

```text
addEventListener
fetch
XMLHttpRequest
history.pushState
MutationObserver
```

or other page APIs.

## 27.7 Do not disable CSP

No attempt to weaken host page security.

---

# 28. Security requirements

Treat the page DOM as hostile input.

## P0

- no `eval`,
- no `new Function`,
- no remote code,
- no arbitrary URL fetch,
- no network call,
- no HTML parsing from page strings into extension popup,
- no `window.postMessage` bridge,
- no page-controlled command names,
- validate message payloads,
- use `textContent` for popup strings,
- catch DOM exceptions,
- isolate extension logic.

The page can contain adversarial text such as:

```html
<img src=x onerror=alert(1)>
```

If this text becomes a result snippet, the popup must display it as text, never HTML.

---

# 29. Privacy requirements

MVP behavior:

- reads current page DOM only after user action,
- processes page text in memory,
- does not transmit it,
- does not persist it,
- does not save search queries after page/session lifecycle,
- does not maintain browsing history,
- does not identify user,
- does not collect analytics.

`PRIVACY.md` must clearly say this.

Suggested statement:

> HiddenFind processes text from the page you explicitly run it on so it can find hidden or collapsed matches. Processing happens locally in your browser. HiddenFind does not send page content, search queries, URLs, or browsing activity to a server.

Do not claim "zero data access"; the extension does access the active page when the user invokes it.

Correct claim is:

> **No data collection or transmission.**

---

# 30. Performance budget

HiddenFind should feel instant on ordinary pages.

## 30.1 Limits

Recommended:

```ts
const MAX_MATCHES = 200;
const MAX_TEXT_NODES = 100_000;
const MAX_TOTAL_TEXT_CHARS = 5_000_000;
```

If limits are hit:

- stop scanning further,
- set `truncated = true`,
- return the results already found.

Popup:

```text
200+ matches found. Results were limited for performance.
```

## 30.2 Avoid layout thrashing

Do not call:

```ts
getBoundingClientRect()
getComputedStyle()
```

for all text nodes.

Only inspect candidate matching nodes and reveal ancestors.

## 30.3 No search-on-every-keystroke

MVP searches only on:

- Enter,
- Find button.

No live search while typing.

---

# 31. Error recovery

Every DOM operation may fail because pages are dynamic.

Wrap reveal operations.

If reveal partially succeeds then later fails:

- attempt to restore mutations created during that reveal operation,
- preserve prior session mutations only if they existed before the operation,
- return a structured `REVEAL_FAILED`.

Use a small transaction concept:

```ts
const localJournal: MutationEntry[] = [];

try {
  // mutations
  session.mutations.push(...localJournal);
} catch (error) {
  restore(localJournal);
  throw error;
}
```

This keeps failed operations from leaving pages broken.

---

# 32. Recommended source layout

Codex should create approximately this repository:

```text
hiddenfind/
├── package.json
├── package-lock.json
├── tsconfig.json
├── README.md
├── PRIVACY.md
├── STORE_LISTING.md
├── .gitignore
├── scripts/
│   └── build.mjs
├── static/
│   ├── manifest.json
│   ├── popup.html
│   ├── popup.css
│   ├── content.css
│   └── icons/
│       ├── icon16.png
│       ├── icon32.png
│       ├── icon48.png
│       └── icon128.png
├── src/
│   ├── popup/
│   │   ├── popup.ts
│   │   ├── chrome-tab.ts
│   │   └── view.ts
│   ├── content/
│   │   ├── index.ts
│   │   ├── runtime.ts
│   │   ├── search.ts
│   │   ├── classify.ts
│   │   ├── reveal.ts
│   │   ├── mutations.ts
│   │   ├── highlight.ts
│   │   ├── labels.ts
│   │   └── dom.ts
│   └── shared/
│       ├── messages.ts
│       ├── types.ts
│       └── constants.ts
├── tests/
│   ├── search.test.ts
│   ├── classify.test.ts
│   ├── reveal.test.ts
│   ├── mutations.test.ts
│   ├── labels.test.ts
│   └── fixtures/
│       └── manual-fixture.html
└── dist/
    └── generated by build
```

Minor variations are allowed if architecture stays equally clear.

Do not create a huge layered architecture.

---

# 33. Toolchain

Use Node + TypeScript.

Recommended dev dependencies:

```json
{
  "devDependencies": {
    "@types/chrome": "...",
    "esbuild": "...",
    "jsdom": "...",
    "typescript": "...",
    "vitest": "..."
  }
}
```

Use current compatible stable versions available at implementation time.

Do not add dependencies without a concrete need.

## 33.1 Why esbuild

The MVP needs a small bundler because content scripts should be emitted as a single stable JS file and TypeScript modules need bundling.

The build script should:

1. clean `dist/`,
2. bundle `src/content/index.ts` → `dist/content.js`,
3. bundle `src/popup/popup.ts` → `dist/popup.js`,
4. copy static assets to `dist/`,
5. fail if required assets are missing.

Content bundle format should be compatible with direct script injection.

An IIFE is fine.

Popup can also use a bundled non-module script for simplicity.

## 33.2 No runtime package dependencies

Ideally `dependencies` is empty.

Everything should be dev tooling only.

---

# 34. TypeScript settings

Use strict TypeScript.

Suggested:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "useUnknownInCatchVariables": true,
    "types": ["chrome"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "noEmit": true
  }
}
```

Adjust only if tooling requires.

No `any` unless absolutely unavoidable and locally justified.

---

# 35. Manifest

Target manifest concept:

```json
{
  "manifest_version": 3,
  "name": "HiddenFind",
  "version": "0.1.0",
  "minimum_chrome_version": "120",
  "description": "Find hidden and collapsed text that Ctrl+F misses.",
  "permissions": [
    "activeTab",
    "scripting"
  ],
  "action": {
    "default_title": "HiddenFind",
    "default_popup": "popup.html"
  },
  "icons": {
    "16": "icons/icon16.png",
    "32": "icons/icon32.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  }
}
```

No:

```json
"host_permissions": ["<all_urls>"]
```

No static content script matches.

No background service worker.

No externally connectable configuration.

No remote CSP exceptions.

---

# 36. Injection implementation

Popup flow pseudocode:

```ts
async function ensureRuntime(tabId: number): Promise<void> {
  await chrome.scripting.insertCSS({
    target: { tabId },
    files: ["content.css"]
  });

  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"]
  });

  const response = await chrome.tabs.sendMessage(tabId, {
    type: "HF_PING"
  });

  if (!response?.ok) {
    throw new Error("HiddenFind content runtime unavailable");
  }
}
```

Repeated CSS insertion should not cause harmful duplication.

If necessary, use a lightweight content-script guard for style behavior or accept duplicate identical CSS rules.

Do not inject inline remote code.

---

# 37. Active tab acquisition

Suggested:

```ts
const [tab] = await chrome.tabs.query({
  active: true,
  currentWindow: true
});
```

Check:

```ts
typeof tab?.id === "number"
```

Do not require the `"tabs"` permission solely for this.

If tab has no usable ID, return `NO_ACTIVE_TAB`.

---

# 38. Search implementation detail

Pseudo:

```ts
function searchDocument(query: string): SearchMatch[] {
  const normalizedQuery = query.toLowerCase();
  const matches: SearchMatch[] = [];

  for (const root of collectSearchRoots(document)) {
    walkTextNodes(root, (node) => {
      const value = node.nodeValue ?? "";
      const normalizedValue = value.toLowerCase();

      let from = 0;

      while (from <= normalizedValue.length) {
        const index = normalizedValue.indexOf(normalizedQuery, from);

        if (index === -1) break;

        const occurrence = buildOccurrence(
          node,
          index,
          index + query.length
        );

        matches.push(classifyOccurrence(occurrence));

        if (matches.length >= MAX_MATCHES) {
          return STOP;
        }

        from = index + Math.max(query.length, 1);
      }
    });
  }

  return matches;
}
```

Avoid infinite loops for a one-character query.

If query is empty, never enter search.

---

# 39. Visibility classification detail

Use actual computed styles only after textual matching.

Pseudo:

```ts
function classifyOccurrence(
  occurrence: TextOccurrence
): ClassifiedOccurrence {
  const chain = getAncestorChain(occurrence.node);

  const reasons: HiddenReason[] = [];
  const targets: RevealTarget[] = [];

  for (const element of chain) {
    inspectSemanticState(element, reasons, targets);
  }

  for (const element of chain) {
    inspectComputedVisibility(element, reasons, targets);
  }

  return {
    ...occurrence,
    isHidden: reasons.length > 0,
    reasons: unique(reasons),
    revealTargets: dedupeTargets(targets),
    anchorElement: occurrence.node.parentElement,
    label: buildResultLabel(...)
  };
}
```

Be careful:

`aria-hidden="true"` is semantic hidden state, but may not mean visually hidden on every page.

For HiddenFind's purpose it is reasonable to classify it as hidden because it commonly accompanies disclosure state.

---

# 40. Ancestor traversal across ShadowRoot

`parentElement` eventually becomes null inside shadow DOM.

Helper concept:

```ts
function getComposedParentElement(node: Node): Element | null {
  if (node.parentElement) return node.parentElement;

  const root = node.getRootNode();

  if (root instanceof ShadowRoot) {
    return root.host;
  }

  return null;
}
```

Use this to walk toward document.

Do not enter closed shadow roots.

---

# 41. Range creation

For a text-node occurrence:

```ts
function occurrenceToRange(
  occurrence: TextOccurrence
): Range {
  const range = document.createRange();

  range.setStart(
    occurrence.node,
    occurrence.startOffset
  );

  range.setEnd(
    occurrence.node,
    occurrence.endOffset
  );

  return range;
}
```

If the text node changed and offsets are invalid:

- treat result as stale,
- do not throw uncaught exception.

---

# 42. Re-reveal logic

A hidden match may share reveal containers with another result.

Do not duplicate the same mutation unnecessarily.

Before applying a mutation:

- check if already changed by the active session,
- avoid adding duplicate mutation entries for same element/property.

Suggested key:

```text
details:<element>
attr:<element>:hidden
attr:<element>:aria-hidden
attr:<element>:aria-expanded
style:<element>:display
style:<element>:visibility
style:<element>:content-visibility
```

Implementation can use WeakMaps rather than string keys.

---

# 43. Dynamic pages

MVP does not continuously monitor DOM.

No permanent `MutationObserver` is required.

If a result node is disconnected when navigating:

```ts
if (!occurrence.node.isConnected) {
  // skip or report stale
}
```

If most/all results become invalid:

```text
The page changed after the search. Search again.
```

This is preferable to building SPA synchronization into MVP.

---

# 44. Manual test fixture

Create `tests/fixtures/manual-fixture.html`.

It should contain visually labeled sections for:

1. visible content,
2. closed `<details>`,
3. nested `<details>`,
4. `[hidden]`,
5. `aria-hidden=true`,
6. `display:none`,
7. `visibility:hidden`,
8. `content-visibility:hidden`,
9. `aria-controls + aria-expanded=false`,
10. multiple hidden matches,
11. open shadow root,
12. script/style text that must not match,
13. unsupported closed dialog,
14. Unicode text,
15. a large repeated-match section.

Each fixture should contain unique test keywords such as:

```text
hf-visible-alpha
hf-details-bravo
hf-hidden-charlie
hf-aria-delta
hf-display-echo
hf-visibility-foxtrot
hf-shadow-golf
hf-dialog-hotel
```

This makes manual QA deterministic.

---

# 45. Automated tests

Use Vitest.

Unit tests should cover pure search/classification/mutation logic as much as jsdom reasonably allows.

Do not spend days trying to perfectly emulate Chrome layout in jsdom.

Where computed-style/layout behavior cannot be faithfully represented, test helper logic in unit tests and keep a clear manual integration checklist.

## 45.1 Search tests

Required:

- finds literal substring,
- case-insensitive,
- finds multiple occurrences in one text node,
- excludes script text,
- excludes style text,
- excludes template text,
- empty query returns validation error,
- caps at `MAX_MATCHES`,
- context snippet is safe.

## 45.2 Classification tests

Required:

- closed details classified hidden,
- open details not hidden solely because it is details,
- hidden attribute classified,
- aria-hidden classified,
- aria-expanded controller relationship detected,
- duplicate reasons deduplicated.

## 45.3 Mutation tests

Required:

- opening details can be restored,
- removing hidden attr can be restored,
- aria attribute can be restored,
- style property value + priority can be restored,
- reverse-order restore works,
- disconnected element restore does not throw,
- failed reveal transaction rolls back local mutations.

## 45.4 Label tests

Required:

- details summary chosen,
- aria-controls button text chosen,
- aria-label fallback,
- ID fallback,
- label truncated safely.

## 45.5 Highlight tests

If jsdom lacks full CSS Highlight API support:

- abstract highlight registry behind a small interface,
- unit test state logic with a fake implementation,
- manually validate actual API in Chrome.

Do not add a giant browser automation framework just for this MVP unless necessary.

---

# 46. Manual Chrome acceptance tests

Codex should create a checklist in README or a separate section.

Before completion, manually verify at least:

### Test A — closed details

HTML:

```html
<details>
  <summary>Advanced settings</summary>
  <p>hf-details-bravo authentication timeout</p>
</details>
```

Expected:

- search finds 1 hidden result,
- `<details>` opens,
- result scrolls to center,
- text highlighted,
- popup says `Inside: Advanced settings`,
- Restore closes `<details>` again.

### Test B — hidden attribute

Expected:

- hidden element becomes visible,
- Restore puts `hidden` back.

### Test C — display none

Expected:

- content becomes visible,
- only necessary style property changed,
- Restore returns exact old inline style.

### Test D — nested hidden

Example:

```html
<details>
  <summary>Outer</summary>
  <div hidden>
    hf-nested-india
  </div>
</details>
```

Expected:

- both necessary layers become visible,
- Restore returns both layers.

### Test E — no hidden result

Expected:

- visible count shown,
- page not changed,
- Restore hidden/disabled.

### Test F — no result

Expected:

- no match message,
- no page mutation.

### Test G — multiple results

Expected:

- Next/Previous wrap around,
- current highlight moves,
- no duplicate reveal mutations.

### Test H — unsupported browser page

Try an internal Chrome page.

Expected:

- friendly error,
- no uncaught popup error.

### Test I — open shadow root

Expected:

- search can find text inside open shadow root.

### Test J — restricted special container

Expected:

- HiddenFind does not automatically open/click closed dialog,
- safe failure message if applicable.

---

# 47. Browser console cleanliness

Normal use should not generate console errors.

Production bundle should not spam `console.log`.

Allowed:

- development-only diagnostics if removed/guarded in build.

Errors should be handled and represented in popup.

---

# 48. Build scripts

Required package scripts:

```json
{
  "scripts": {
    "clean": "...",
    "build": "node scripts/build.mjs",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "check": "npm run typecheck && npm run test && npm run build"
  }
}
```

Optional:

```json
"test:watch": "vitest"
```

`npm run check` is the final local gate.

---

# 49. Build output

`dist/` should contain only files needed by the extension.

Example:

```text
dist/
├── manifest.json
├── popup.html
├── popup.css
├── popup.js
├── content.css
├── content.js
└── icons/
    ├── icon16.png
    ├── icon32.png
    ├── icon48.png
    └── icon128.png
```

No tests in dist.

No source `.ts`.

No node_modules.

No remote source map dependency.

Source maps may be omitted from production output.

---

# 50. Icon

Create a simple placeholder-quality but clean icon for MVP.

Visual idea:

```text
magnifying glass
+
small folded/collapsed chevron
```

Do not copy another extension's branding.

Required PNG sizes:

- 16×16
- 32×32
- 48×48
- 128×128

If the implementation environment lacks an image-generation utility, create the icons using any local build-time method available, but do not add a runtime image dependency solely for icons.

The final store branding can be replaced later.

---

# 51. README.md requirements

README must include:

## Product

One paragraph explaining HiddenFind.

## Capability boundary

Explicitly say:

> HiddenFind can search hidden/collapsed text already present in the page DOM. It cannot search content the website has not loaded yet.

## Development

```bash
npm install
npm run check
npm run build
```

## Load unpacked

Steps:

1. open Chrome extensions page,
2. enable Developer mode,
3. Load unpacked,
4. select `dist/`,
5. pin HiddenFind,
6. open manual fixture or a supported site,
7. search.

Do not include a raw browser-internal link requirement in extension UI.

## Testing

Explain automated and manual tests.

## Permissions

Explain:

- `activeTab`,
- `scripting`.

## Privacy

Link to repository `PRIVACY.md`.

## Known limitations

Include all limits in this spec.

---

# 52. PRIVACY.md requirements

Create a concise privacy policy.

Must state:

- no account,
- no analytics,
- no telemetry,
- no ads,
- no external server,
- no sale of data,
- no page content transmission,
- no search query transmission,
- no browsing history collection,
- page text is processed locally when user runs extension,
- extension has temporary active-tab access after user action,
- settings are not persisted in MVP.

Do not make legal claims beyond the product behavior.

---

# 53. STORE_LISTING.md requirements

Prepare future Chrome Web Store copy.

## 53.1 Name

Working:

```text
HiddenFind
```

Before public launch, developer should re-check store/name/trademark availability.

## 53.2 Short description

Use something close to:

> Find hidden and collapsed text that Chrome Ctrl+F misses.

Keep within current Chrome Web Store limits when publishing.

## 53.3 Long description

Include:

- what problem it solves,
- supported examples,
- no AI,
- 100% local processing,
- current page only,
- honest virtualization limitation.

Suggested copy:

```text
Ctrl+F says 0 results, but you know the text is somewhere on the page?

HiddenFind searches text inside collapsed and hidden page sections that are
already present in the page DOM. When it finds a hidden match, it safely
reveals the relevant section, scrolls to the text, and highlights it.

Useful for:
• closed details and FAQ sections
• collapsed documentation
• hidden panels and tabs
• technical dashboards
• long developer pages

HiddenFind runs locally in your browser.
No account. No AI. No analytics. No server.

Important:
HiddenFind cannot search content that a website has not loaded into the page,
such as unloaded virtual-list rows or content behind "Load more".
```

## 53.4 Single-purpose statement

Use:

> HiddenFind's single purpose is to find text inside hidden or collapsed content on the active webpage and reveal the matching content for the user.

## 53.5 Permission justification

### activeTab

> Used only after the user invokes HiddenFind so the extension can read and reveal matching content on the current page.

### scripting

> Used to inject HiddenFind's local search/reveal code into the active page after user action.

No extra permissions should need justification in MVP.

---

# 54. Chrome Web Store policy posture

Implementation should remain clearly inside a narrow, understandable single purpose.

MVP should not add unrelated utilities to improve perceived value.

Avoid:

```text
search + screenshot
search + notes
search + AI summary
search + translation
search + ad blocker
```

Those would weaken the product definition and may create unnecessary review complexity.

The action popup itself is the primary UI.

---

# 55. No network verification

Because the product promises local processing, tests should verify there is no intentional network code.

Repository search should find no production usage of:

```text
fetch(
XMLHttpRequest
WebSocket
EventSource
sendBeacon
```

unless a standard library/polyfill unexpectedly includes it, which should be avoided.

No analytics SDK.

---

# 56. Feature priority

## P0 — MUST ship

- Manifest V3
- activeTab + scripting only
- popup
- query input
- case-insensitive substring search
- current document DOM
- open shadow root support
- visible/hidden classification
- closed `<details>` support
- hidden attribute support
- aria-hidden support
- safe aria-expanded attribute support
- display:none support
- visibility:hidden/collapse support
- content-visibility:hidden support
- reveal first hidden match
- Next
- Previous
- current match highlight
- scroll to match
- Restore
- safe mutation journal
- unsupported page handling
- max result cap
- TypeScript strict
- unit tests
- manual fixture
- README
- privacy policy
- store listing draft
- build output
- no backend
- no telemetry
- no arbitrary click

## P1 — Good after MVP, not required now

- dark popup theme
- highlight all hidden matches
- better heading-based labels
- search across adjacent text nodes
- keyboard shortcut to open HiddenFind
- same-origin iframe support
- close/reopen popup state polish
- better large-page progress indicator
- options page
- persisted user settings
- case-sensitive toggle
- whole-word toggle

## P2 — Future product work

- GitHub-specific adapter
- Confluence adapter
- Reddit adapter
- Notion adapter
- user-confirmed “Load more”
- virtualized content adapters
- regex
- multi-keyword search
- closed shadow root support
- Edge/Firefox
- site rules
- paid Pro tier
- import/export settings

---

# 57. Explicit non-goals

The MVP is not:

- a replacement for Chrome's entire Find Bar,
- a full browser search engine,
- an accessibility audit tool,
- a DOM inspector,
- a web scraper,
- a crawler,
- an AI assistant,
- a document search engine,
- a GitHub-only extension,
- a form tool,
- a text editor,
- an automation framework.

Do not implement generality “for future flexibility” unless required for P0.

---

# 58. Known limitations to expose honestly

Document these in README and store draft:

1. Only loaded DOM text is searchable.
2. Virtualized/unmounted content is not searchable.
3. P0 does not click “Load more”.
4. Cross-origin iframe content is not searched.
5. Closed shadow roots are not searched.
6. PDF viewer pages are unsupported.
7. Browser internal pages are unsupported.
8. Text split across multiple text nodes may not match as one phrase.
9. Some application-specific hidden states may be intentionally skipped for safety.
10. CSS techniques like `opacity:0`, zero height, clipping, and transforms are not generically force-revealed in P0.
11. Dynamic applications can invalidate search results after a search.
12. HiddenFind prioritizes safety over forcibly opening every possible component.

These are acceptable MVP limitations.

---

# 59. Suggested implementation sequence

Codex should implement roughly in this order.

## Phase 1 — scaffold

- package.json
- tsconfig
- esbuild script
- static manifest
- popup shell
- content entry
- shared types

Exit condition:

```bash
npm run build
```

produces loadable extension.

## Phase 2 — messaging

- active tab lookup
- injection
- singleton runtime
- ping
- typed message protocol

Exit condition:

Popup says content runtime is available on normal HTTPS page and shows friendly error on unsupported page.

## Phase 3 — search

- TreeWalker
- excluded elements
- substring occurrences
- open shadow roots
- result cap
- context snippets

Exit condition:

Search returns deterministic results on manual fixture.

## Phase 4 — classification

- details
- hidden
- aria-hidden
- aria-expanded relationship
- computed display
- visibility
- content-visibility
- labels

Exit condition:

Fixture results correctly report hidden vs visible.

## Phase 5 — reveal + restore

- mutation journal
- semantic reveal
- style reveal
- rollback
- full restore

Exit condition:

Every supported hidden fixture reveals and restores.

## Phase 6 — highlight/navigation

- Range
- CSS Highlight
- scrolling
- Next
- Previous
- wrap around
- stale node handling

Exit condition:

Three hidden matches can be navigated safely.

## Phase 7 — polish

- popup states
- accessibility
- icons
- README
- privacy
- store listing
- tests

Exit condition:

`npm run check` passes.

---

# 60. Acceptance criteria

The project must meet all of the following.

## 60.1 Installation

- `npm run build` succeeds from clean checkout after install.
- `dist/` loads via Chrome Developer Mode.
- toolbar action opens popup.

## 60.2 Permissions

Manifest contains only:

```text
activeTab
scripting
```

for MVP.

No `<all_urls>`.

## 60.3 Search

Given a closed details section containing:

```text
authentication timeout
```

searching:

```text
authentication timeout
```

returns a hidden match.

## 60.4 Reveal

Selected details opens without calling `.click()`.

## 60.5 Locate

Match scrolls near viewport center.

## 60.6 Highlight

Matched text visibly highlighted.

## 60.7 Restore

Restore returns the details to closed state.

## 60.8 Nested restoration

If HiddenFind changes more than one ancestor, all changes restore in reverse order.

## 60.9 Existing state preserved

If a details element was already open before HiddenFind, Restore must not close it.

If a target lacked an inline `display` before HiddenFind, Restore must remove the temporary inline display instead of leaving a value behind.

## 60.10 No hidden result

A query that exists only in visible content reports visible matches but does not alter page.

## 60.11 No result

No-match search does not alter page.

## 60.12 Safety

No generic code path invokes arbitrary `.click()`.

No `innerHTML`.

## 60.13 Privacy

No production network calls.

## 60.14 Errors

Restricted page produces friendly popup state, not uncaught exception.

## 60.15 Tests

`npm run check` exits successfully.

---

# 61. Code quality expectations

This is a small extension.

Prefer:

- small focused modules,
- clear names,
- pure functions where possible,
- discriminated unions,
- `unknown` in error handling,
- explicit return types on public helpers,
- few dependencies.

Avoid:

- dependency injection frameworks,
- Redux-like state managers,
- elaborate event buses,
- generic plugin systems,
- premature adapter architecture,
- 15 abstract interfaces around a 5-line function.

The code should be easy for one developer to understand in one sitting.

---

# 62. Suggested core types

Codex may adapt these.

```ts
export type HiddenReason =
  | "closed-details"
  | "hidden-attribute"
  | "aria-hidden"
  | "aria-expanded"
  | "display-none"
  | "visibility-hidden"
  | "content-visibility-hidden"
  | "unsupported-container";

export interface TextOccurrence {
  node: Text;
  startOffset: number;
  endOffset: number;
  fullText: string;
  context: string;
}

export interface SearchMatch {
  id: string;
  occurrence: TextOccurrence;
  hidden: boolean;
  reasons: HiddenReason[];
  label: string | null;
  anchor: HTMLElement | null;
  revealPlan: RevealTarget[];
}

export interface SerializableMatchSummary {
  id: string;
  context: string;
  label: string | null;
  reasons: HiddenReason[];
}

export interface HiddenFindState {
  query: string;
  totalCount: number;
  hiddenCount: number;
  visibleCount: number;
  truncated: boolean;
  currentHiddenIndex: number | null;
  current: SerializableMatchSummary | null;
  pageModified: boolean;
}
```

Keep DOM node references in content script only.

Never attempt to send DOM nodes through Chrome messaging.

---

# 63. RevealTarget concept

Example:

```ts
export type RevealTarget =
  | {
      kind: "details";
      element: HTMLDetailsElement;
    }
  | {
      kind: "attribute";
      element: HTMLElement;
      name: "hidden" | "aria-hidden" | "aria-expanded";
      value?: string;
    }
  | {
      kind: "style";
      element: HTMLElement;
      property:
        | "display"
        | "visibility"
        | "content-visibility";
      value: string;
      priority: "important";
    }
  | {
      kind: "unsupported";
      element: HTMLElement;
      reason: string;
    };
```

Deduplicate reveal targets before applying.

---

# 64. Controller detection

For a region with id:

```html
<div id="panel-a" hidden>...</div>
```

search within same root for:

```css
[aria-controls]
```

Then split `aria-controls` by whitespace and find token equal to `panel-a`.

Do not create a selector using unsanitized ID interpolation if avoidable.

Prefer iterating candidate controls or use `CSS.escape()` if constructing selector.

Controller must be an `HTMLElement`.

If multiple controllers reference same panel, use the first sensible visible control for label/state.

Do not click any controller.

---

# 65. Result reveal anchor

Best anchor is usually:

```ts
occurrence.node.parentElement
```

After reveal, if parent has no box, walk upward until an element has a non-empty client rect.

Pseudo:

```ts
function findScrollableAnchor(
  node: Text
): HTMLElement | null
```

Try:

1. parent element,
2. ancestors,
3. nearest reveal container.

Avoid scrolling `body` unnecessarily.

---

# 66. Transactional reveal

Implement each selected reveal as a transaction.

Concept:

```ts
function revealMatch(
  session: SearchSession,
  match: SearchMatch
): RevealResult {
  const operationMutations: MutationEntry[] = [];

  try {
    applyRevealTargets(
      match.revealPlan,
      operationMutations
    );

    const range = resolveRange(match);

    // highlight + scroll

    session.mutations.push(
      ...operationMutations
    );

    return success;
  } catch (error) {
    restoreMutations(operationMutations);
    return failure;
  }
}
```

Shared mutations already applied from a previous result must not be added twice.

---

# 67. Restore semantics

Restore means:

> Undo what HiddenFind changed.

It does **not** mean:

> Reset the website to some guessed default.

This distinction is essential.

Never do:

```ts
element.removeAttribute("style")
```

unless HiddenFind itself created the entire style attribute and can prove it was previously absent.

Prefer property-level restoration.

---

# 68. Testing exact preservation

Example initial element:

```html
<div style="color: red; display: none !important; margin: 8px">
```

HiddenFind may temporarily set:

```text
display: revert !important
```

After Restore expected:

```text
color: red
display: none !important
margin: 8px
```

Do not lose unrelated properties.

---

# 69. Search state after Restore

After Restore:

```ts
pageModified = false
```

Keep:

- query,
- result counts,
- result array,
- current index.

If user presses Next:

- next match becomes current,
- reveal occurs,
- `pageModified = true`.

This makes restore reversible without forcing a re-search.

---

# 70. Starting a new search

New search MUST restore old page state first.

Sequence:

```text
HF_SEARCH(newQuery)
    ↓
restore active session mutations
    ↓
clear highlights
    ↓
discard session
    ↓
scan current DOM fresh
    ↓
create new session
    ↓
auto-reveal first hidden result if any
```

Even if old query equals new query, a fresh search is acceptable.

---

# 71. Auto reveal behavior

On a successful search with hidden results:

**P0 should automatically reveal the first hidden match.**

This delivers the product promise immediately.

No extra “Reveal” click is required in the MVP popup.

The popup should still expose Restore.

Future versions may add a preference for “find only” vs “auto reveal,” but not now.

---

# 72. Reasons shown to user

Do not expose technical noise by default.

Use friendly labels if needed.

Mapping:

```text
closed-details           → Collapsed section
hidden-attribute         → Hidden section
aria-hidden              → Hidden section
aria-expanded            → Collapsed control
display-none             → Hidden by page style
visibility-hidden        → Hidden by page style
content-visibility-hidden→ Hidden by page rendering
```

The UI does not need to list all reasons in normal state.

Technical reasons may be included in debug/tests/state.

---

# 73. Empty and whitespace query

Input:

```text
"     "
```

must not trigger DOM scan.

Popup:

```text
Enter text to search for.
```

No page change.

---

# 74. Huge result sets

If query is extremely common, e.g.:

```text
a
```

and result cap is reached:

```text
200+ matches found
```

Navigation only includes hidden matches among collected results.

Do not attempt to count the true total after cap.

---

# 75. International text

Basic Unicode strings must work because JS strings are UTF-16.

Manual fixture should include:

```text
隐藏内容测试
café résumé
Пример скрытого текста
```

MVP case-insensitive behavior can use standard JS `toLowerCase()`.

Do not implement advanced locale-aware collation.

---

# 76. Shadow root reveal

For open shadow-root matches:

- classification walks from text node through shadow tree,
- then crosses to host,
- can reveal hidden ancestors inside shadow root,
- can reveal hidden host ancestors in light DOM.

CSS Highlight API should be tested manually for open shadow-root ranges.

If highlight styling behaves differently inside a particular shadow root, ensure current match remains discoverable through scrolling and consider a safe fallback only if necessary.

Do not mutate shadow DOM structure.

---

# 77. CSS insertion

`content.css` may include only HiddenFind highlight-related rules.

Do not globally style arbitrary page classes/tags.

Names should be collision-resistant.

Example:

```text
hiddenfind-current
hiddenfind-all
```

If any data attributes/classes are ever required, prefix:

```text
data-hiddenfind-*
hf-*
```

Prefer not to add classes if inline property journal already solves reveal.

---

# 78. Browser page interaction promise

HiddenFind should be easy to explain to a reviewer:

> The extension temporarily reads and modifies the active page only after the user clicks the extension and performs a search. It reveals hidden DOM content containing the requested text and can restore the changes.

The code should visibly match this statement.

---

# 79. Store screenshot concept

Do not implement marketing screenshots programmatically unless easy.

But `STORE_LISTING.md` should describe the first screenshot:

```text
Before:

Chrome Ctrl+F
"authentication timeout"
0 / 0

After:

HiddenFind
✓ 1 hidden match
Inside: Advanced Settings

[highlighted result]
```

Primary headline:

```text
Find What Ctrl+F Misses
```

Secondary:

```text
Search collapsed and hidden page content.
```

---

# 80. Product metrics — not implemented

Do not add analytics to collect these.

If the developer wants to evaluate the product manually later, useful conceptual metrics would be:

- installs,
- weekly active users,
- search success rate,
- percentage of searches with hidden matches,
- Restore usage,
- store conversion.

But the MVP code must not collect them.

---

# 81. Future Pro boundary

Do not implement payments now.

Possible future Pro features:

- regex,
- multiple keywords,
- saved site rules,
- site adapters,
- advanced collapsed frameworks,
- import/export,
- lifetime license.

Core P0 hidden search should remain useful for free.

---

# 82. Failure scenarios Codex must think through

## Scenario A

Page removes matching node between search and Next.

Expected:

- skip or stale error,
- no crash.

## Scenario B

Page changes a style HiddenFind also changed.

Expected:

- Restore does not blindly overwrite a clearly different newer value where practical.

## Scenario C

One reveal ancestor is removed from DOM.

Expected:

- restore skips disconnected entry safely.

## Scenario D

CSS Highlight API registration throws unexpectedly.

Expected:

- extension still reveals and scrolls if possible,
- report controlled error or degrade safely.

## Scenario E

Cross-origin iframe contains query.

Expected:

- not found,
- no permission escalation.

## Scenario F

Text is inside an unloaded React virtual list.

Expected:

- not found,
- honest no-match message,
- no attempt to scrape network or click load.

## Scenario G

Search is run twice.

Expected:

- previous mutations restored before second search.

## Scenario H

Popup reopens on same page.

Expected:

- content runtime does not duplicate message listeners,
- `HF_GET_STATE` can return current session state if runtime still exists.

This is a useful P0 behavior: popup should attempt `HF_GET_STATE` after injection and render the existing session rather than always appearing blank.

If implementing this adds only modest complexity, it is REQUIRED.

---

# 83. Popup reopen state

Because popup closes whenever user interacts with the page, reopening should be coherent.

On popup open:

```text
ensure runtime
    ↓
HF_GET_STATE
```

If active content runtime has a session:

- populate query,
- show counts,
- show current result,
- show Restore if modified.

If no session:

- show initial state.

This state is in-memory only.

No `storage` permission required.

---

# 84. Content runtime initial state

Before any search:

```ts
{
  session: null
}
```

`HF_GET_STATE` should return a serializable idle state, not error.

`HF_NEXT`, `HF_PREVIOUS`, `HF_RESTORE` without session may return `NO_SESSION`.

---

# 85. Search root collection

Suggested:

```ts
function collectSearchRoots(
  root: Document | ShadowRoot
): (Document | ShadowRoot)[]
```

However, avoid pre-walking every element twice if unnecessary.

A recursive walker can:

- process current root text nodes,
- discover elements with open shadow roots,
- recurse.

Prevent duplicate shadow root visits using `WeakSet<ShadowRoot>`.

---

# 86. Excluded ancestor detection

Suggested:

```ts
const EXCLUDED_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "TEMPLATE"
]);
```

For each text node, climb only enough ancestors to know if excluded.

Because search can involve many nodes, optimize reasonably.

A TreeWalker filter can reject subtrees only when walking elements, but since using `SHOW_TEXT`, simple ancestor checks are acceptable for MVP.

Do not prematurely optimize before tests.

---

# 87. Search overlap

For query:

```text
ana
```

inside:

```text
banana
```

Choose non-overlapping occurrences for MVP.

Expected one occurrence starting at index 1, then continue after query length.

Document behavior if tested.

Overlapping matches are not necessary.

---

# 88. UI copy

Use English in the extension MVP unless developer intentionally localizes later.

Reason:

- Chrome Web Store initial developer audience,
- keeps code and store copy consistent,
- localization is out of scope.

Core strings:

```text
HiddenFind
Find what Ctrl+F misses
Search hidden text…
Find
Searching current page…
No matches found in the current page DOM.
No hidden matches found.
Chrome Ctrl+F should already be able to find these.
hidden match
hidden matches
visible match
visible matches
Inside:
Previous
Next
Restore page
Page restored.
The page changed. Search again.
HiddenFind can't run on this page.
100% local · Current page only
```

Implement plural handling cleanly.

---

# 89. Debug mode

Do not ship a visible debug panel.

If developers need debugging, a compile-time/local constant can enable limited console logs.

Production default must be off.

No debug permission.

---

# 90. Review checklist before final response from Codex

Codex must inspect its own work against this list.

### Product

- [ ] Product is still only HiddenFind.
- [ ] No AI.
- [ ] No backend.
- [ ] No unrelated features.

### Manifest

- [ ] MV3.
- [ ] activeTab.
- [ ] scripting.
- [ ] no `<all_urls>`.
- [ ] no unnecessary permission.
- [ ] no background unless justified.

### Search

- [ ] normal DOM text.
- [ ] hidden DOM text.
- [ ] open shadow DOM.
- [ ] excluded script/style/template.
- [ ] 200 result cap.

### Reveal

- [ ] details.
- [ ] hidden.
- [ ] aria-hidden.
- [ ] safe aria-expanded.
- [ ] display none.
- [ ] visibility hidden.
- [ ] content visibility hidden.
- [ ] no arbitrary clicks.

### Restore

- [ ] exact property restoration.
- [ ] reverse order.
- [ ] disconnected nodes safe.
- [ ] new search restores prior state.

### UX

- [ ] autofocus.
- [ ] Enter search.
- [ ] counts.
- [ ] auto reveal first hidden result.
- [ ] Next.
- [ ] Previous.
- [ ] Restore.
- [ ] popup reopen gets state.
- [ ] unsupported page message.

### Security/privacy

- [ ] no network.
- [ ] no eval.
- [ ] no innerHTML.
- [ ] no telemetry.
- [ ] no remote assets.
- [ ] page strings rendered via textContent.

### Quality

- [ ] strict TypeScript.
- [ ] tests.
- [ ] manual fixture.
- [ ] README.
- [ ] PRIVACY.
- [ ] STORE_LISTING.
- [ ] `npm run check` passes.
- [ ] `dist/` exists.

---

# 91. Final output expected from Codex

When Codex finishes implementing the repository, its final report should contain:

1. short implementation summary,
2. important files created,
3. permissions used,
4. tests run,
5. exact command results,
6. known limitations,
7. how to load `dist/` in Chrome.

Codex must not say the project is complete if `npm run check` is failing.

---

# 92. Final product statement

If implementation choices become ambiguous, return to this statement:

> **HiddenFind is a tiny Chrome extension that searches text hidden inside collapsed or hidden DOM content already present on the active page, safely reveals the selected match, scrolls to it, highlights it, and can restore the page.**

The product wins through:

- narrow scope,
- speed,
- safety,
- low permissions,
- local processing,
- immediate value.

The MVP should feel like a browser feature Chrome forgot to include, not like a miniature SaaS application.

---

# 93. Absolute rules summary

These rules override convenience:

```text
NO backend
NO AI
NO analytics
NO network
NO remote code
NO <all_urls>
NO arbitrary button clicks
NO innerHTML page rewriting
NO hidden persistence
NO virtualized-content overpromise
NO unrelated features

YES Manifest V3
YES activeTab
YES scripting
YES local processing
YES reversible mutations
YES Restore
YES tests
YES honest limitations
```

Build the smallest excellent implementation of this specification.
