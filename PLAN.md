# Implementation Plan
## ChatGPT Export Chrome Extension — v2 POC

**Companion document:** [PRD.md](./PRD.md)

---

## Phase 1: Project Scaffolding & Extension Shell

- [ ] **1.1** Create the directory structure:
  ```
  /icons/
  /modules/
  /lib/
  /styles/
  ```
- [ ] **1.2** Create `manifest.json` (Manifest V3) with:
  - Extension name, version, description
  - `permissions`: `identity`, `activeTab`
  - `host_permissions`: `https://chatgpt.com/*`, `https://chat.openai.com/*`
  - `oauth2` section with placeholder client_id and required scopes
  - `content_scripts` entry pointing to `content.js` and `styles.css`, matching chatgpt.com and chat.openai.com
  - `background.service_worker` pointing to `background.js`
  - `web_accessible_resources` for bundled libraries
  - Icon references
- [ ] **1.3** Create placeholder `background.js` (service worker) with message listener skeleton
- [ ] **1.4** Create placeholder `content.js` with initialization function
- [ ] **1.5** Create `styles.css` with base styles for injected UI elements
- [ ] **1.6** Create placeholder icon files (16x16, 48x48, 128x128)
- [ ] **1.7** Verify the extension loads in Chrome (`chrome://extensions` → Load unpacked) without errors

---

## Phase 2: Module System (Generic Interface & Registry)

- [ ] **2.1** Create `modules/registry.js`:
  - Define the `ExportModule` interface/contract as a documented template
  - Implement the `ModuleRegistry` class with `register(module)`, `getAll()`, `getById(id)`, `getByType(type)` methods
  - Export a singleton registry instance
- [ ] **2.2** Create `modules/base-module.js`:
  - Base class or factory with default implementations for optional methods (`prepare()` returns true)
  - Validation logic to ensure required fields are present on registration
- [ ] **2.3** Verify registry works by registering a dummy test module

---

## Phase 3: Content Extraction Engine

- [ ] **3.1** Create `content-extractor.js`:
  - `extractAll()` — extract all conversation messages from the DOM
  - `extractSelected(selectedTurnIds)` — extract only selected messages
  - `extractSingle(turnElement)` — extract a single message
  - Each returns `{ title, messages: [{ role, html, text, turnIndex }] }`
- [ ] **3.2** Implement conversation title extraction:
  - Try to read from the page title or sidebar active conversation element
  - Fallback: first N characters of the first user message
- [ ] **3.3** Implement message extraction using stable selectors:
  - `article[data-testid^="conversation-turn-"]` for all turns
  - `[data-message-author-role]` attribute for role detection
  - `.markdown` or `.whitespace-pre-wrap` for content container
- [ ] **3.4** Implement content cloning and cleanup:
  - Clone content nodes to avoid mutating the live DOM
  - Remove citation annotations (`span[data-state]`)
  - Preserve code blocks, tables, lists, and other rich content
- [ ] **3.5** Add KaTeX math handling:
  - Detect `span.katex` elements
  - Extract LaTeX from `annotation[encoding="application/x-tex"]`
  - Replace with `$...$` (inline) or `$$...$$` (block)

---

## Phase 4: UI Injection — Toolbar

- [ ] **4.1** Create `ui/toolbar.js`:
  - Find the ChatGPT header area using `[data-testid="share-chat-button"]` as anchor
  - Build the toolbar container element
- [ ] **4.2** Dynamically generate export buttons from the module registry:
  - For each registered module, create an icon button
  - Attach click handler that determines scope (full conversation vs. selected) and triggers the module
- [ ] **4.3** Implement the Select All / Deselect toggle button
- [ ] **4.4** Implement the selection counter badge `(N)`
- [ ] **4.5** Add placeholder Info `(i)` button (non-functional in POC, shows tooltip "Coming soon")
- [ ] **4.6** Add placeholder Upgrade `($)` button (non-functional in POC, shows tooltip "Coming soon")
- [ ] **4.7** Style the toolbar to match ChatGPT's native UI (use ChatGPT's own CSS classes where possible)

---

## Phase 5: UI Injection — Message Selection

- [ ] **5.1** Create `ui/selection-manager.js`:
  - Track selected message turn indices in a `Set`
  - Provide `toggle(turnIndex)`, `selectAll()`, `deselectAll()`, `getSelected()`, `getCount()` methods
- [ ] **5.2** Add click handlers to each `article[data-testid^="conversation-turn-"]`:
  - On click, toggle selection state for that turn
  - Add/remove a visual selection class (blue checkmark overlay + highlight)
