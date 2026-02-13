# Product Requirements Document (PRD)
## ChatGPT Export Chrome Extension — v2 POC

**Version:** 0.1.0 (Proof of Concept)
**Last Updated:** 2026-02-13
**License:** AGPL-3.0

---

## 1. Overview

A Chrome browser extension that adds export functionality to the ChatGPT web interface (chatgpt.com). Users can export ChatGPT conversations — in full, by selection, or per-message — as Markdown files, PDF documents, or Google Docs.

The extension injects a toolbar into the ChatGPT header and per-message action buttons alongside each assistant response, mirroring the UX of the existing v1 extension while building on a new, modular architecture designed for future extensibility.

---

## 2. Goals

### POC Goals
- Validate the Chrome extension architecture and module system
- Deliver three working export modules: Markdown (download), PDF (download), Google Docs (export)
- Prove the message selection and per-message export UX patterns
- Establish the generic module interface/registry for future modules

### Future Goals (Post-POC)
- Export to WordPress (paid, requires CMS plugin)
- Export to Drupal (paid, requires CMS plugin)
- Download as Word (.docx)
- Support for Firefox, Safari, Edge, and other browsers
- Subscription/payment integration for paid export modules
- Info (i) page linking to documentation
- Upgrade ($) page for premium features

---

## 3. Target Users

- ChatGPT users who want to save, share, or archive their conversations
- Professionals who need conversations in standard document formats
- Researchers and writers who want to move ChatGPT content into Google Docs for further editing

---

## 4. User Experience

### 4.1 Toolbar (Top of Page)

A toolbar is injected into the ChatGPT header area, positioned near the existing "Share" button. The toolbar contains:

| Element | Icon/Label | Behavior |
|---------|-----------|----------|
| Google Docs button | "G" icon | Exports to Google Docs (triggers OAuth if needed) |
| PDF button | PDF icon | Downloads conversation as PDF |
| Markdown button | "MD" icon | Downloads conversation as Markdown (.md) |
| Select All / Deselect | Checkmark icon | Toggles selection of all messages |
| Selection counter | "(N)" badge | Shows count of currently selected messages |
| Info button | "(i)" icon | Links to documentation page (placeholder in POC) |
| Upgrade button | "$" icon | Links to upgrade/pricing page (placeholder in POC) |

**Toolbar export behavior:**
- **No messages selected:** Export buttons export the **entire conversation**
- **Messages selected:** Export buttons export **only the selected messages**

### 4.2 Per-Message Export Buttons

Small icon buttons (G, PDF, MD) are injected alongside the existing ChatGPT action buttons (copy, thumbs up/down) at the bottom of each **assistant** response. Clicking a per-message button exports **only that single message**.

### 4.3 Message Selection

Users can click on individual conversation messages (both user and assistant) to toggle selection. Selected messages display a visual indicator (blue checkmark overlay). The selection counter badge in the toolbar updates in real time.

### 4.4 File Naming

All exports use an auto-generated filename derived from the conversation title or first user message. Format: `ChatGPT - {conversation_title}` with appropriate file extension. Users are expected to rename files themselves if needed.

---

## 5. Functional Requirements

### 5.1 Content Extraction

| ID | Requirement |
|----|------------|
| CE-1 | Extract conversation content from the ChatGPT DOM using stable `data-testid` and `data-message-author-role` attributes |
| CE-2 | Support extracting: full conversation, selected messages only, or a single message |
| CE-3 | Preserve message structure: distinguish user messages from assistant messages |
| CE-4 | Preserve rich content: headings, bold/italic, code blocks (with language), tables, lists, blockquotes, links, images |
| CE-5 | Handle KaTeX math content (convert back to LaTeX notation) |
| CE-6 | Handle dynamic content loading via MutationObserver (ChatGPT is an SPA) |
| CE-7 | Re-inject toolbar and per-message buttons when navigating between conversations |
| CE-8 | Detect streaming state and wait for response completion before allowing export |

### 5.2 Module: Download as Markdown

| ID | Requirement |
|----|------------|
| MD-1 | Convert extracted HTML content to clean GitHub Flavored Markdown using Turndown.js |
| MD-2 | Preserve fenced code blocks with language identifiers |
| MD-3 | Preserve GFM tables |
| MD-4 | Preserve task lists, strikethrough, and other GFM extensions |
| MD-5 | Format output with clear "User:" / "Assistant:" message attribution |
| MD-6 | Trigger browser download of the .md file |

