/**
 * Content Script — Main entry point.
 *
 * Initializes the extension: injects UI, sets up observers for
 * SPA navigation and dynamic content.
 */

window.CGExport = window.CGExport || {};

(function () {
  'use strict';

  const Toolbar = window.CGExport.Toolbar;
  const PerMessageButtons = window.CGExport.PerMessageButtons;
  const SelectionManager = window.CGExport.SelectionManager;
  const ContentExtractor = window.CGExport.ContentExtractor;

  let lastUrl = location.href;
  let mainObserver = null;
  let initRetryTimer = null;

  /**
   * Initialize all UI components.
   */
  function initUI() {
    Toolbar.inject();
    PerMessageButtons.injectAll();
    attachSelectionHandlers();
  }

  /**
   * Tear down and reinitialize (e.g. after navigation).
   */
  function reinitUI() {
    Toolbar.remove();
    PerMessageButtons.removeAll();
    SelectionManager.deselectAll();

    // Delay re-injection slightly to let React finish rendering
    clearTimeout(initRetryTimer);
    initRetryTimer = setTimeout(function () {
      initUI();
      // Retry once more after a longer delay if the toolbar didn't appear
      // (React may still be rendering)
      if (!document.getElementById('cgexport-toolbar')) {
        setTimeout(initUI, 1500);
      }
    }, 500);
  }

  /**
   * Attach click-to-select handlers on conversation turns.
   */
  function attachSelectionHandlers() {
    const turns = document.querySelectorAll(ContentExtractor.SELECTORS.turn);
    turns.forEach(function (turnEl) {
      if (turnEl.hasAttribute('data-cgexport-selectable')) return;
      turnEl.setAttribute('data-cgexport-selectable', 'true');

      // Add a selection toggle overlay/checkbox
      const checkbox = document.createElement('div');
      checkbox.className = 'cgexport-checkbox';
      checkbox.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M13.3 4.3L6 11.6 2.7 8.3" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      checkbox.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        const testId = turnEl.getAttribute('data-testid') || '';
        const idx = parseInt(testId.replace('conversation-turn-', ''), 10);
        if (!isNaN(idx)) {
          SelectionManager.toggle(idx);
        }
      });

      // Position the checkbox relative to the turn
      turnEl.style.position = 'relative';
      turnEl.appendChild(checkbox);
    });
  }

  /**
   * Handle new nodes added to the DOM (new messages, navigation).
   */
  function handleMutations(mutations) {
    // Check for URL change (SPA navigation)
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      reinitUI();
      return;
    }

    // Check for new conversation turns
    let hasNewTurns = false;
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;

        // Check if the added node is a conversation turn
        const isTurn = node.matches && node.matches(ContentExtractor.SELECTORS.turn);
        const containsTurns = node.querySelectorAll && node.querySelectorAll(ContentExtractor.SELECTORS.turn).length > 0;

        if (isTurn || containsTurns) {
          hasNewTurns = true;
          break;
        }

        // Check if the share button appeared (page finished loading)
        const hasShareBtn = node.matches && node.matches('[data-testid="share-chat-button"]');
        const containsShareBtn = node.querySelector && node.querySelector('[data-testid="share-chat-button"]');
        if (hasShareBtn || containsShareBtn) {
          Toolbar.ensurePresent();
        }
      }
      if (hasNewTurns) break;
    }

    if (hasNewTurns) {
      // Wait a beat for the DOM to settle (streaming may still be active)
      setTimeout(function () {
        PerMessageButtons.injectAll();
        attachSelectionHandlers();
        Toolbar.ensurePresent();
      }, 300);
    }
  }

  /**
   * Start the MutationObserver.
   */
  function startObserver() {
    if (mainObserver) mainObserver.disconnect();

    mainObserver = new MutationObserver(handleMutations);
    mainObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  /**
   * Boot the extension.
   */
  function boot() {
    // Initial injection with retry (ChatGPT may still be rendering)
    function tryInit(attempt) {
      initUI();

      // Check if toolbar was successfully injected
      if (!document.getElementById('cgexport-toolbar') && attempt < 5) {
        setTimeout(function () { tryInit(attempt + 1); }, 1000 * attempt);
      }
    }

    tryInit(1);
    startObserver();

    console.log('CGExport: ChatGPT Export extension initialized');
  }

  // Start
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