- [ ] **5.3** Update the toolbar selection counter badge in real time when selection changes
- [ ] **5.4** Style selected messages with a subtle highlight and checkmark indicator

---

## Phase 6: UI Injection — Per-Message Export Buttons

- [ ] **6.1** Create `ui/per-message-buttons.js`:
  - For each assistant message, find the action button container (near `button[data-testid="good-response-turn-action-button"]`)
  - Inject small export icon buttons (one per registered module)
- [ ] **6.2** Attach click handlers that extract the single message content and trigger the module's `execute()` method
- [ ] **6.3** Style per-message buttons to match ChatGPT's native action button styling (size, opacity on hover)

---

## Phase 7: SPA Navigation & Dynamic Content Handling

- [ ] **7.1** Implement URL change detection (MutationObserver on `document.body` watching for URL changes)
- [ ] **7.2** On navigation change: re-scan the DOM, re-inject toolbar, re-inject per-message buttons, reset selection state
- [ ] **7.3** Implement MutationObserver for new conversation turns (assistant responses appearing during streaming)
- [ ] **7.4** Wait for streaming completion (`[data-testid="result-streaming-indicator"]` removal) before enabling export on new messages
- [ ] **7.5** Inject per-message buttons on newly added assistant messages as they appear
- [ ] **7.6** Add defensive guards: validate nodes before processing, bail out if conversation container disappears

---

## Phase 8: Module — Download as Markdown

- [ ] **8.1** Bundle Turndown.js and turndown-plugin-gfm into `/lib/`
- [ ] **8.2** Create `modules/markdown.js`:
  - Register with the module registry (id: `markdown`, type: `download`, fileExtension: `md`)
  - `prepare()`: returns `true` (no setup needed)
  - `execute(content, filename)`:
    1. Initialize Turndown with GFM plugin
    2. Add custom rules for ChatGPT-specific elements (KaTeX, code blocks)
    3. Convert each message's HTML to Markdown
    4. Format output with `## User` / `## Assistant` headers and `---` separators
    5. Combine into a single Markdown string
    6. Trigger file download via `URL.createObjectURL()` + temporary `<a>` element
- [ ] **8.3** Test with various conversation types: code-heavy, table-heavy, math, mixed content

---

## Phase 9: Module — Download as PDF

- [ ] **9.1** Bundle jsPDF and jsPDF-AutoTable into `/lib/`
- [ ] **9.2** Create `modules/pdf.js`:
  - Register with the module registry (id: `pdf`, type: `download`, fileExtension: `pdf`)
  - `prepare()`: returns `true` (no setup needed)
  - `execute(content, filename)`:
    1. Create a jsPDF document instance (A4 size, portrait)
    2. Render conversation title as Heading 1
    3. For each message, render role label (bold) + content
    4. Handle code blocks: monospace font, gray background rectangle
    5. Handle tables: use jsPDF-AutoTable plugin
    6. Handle text wrapping, page breaks, and overflow
    7. Trigger download via `doc.save(filename)`
- [ ] **9.3** Implement a Markdown-to-PDF renderer:
  - Parse Markdown (from Turndown output) into blocks: paragraphs, headings, code blocks, lists, tables, blockquotes
  - Render each block type with appropriate jsPDF styling
- [ ] **9.4** Test with various conversation types and conversation lengths (edge cases: very long conversations, wide tables, deeply nested lists)

---

## Phase 10: Module — Export to Google Docs

- [ ] **10.1** Create `modules/google-docs.js`:
  - Register with the module registry (id: `google-docs`, type: `export`, fileExtension: `null`)
  - `prepare()`:
    1. Send message to background service worker to initiate OAuth
    2. Service worker calls `chrome.identity.getAuthToken({ interactive: true })`
    3. Return `true` if token obtained, `false` if user cancelled
  - `execute(content, filename)`:
    1. Send content + token to background service worker
    2. Service worker creates blank doc via `POST /v1/documents`
    3. Service worker populates doc via `POST /v1/documents/{id}:batchUpdate`
    4. Service worker applies formatting (headings, bold for role labels)
    5. Return `{ success: true, url: 'https://docs.google.com/document/d/...' }`
- [ ] **10.2** Implement background.js message handlers:
  - `action: 'google-auth'` — handles OAuth token acquisition
  - `action: 'google-docs-create'` — handles doc creation and population
  - `action: 'google-auth-switch'` — clears cached tokens and re-authenticates