### 5.3 Module: Download as PDF

| ID | Requirement |
|----|------------|
| PDF-1 | Generate a PDF document from extracted conversation content |
| PDF-2 | Include conversation title as a heading |
| PDF-3 | Visually distinguish user messages from assistant messages (labels, styling) |
| PDF-4 | Render code blocks with monospace font and background shading |
| PDF-5 | Render tables with proper grid layout |
| PDF-6 | Handle page breaks cleanly (avoid splitting code blocks or paragraphs mid-page) |
| PDF-7 | Produce selectable/searchable text (not rasterized images) |
| PDF-8 | Trigger browser download of the .pdf file |

### 5.4 Module: Export to Google Docs

| ID | Requirement |
|----|------------|
| GD-1 | Authenticate with Google via Chrome's `chrome.identity` API (OAuth 2.0) |
| GD-2 | Show the Google account picker so users can choose which account to use |
| GD-3 | Create a new Google Doc in the user's Google Drive |
| GD-4 | Populate the document with conversation content using the Google Docs API `batchUpdate` |
| GD-5 | Apply basic formatting: title heading, message attribution, bold for speaker labels |
| GD-6 | After successful export, provide a clickable link to the new Google Doc |
| GD-7 | Handle token expiry and re-authentication gracefully (401 retry pattern) |
| GD-8 | Support account switching (clear cached tokens and re-trigger account picker) |

### 5.5 Module System (Generic Interface)

| ID | Requirement |
|----|------------|
| MS-1 | All export modules implement a common interface/contract |
| MS-2 | Modules self-register via a central registry |
| MS-3 | Each module declares: id, label, icon, type (download vs. export), supported scopes (conversation, selection, single message) |
| MS-4 | Each module can optionally declare a pre-export step (e.g., authentication, configuration) |
| MS-5 | The toolbar and per-message buttons are dynamically generated from the module registry |
| MS-6 | Adding a new module requires only: creating the module file and registering it — no changes to core UI code |

---

## 6. Technical Architecture

### 6.1 Extension Structure (Manifest V3)

```
manifest.json          — Extension manifest (MV3)
background.js          — Service worker (handles Google OAuth, message routing)
content.js             — Content script (DOM interaction, UI injection, content extraction)
styles.css             — Injected styles for toolbar and selection UI
modules/
  registry.js          — Module registry and interface definition
  markdown.js          — Markdown download module
  pdf.js               — PDF download module
  google-docs.js       — Google Docs export module
lib/
  turndown.js          — HTML-to-Markdown library (bundled)
  turndown-plugin-gfm.js — GFM plugin for Turndown (bundled)
  jspdf.js             — PDF generation library (bundled)
  jspdf-autotable.js   — Table plugin for jsPDF (bundled)
icons/
  icon16.png           — Extension icon 16x16
  icon48.png           — Extension icon 48x48
  icon128.png          — Extension icon 128x128
```

### 6.2 Permissions

```json
{
  "permissions": ["identity", "activeTab"],
  "host_permissions": ["https://chatgpt.com/*", "https://chat.openai.com/*"],
  "oauth2": {
    "client_id": "<Google Cloud Console client ID>",
    "scopes": [
      "https://www.googleapis.com/auth/documents",
      "https://www.googleapis.com/auth/drive.file"
    ]
  }
}
```

### 6.3 Technology Choices

| Component | Technology | Rationale |
|-----------|-----------|-----------|
| HTML-to-Markdown | Turndown.js + GFM plugin (~35 KB) | Purpose-built, lightweight, extensible, MV3 compatible |
| PDF generation | jsPDF + jsPDF-AutoTable (~200 KB) | No `eval()`, selectable text output, runs anywhere, small bundle |
| Markdown-to-PDF rendering | Custom renderer using jsPDF API | Avoids jspdf-md-renderer dependency issues; gives full control over formatting |
| Google Docs API | REST API via `fetch()` | Direct API calls, no SDK needed, minimal code |
| Google OAuth | `chrome.identity.getAuthToken()` | Simplest approach for Chrome-only extension; built-in token caching |
| DOM observation | MutationObserver | Required for SPA navigation and dynamic content |
| Content extraction | Vanilla JS with `data-testid` selectors | Most stable selectors; no framework dependency |
| Build system | None (vanilla JS, direct file loading) | Simplest possible setup for POC; no bundler complexity |

