/**
 * Content Extractor — Reads conversation data from the ChatGPT DOM.
 */

window.CGExport = window.CGExport || {};

window.CGExport.ContentExtractor = (function () {
  'use strict';

  const SELECTORS = {
    turn: 'article[data-testid^="conversation-turn-"]',
    role: '[data-message-author-role]',
    content: '.markdown, .whitespace-pre-wrap',
    katex: 'span.katex',
    katexAnnotation: 'annotation[encoding="application/x-tex"]',
    citations: 'span[data-state]',
    shareButton: '[data-testid="share-chat-button"]',
    streaming: '[data-testid="result-streaming-indicator"]',
  };

  /**
   * Get the conversation title from the page.
   */
  function getTitle() {
    // Try the document title (ChatGPT sets it to the conversation title)
    const docTitle = document.title || '';
    // ChatGPT titles are usually "ChatGPT" for new chats, or the actual title
    if (docTitle && docTitle !== 'ChatGPT' && docTitle !== 'New chat') {
      // Remove trailing " | ChatGPT" or " - ChatGPT" if present
      return docTitle.replace(/\s*[\|\-]\s*ChatGPT\s*$/i, '').trim() || 'ChatGPT Conversation';
    }

    // Fallback: look for active conversation in sidebar
    const activeNav = document.querySelector('nav a[class*="bg-"]');
    if (activeNav) {
      const text = activeNav.textContent.trim();
      if (text) return text;
    }

    return 'ChatGPT Conversation';
  }

  /**
   * Generate a safe filename from the conversation title.
   */
  function generateFilename(title) {
    const safe = (title || 'ChatGPT Conversation')
      .replace(/[<>:"/\\|?*]+/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .substring(0, 80);
    return `ChatGPT - ${safe}`;
  }

  /**
   * Clean a cloned content node: remove citations, handle KaTeX, etc.
   */
  function cleanContent(clone) {
    // Remove citation annotations
    clone.querySelectorAll(SELECTORS.citations).forEach(el => {
      // Only remove if it looks like a citation link overlay, not regular content
      if (el.closest('a[href^="https://"]') || el.querySelector('a')) {
        // Keep the text, remove the state wrapper
      } else if (el.textContent.trim() === '') {
        el.remove();
      }
    });

    // Convert KaTeX to LaTeX notation
    clone.querySelectorAll(SELECTORS.katex).forEach(katexEl => {
      const annotation = katexEl.querySelector(SELECTORS.katexAnnotation);
      if (annotation) {
        const latex = annotation.textContent;
        const isBlock = katexEl.closest('.katex-display');
        const replacement = document.createTextNode(
          isBlock ? `$$${latex}$$` : `$${latex}$`
        );
        katexEl.replaceWith(replacement);
      }
    });

    return clone;
  }

  /**
   * Extract data from a single turn article element.
   */
  function extractTurn(turnEl) {
    const roleEl = turnEl.querySelector(SELECTORS.role);
    if (!roleEl) return null;

    const role = roleEl.getAttribute('data-message-author-role');
    if (role !== 'user' && role !== 'assistant') return null;

    const contentEl = turnEl.querySelector(SELECTORS.content);
    if (!contentEl) return null;

    // Clone to avoid mutating the live DOM
    const clone = contentEl.cloneNode(true);
    cleanContent(clone);

    // Get the turn index from the data-testid
    const testId = turnEl.getAttribute('data-testid') || '';
    const turnIndex = parseInt(testId.replace('conversation-turn-', ''), 10) || 0;

    return {
      role,
      html: clone.innerHTML,
      text: clone.textContent.trim(),
      turnIndex,
    };
  }

  /**
   * Extract all messages from the current conversation.
   */
  function extractAll() {
    const turns = document.querySelectorAll(SELECTORS.turn);
    const messages = [];

    turns.forEach(turnEl => {
      const msg = extractTurn(turnEl);
      if (msg) messages.push(msg);
    });

    return {
      title: getTitle(),
      messages,
    };
  }

  /**
   * Extract only selected messages by their turn indices.
   */
  function extractSelected(selectedIndices) {
    const turns = document.querySelectorAll(SELECTORS.turn);
    const messages = [];

    turns.forEach(turnEl => {
      const testId = turnEl.getAttribute('data-testid') || '';
      const idx = parseInt(testId.replace('conversation-turn-', ''), 10) || 0;
      if (selectedIndices.has(idx)) {
        const msg = extractTurn(turnEl);
        if (msg) messages.push(msg);
      }
    });

    return {
      title: getTitle(),
      messages,
    };
  }

  /**
   * Extract a single message from an article element.
   */
  function extractSingle(turnEl) {
    const msg = extractTurn(turnEl);
    if (!msg) return { title: getTitle(), messages: [] };

    return {
      title: getTitle(),
      messages: [msg],
    };
  }

  /**
   * Check if a response is currently streaming.
   */
  function isStreaming() {
    return !!document.querySelector(SELECTORS.streaming);
  }

  return {
    SELECTORS,
    getTitle,
    generateFilename,
    extractAll,
    extractSelected,
    extractSingle,
    isStreaming,
  };
})();