- [ ] **10.3** Implement the 401 retry pattern:
  - If Docs API returns 401, call `removeCachedAuthToken`, re-acquire token, retry once
- [ ] **10.4** Implement success UI:
  - Show a toast/notification in the ChatGPT page with a clickable link to the new Google Doc
- [ ] **10.5** Add account switching support:
  - `clearAllCachedAuthTokens()` + revoke token on Google's server
  - Re-trigger `getAuthToken({ interactive: true })` to show account picker
- [ ] **10.6** Handle error states: network failure, API quota exceeded, insufficient permissions

---

## Phase 11: Notification / Feedback UI

- [ ] **11.1** Create `ui/toast.js`:
  - A simple, dismissable toast notification component
  - Injected at the bottom-right of the page (`position: fixed`, high z-index)
  - Supports: success (green), error (red), info (blue) states
  - Auto-dismiss after 5 seconds, or click to dismiss
- [ ] **11.2** Show toast on:
  - Successful download ("Downloaded as PDF" / "Downloaded as Markdown")
  - Successful Google Docs export ("Exported to Google Docs" with clickable link)
  - Errors ("Export failed: ..." with error details)
- [ ] **11.3** Show a loading spinner/state on the clicked export button while export is in progress

---

## Phase 12: Polish & Edge Cases

- [ ] **12.1** Handle empty conversations (no messages to export)
- [ ] **12.2** Handle conversations with only user messages (no assistant responses yet)
- [ ] **12.3** Handle very long conversations (test with 50+ messages)
- [ ] **12.4** Ensure extension doesn't break if ChatGPT updates their DOM structure:
  - Graceful degradation: if selectors don't match, show a non-intrusive error
  - Log warnings to console for debugging
- [ ] **12.5** Clean up event listeners and observers when appropriate (avoid memory leaks)
- [ ] **12.6** Test on both `chatgpt.com` and `chat.openai.com`
- [ ] **12.7** Verify total extension size is under 1 MB

---

## Phase 13: Documentation & Packaging

- [ ] **13.1** Write `README.md` with:
  - Project overview and purpose
  - Installation instructions (load unpacked extension)
  - Usage guide with screenshots
  - Architecture overview
  - How to add a new module (developer guide)
- [ ] **13.2** Add inline code comments on non-obvious logic
- [ ] **13.3** Create a `MODULES.md` developer guide:
  - Module interface specification
  - Step-by-step guide for creating a new module
  - Example: skeleton of a "WordPress export" module
- [ ] **13.4** Final commit and push to repository

---

## Dependency Summary

| Library | Version | Size (min) | Purpose | License |
|---------|---------|-----------|---------|---------|
| Turndown.js | latest | ~30 KB | HTML → Markdown conversion | MIT |
| turndown-plugin-gfm | latest | ~5 KB | GFM tables, strikethrough, task lists | MIT |
| jsPDF | latest | ~150 KB | PDF document generation | MIT |
| jsPDF-AutoTable | latest | ~50 KB | Table rendering in PDFs | MIT |
| **Total** | | **~235 KB** | | |

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| ChatGPT DOM changes break selectors | High | High | Use `data-testid` attributes (most stable); implement graceful degradation; log warnings |
| Google OAuth setup complexity | Medium | Medium | Use `chrome.identity.getAuthToken` (simplest path); document Cloud Console setup clearly |
| jsPDF formatting limitations | Medium | Low | Accept "good enough" formatting for POC; can upgrade to pdfmake or hybrid approach later |
| Content Security Policy blocks libraries | Low | High | All chosen libraries avoid `eval()`; tested for MV3 compatibility |
| Extension size exceeds 1 MB | Low | Low | Current estimate is ~235 KB for libraries; well under budget |
| ChatGPT uses `chat.openai.com` redirect | Low | Low | Both domains included in manifest host_permissions |

---

## Implementation Order Rationale

1. **Phases 1-2** (Scaffolding + Module System) lay the foundation everything else builds on
2. **Phase 3** (Content Extraction) is the core engine shared by all modules
3. **Phases 4-6** (UI) make the extension visible and interactive
4. **Phase 7** (SPA Handling) makes it reliable across navigation
5. **Phase 8** (Markdown) is the simplest module — validates the entire pipeline end-to-end
6. **Phase 9** (PDF) adds complexity in rendering but reuses the same content pipeline
7. **Phase 10** (Google Docs) adds the OAuth/remote-service dimension
8. **Phases 11-13** (Polish, Docs) refine the experience and prepare for handoff

Each phase produces a testable increment. After Phase 8, the extension is already usable for Markdown export.
