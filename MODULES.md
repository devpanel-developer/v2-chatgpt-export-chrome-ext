# Module Developer Guide

This document explains how to create new export modules for the ChatGPT Export extension.

## Module Interface

Every module must implement these fields:

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | string | Yes | Unique identifier (e.g. `'wordpress'`) |
| `label` | string | Yes | Display label for buttons (e.g. `'WordPress'`) |
| `icon` | string | Yes | SVG markup for the button icon (18x18 viewBox) |
| `type` | string | Yes | `'download'` (local file) or `'export'` (remote service) |
| `fileExtension` | string\|null | No | File extension for downloads (e.g. `'docx'`), `null` for exports |
| `prepare()` | async function | No | Pre-export step (auth, config). Return `true` to proceed, `false` to abort. Defaults to `() => true`. |
| `execute(content, filename)` | async function | Yes | Perform the export. Returns `{ success, url?, error? }` |

### Content Object

The `content` parameter passed to `execute()`:

```javascript
{
  title: "Conversation title",
  messages: [
    {
      role: "user",        // or "assistant"
      html: "<p>...</p>",  // Original HTML from the ChatGPT DOM (cleaned)
      text: "...",         // Plain text content
      turnIndex: 3         // Position in the conversation
    },
    // ... more messages
  ]
}
```

### Result Object

The object returned by `execute()`:

```javascript
// Success (download module)
{ success: true }

// Success (export module — with link)
{ success: true, url: "https://docs.google.com/..." }

// Failure
{ success: false, error: "Description of what went wrong" }
```

## Creating a New Module

### Step 1: Create the Module File

Create a new file in `modules/`, e.g. `modules/wordpress.js`:

```javascript
window.CGExport = window.CGExport || {};

(function () {
  'use strict';

  window.CGExport.ModuleRegistry.register({
    id: 'wordpress',
    label: 'WordPress',
    icon: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><!-- your SVG --></svg>',
    type: 'export',
    fileExtension: null,

    async prepare() {
      // Prompt for WordPress site URL and credentials
      // Return true if ready, false to cancel
      return true;
    },

    async execute(content, filename) {
      try {
        // Convert content and publish via WordPress REST API
        // ...
        return { success: true, url: 'https://yoursite.com/post/123' };
      } catch (err) {
        return { success: false, error: err.message };
      }
    },
  });
})();
```

### Step 2: Register in manifest.json

Add your file to the `content_scripts.js` array in `manifest.json`, **after** `modules/registry.js` and **before** `content.js`:

```json
"js": [
  "modules/registry.js",
  "content-extractor.js",
  "ui/selection-manager.js",
  "ui/toast.js",
  "ui/toolbar.js",
  "ui/per-message-buttons.js",
  "modules/markdown.js",
  "modules/pdf.js",
  "modules/google-docs.js",
  "modules/wordpress.js",    // <-- your new module
  "content.js"
]
```

That's it. The toolbar and per-message buttons will automatically include a button for your new module.

### Step 3: Background Script (if needed)

If your module needs to make cross-origin API calls or handle authentication, add message handlers in `background.js`:

```javascript
chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  if (message.action === 'wordpress-publish') {
    // Handle the API call here
    handleWordPressPublish(message, sendResponse);
    return true; // async response
  }
});
```

Then send messages from your module:

```javascript
function sendMessage(action, data) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(
      Object.assign({ action: action }, data),
      function (response) {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve(response);
        }
      }
    );
  });
}
```

## Available Utilities

From within your module, you can use:

- `window.CGExport.Toast.success(msg)` / `.error(msg)` / `.info(msg)` — Show notifications
- `window.CGExport.ContentExtractor.generateFilename(title)` — Generate a safe filename
- `chrome.runtime.sendMessage()` — Communicate with the background service worker

## Module Type Guidelines

### Download Modules (`type: 'download'`)

- Transform content locally (no network calls)
- Trigger a file download via `URL.createObjectURL()` + `<a>` click
- `prepare()` can return `true` immediately
- No `url` in the result object

### Export Modules (`type: 'export'`)

- Send content to a remote service
- `prepare()` should handle authentication (OAuth, API keys, etc.)
- `execute()` should return a `url` pointing to the created resource
- Use `background.js` for cross-origin API calls
- Handle token expiry and re-authentication
