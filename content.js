/**
 * Content Script — Main entry point.
 *
 * Initializes the extension: injects UI, sets up observers for
 * SPA navigation and dynamic content.
 *
 * See INTERACTION-RULES.md for the full behavioral specification.
 */

window.CGExport = window.CGExport || {};

(function () {
  'use strict';

  var Toolbar = window.CGExport.Toolbar;
  var PerMessageButtons = window.CGExport.PerMessageButtons;
  var SelectionManager = window.CGExport.SelectionManager;
  var ContentExtractor = window.CGExport.ContentExtractor;

  var lastUrl = location.href;
  var mainObserver = null;
  var initRetryTimer = null;

  /**
   * Initialize all UI components.
   */
  function initUI() {
    Toolbar.inject();
    PerMessageButtons.injectAll();
    attachMessageClickHandlers();
  }

  /**
   * Tear down and reinitialize (e.g. after navigation).
   */
  function reinitUI() {
    Toolbar.remove();
    PerMessageButtons.removeAll();
    // Exit selection mode on navigation
    if (SelectionManager.isSelectionMode()) {
      SelectionManager.exitSelectionMode();
    }

    // Delay re-injection slightly to let React finish rendering
    clearTimeout(initRetryTimer);
    initRetryTimer = setTimeout(function () {
      initUI();
      // Retry once more after a longer delay if the toolbar didn't appear
      if (!document.getElementById('cgexport-toolbar')) {
        setTimeout(initUI, 1500);
      }
    }, 500);
  }

  /**
   * Attach click handlers on message areas for selection mode.
   * Rule 13: In selection mode, clicking anywhere on a message toggles selection.
   */
  function attachMessageClickHandlers() {
    var turns = document.querySelectorAll(ContentExtractor.SELECTORS.turn);
    turns.forEach(function (turnEl) {
      if (turnEl.hasAttribute('data-cgexport-clickable')) return;
      turnEl.setAttribute('data-cgexport-clickable', 'true');

      turnEl.addEventListener('click', function (e) {
        // Only respond in selection mode (Rule 13)
        if (!SelectionManager.isSelectionMode()) return;

        // Don't intercept clicks on the action row buttons/checkbox
        // (those have their own stopPropagation handlers)
        if (e.target.closest('.cgexport-action-row')) return;

        var testId = turnEl.getAttribute('data-testid') || '';
        var idx = parseInt(testId.replace('conversation-turn-', ''), 10);
        if (!isNaN(idx)) {
          SelectionManager.toggle(idx);
        }
      });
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
    var hasNewTurns = false;
    for (var i = 0; i < mutations.length; i++) {
      var mutation = mutations[i];
      for (var j = 0; j < mutation.addedNodes.length; j++) {
        var node = mutation.addedNodes[j];
        if (node.nodeType !== Node.ELEMENT_NODE) continue;

        // Check if the added node is a conversation turn
        var isTurn = node.matches && node.matches(ContentExtractor.SELECTORS.turn);
        var containsTurns = node.querySelectorAll && node.querySelectorAll(ContentExtractor.SELECTORS.turn).length > 0;

        if (isTurn || containsTurns) {
          hasNewTurns = true;
          break;
        }

        // Check if the share button appeared (page finished loading)
        var hasShareBtn = node.matches && node.matches('[data-testid="share-chat-button"]');
        var containsShareBtn = node.querySelector && node.querySelector('[data-testid="share-chat-button"]');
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
        attachMessageClickHandlers();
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