### 6.4 Content Extraction Strategy

The content script uses these **stable** DOM selectors:
- `article[data-testid^="conversation-turn-"]` — all conversation turns
- `[data-message-author-role="assistant"]` — assistant messages
- `[data-message-author-role="user"]` — user messages
- `[data-testid="share-chat-button"]` — share button (toolbar injection anchor)
- `button[data-testid="good-response-turn-action-button"]` — action button area (per-message button injection anchor)

### 6.5 Communication Flow

```
Content Script                    Service Worker (background.js)
     |                                      |
     |-- Extract content from DOM           |
     |-- Transform via module               |
     |                                      |
     |-- [For downloads: trigger download directly]
     |                                      |
     |-- [For Google Docs:]                 |
     |   chrome.runtime.sendMessage() ----> |
     |                                      |-- getAuthToken()
     |                                      |-- Create doc via Docs API
     |                                      |-- Populate via batchUpdate
     |   <---- chrome.runtime.sendMessage() |
     |-- Show success link to user          |
```

---

## 7. Module Interface Specification

```javascript
/**
 * Every export module must implement this interface.
 */
const ExportModule = {
  /** Unique module identifier */
  id: 'string',

  /** Display label for UI buttons */
  label: 'string',

  /** Icon identifier or SVG markup */
  icon: 'string',

  /** Module type: 'download' (local file) or 'export' (remote service) */
  type: 'download' | 'export',

  /** File extension for download modules (e.g., 'md', 'pdf') */
  fileExtension: 'string' | null,

  /**
   * Optional pre-export step (e.g., authentication, configuration).
   * Returns true if ready to proceed, false to abort.
   */
  prepare: async () => boolean,

  /**
   * Execute the export.
   * @param {Object} content - Extracted conversation content
   * @param {string} content.title - Conversation title
   * @param {Array} content.messages - Array of { role, html, text } objects
   * @param {string} filename - Suggested filename (without extension)
   * @returns {Object} result - { success, url?, error? }
   */
  execute: async (content, filename) => Object,
};
```

---

## 8. Non-Functional Requirements

| Requirement | Target |
|------------|--------|
| Extension size | < 1 MB (total bundled) |
| Export speed (Markdown) | < 1 second |
| Export speed (PDF) | < 3 seconds for typical conversations |
| Export speed (Google Docs) | < 5 seconds (network dependent) |
| Browser support (POC) | Chrome 120+ (Manifest V3) |
| ChatGPT compatibility | chatgpt.com and chat.openai.com |
| Offline capability | Markdown and PDF work offline; Google Docs requires network |

---

## 9. Out of Scope (POC)

- Word (.docx) download module
- WordPress export module
- Drupal export module
- Other browser support (Firefox, Safari, Edge)
- Subscription/payment system
- Extension popup page
- Options/settings page
- Conversation history or batch export
- Documentation page (info button is a placeholder)
- Upgrade page (upgrade button is a placeholder)
- Dark mode / theme support
- Internationalization (i18n)
- Analytics or telemetry

---

## 10. Future Module Roadmap

| Priority | Module | Type | Auth Method | Notes |
|----------|--------|------|-------------|-------|
| P1 | Download as Word (.docx) | Download | None | Uses docx.js library |
| P2 | Export to WordPress | Export | REST API + Application Password | Requires companion WP plugin |
| P2 | Export to Drupal | Export | REST API + OAuth/Basic Auth | Requires companion Drupal module |
| P3 | Export to Notion | Export | Notion OAuth | Community-requested |
| P3 | Export to Obsidian | Download | None | Markdown with frontmatter |

WordPress, Drupal, and other remote export modules will be **paid features** requiring a subscription, with corresponding CMS plugins/modules for the target platforms.

---

## 11. Success Criteria (POC)

1. Extension installs and activates on chatgpt.com without errors
2. Toolbar renders correctly in the ChatGPT header area
3. Per-message export buttons appear on all assistant responses
4. Message selection (click to select, counter badge, select all) works reliably
5. Markdown export produces clean, well-formatted .md files
6. PDF export produces readable, selectable-text PDF documents
7. Google Docs export successfully authenticates, creates a doc, and returns a working link
8. All three export scopes work: full conversation, selected messages, single message
9. Extension survives SPA navigation (switching between conversations)
10. Total extension bundle size is under 1 MB
