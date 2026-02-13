# ChatGPT Export — Chrome Extension

Export ChatGPT conversations as **Markdown**, **PDF**, or **Google Docs**.

## Features

- **Download as Markdown** — Clean GitHub Flavored Markdown with code blocks, tables, and math
- **Download as PDF** — Formatted PDF with syntax-highlighted code blocks and tables
- **Export to Google Docs** — Authenticates with your Google account and creates a new Doc
- **Three export scopes:**
  - Entire conversation (click toolbar buttons with nothing selected)
  - Selected messages (click individual messages to select, then export)
  - Single message (per-message buttons on each assistant response)
- **Modular architecture** — Adding new export formats requires only a single new file

## Installation (Development)

1. Clone this repository
2. Open Chrome and navigate to `chrome://extensions`
3. Enable **Developer mode** (toggle in the top-right)
4. Click **Load unpacked** and select the project directory
5. Navigate to [chatgpt.com](https://chatgpt.com) — the export toolbar will appear in the header

### Google Docs Setup

To use the Google Docs export, you need a Google Cloud project with the Docs API enabled:

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project (or select an existing one)
3. Enable the **Google Docs API** and **Google Drive API**
4. Go to **APIs & Services > Credentials**
5. Create an **OAuth 2.0 Client ID** (type: Chrome Extension)
6. Enter your extension's ID (shown on `chrome://extensions`)
7. Copy the Client ID and replace `PLACEHOLDER_CLIENT_ID` in `manifest.json`

## Usage

### Toolbar (Header)

The extension injects a toolbar next to ChatGPT's "Share" button:

| Button | Action |
|--------|--------|
| Google Docs icon | Export to Google Docs |
| PDF icon | Download as PDF |
| MD icon | Download as Markdown |
| Checkmark | Select All / Deselect All |
| (N) badge | Shows number of selected messages |
| (i) | Documentation (coming soon) |
| ($) | Premium features (coming soon) |

**When no messages are selected**, the export buttons export the entire conversation.
**When messages are selected**, they export only the selected messages.

### Per-Message Buttons

Small export buttons appear next to the copy/thumbs buttons on each assistant response. These always export just that single message.

### Selecting Messages

Click the checkbox that appears on the left side of any message (on hover) to toggle selection. Selected messages get a blue highlight and checkmark.

## Project Structure

```
manifest.json              Chrome extension manifest (MV3)
background.js              Service worker (Google OAuth + API calls)
content.js                 Main content script (initialization, observers)
content-extractor.js       DOM content extraction engine
styles.css                 All injected UI styles

modules/
  registry.js              Module interface and registration system
  markdown.js              Markdown download module
  pdf.js                   PDF download module
  google-docs.js           Google Docs export module

ui/
  toolbar.js               Header toolbar injection
  selection-manager.js     Message selection state management
  per-message-buttons.js   Per-message export button injection
  toast.js                 Toast notification component

lib/
  turndown.js              HTML-to-Markdown (Turndown.js v7.2.0)
  turndown-plugin-gfm.js   GFM plugin for Turndown
  jspdf.umd.min.js         PDF generation (jsPDF v2.5.2)
  jspdf.plugin.autotable.min.js  Table plugin for jsPDF

icons/
  icon16.png               Extension icon 16x16
  icon48.png               Extension icon 48x48
  icon128.png              Extension icon 128x128
```

## Architecture

All content scripts share a global namespace `window.CGExport` to avoid polluting the global scope. The load order in `manifest.json` ensures dependencies are available before dependents.

### Module System

Modules register themselves with `CGExport.ModuleRegistry.register()`. The toolbar and per-message buttons are generated dynamically from the registry — adding a new module automatically adds its buttons everywhere.

See [MODULES.md](./MODULES.md) for the full developer guide on creating new modules.

### Content Extraction

`CGExport.ContentExtractor` reads conversation data from the ChatGPT DOM using stable `data-testid` selectors. It handles:
- Message role detection (user vs. assistant)
- Rich content preservation (code blocks, tables, math)
- KaTeX → LaTeX conversion
- Content cloning (never mutates the live DOM)

### SPA Navigation

ChatGPT is a React SPA. The extension uses `MutationObserver` to detect:
- URL changes (conversation switching)
- New conversation turns (streaming responses)
- Share button appearance (page load complete)

On navigation, the UI is torn down and re-injected.

## Tech Stack

- **Vanilla JavaScript** — No framework, no build step
- **Manifest V3** — Modern Chrome extension APIs
- **Turndown.js** — HTML → Markdown conversion
- **jsPDF** — Client-side PDF generation
- **Google Docs REST API** — Document creation and formatting
- **Chrome Identity API** — OAuth 2.0 authentication

## License

[AGPL-3.0](./LICENSE)
