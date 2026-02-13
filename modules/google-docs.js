/**
 * Module: Export to Google Docs
 *
 * Authenticates with Google via Chrome Identity API,
 * creates a new Google Doc, and populates it with conversation content.
 */

window.CGExport = window.CGExport || {};

(function () {
  'use strict';

  const DOCS_API = 'https://docs.googleapis.com/v1/documents';

  /**
   * Send a message to the background service worker and wait for a response.
   */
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

  /**
   * Convert HTML to plain text, preserving some structure.
   */
  function htmlToPlainText(html) {
    const container = document.createElement('div');
    container.innerHTML = html;

    function walk(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        return node.textContent;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return '';

      const tag = node.tagName.toLowerCase();
      let text = '';

      // Handle specific tags
      if (tag === 'br') return '\n';
      if (tag === 'pre') {
        const code = node.querySelector('code');
        return '\n' + (code || node).textContent + '\n';
      }

      // Recurse into children
      for (const child of node.childNodes) {
        text += walk(child);
      }

      // Add newlines around block elements
      if (['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote', 'tr'].includes(tag)) {
        text = '\n' + text.trim() + '\n';
      }
      if (tag === 'ul' || tag === 'ol' || tag === 'table') {
        text = '\n' + text;
      }

      return text;
    }

    let text = walk(container);
    // Normalize multiple newlines
    text = text.replace(/\n{3,}/g, '\n\n').trim();
    return text;
  }

  /**
   * Build the batchUpdate requests array for populating a Google Doc.
   * Google Docs API inserts text at an index, and we build in reverse order
   * to avoid recalculating indices.
   */
  function buildDocRequests(content) {
    const parts = [];

    // Build text and formatting in forward order
    // Title
    parts.push({ text: content.title + '\n\n', style: 'TITLE' });

    // Messages
    content.messages.forEach(function (msg, i) {
      const label = msg.role === 'user' ? 'User' : 'Assistant';
      parts.push({ text: label + '\n', style: 'HEADING_2', bold: true });

      const plainText = htmlToPlainText(msg.html);
      parts.push({ text: plainText + '\n', style: 'NORMAL_TEXT' });

      // Separator between messages
      if (i < content.messages.length - 1) {
        parts.push({ text: '\n', style: 'NORMAL_TEXT' });
      }
    });

    // Now build API requests
    // Google Docs batchUpdate inserts at index 1 (start of document body).
    // We insert in reverse to maintain correct ordering.
    const requests = [];
    let idx = 1; // Index 1 = start of document body

    // First pass: insert all text
    const fullText = parts.map(function (p) { return p.text; }).join('');
    requests.push({
      insertText: {
        location: { index: idx },
        text: fullText,
      },
    });

    // Second pass: apply paragraph styles and formatting
    let offset = idx;
    for (const part of parts) {
      const endOffset = offset + part.text.length;

      // Apply paragraph style
      if (part.style) {
        requests.push({
          updateParagraphStyle: {
            range: { startIndex: offset, endIndex: endOffset },
            paragraphStyle: { namedStyleType: part.style },
            fields: 'namedStyleType',
          },
        });
      }

      // Apply bold formatting
      if (part.bold) {
        requests.push({
          updateTextStyle: {
            range: { startIndex: offset, endIndex: offset + part.text.trimEnd().length },
            textStyle: { bold: true },
            fields: 'bold',
          },
        });
      }

      offset = endOffset;
    }

    return requests;
  }

  // Register the module
  window.CGExport.ModuleRegistry.register({
    id: 'google-docs',
    label: 'Google Docs',
    icon: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M4 1h7l4 4v12H4V1z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M11 1v4h4" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M6 9h6M6 11.5h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    type: 'export',
    fileExtension: null,

    async prepare() {
      try {
        const response = await sendMessage('google-auth');
        if (response && response.success) {
          return true;
        }
        if (response && response.error) {
          window.CGExport.Toast.error('Google authentication failed: ' + response.error);
        }
        return false;
      } catch (err) {
        window.CGExport.Toast.error('Google authentication failed: ' + err.message);
        return false;
      }
    },

    async execute(content, filename) {
      try {
        // Build the document content requests
        const requests = buildDocRequests(content);
        const docTitle = filename || 'ChatGPT Conversation';

        // Send to background to create and populate the doc
        const response = await sendMessage('google-docs-create', {
          title: docTitle,
          requests: requests,
        });

        if (response && response.success) {
          return { success: true, url: response.url };
        }

        return {
          success: false,
          error: (response && response.error) || 'Failed to create Google Doc',
        };
      } catch (err) {
        return { success: false, error: err.message };
      }
    },
  });
})();
