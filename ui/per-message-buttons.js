/**
 * Per-Message Buttons — Injects a selection checkbox on every message
 * (both user and assistant), inline with ChatGPT's own action icons.
 *
 * See INTERACTION-RULES.md for the full behavioral specification.
 *
 * The checkbox is appended to ChatGPT's native action button row
 * (the row with copy, thumbs up/down, share, etc.) so it appears
 * inline and right-aligned with those controls.
 *
 * Normal mode:  checkbox empty, clicking it enters selection mode
 * Selection mode: clicking checkbox toggles message selection
 */

window.CGExport = window.CGExport || {};

window.CGExport.PerMessageButtons = (function () {
  'use strict';

  var MARKER_ATTR = 'data-cgexport-buttons';

  /** SVG for an empty checkbox */
  var CHECKBOX_EMPTY = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="1" width="14" height="14" rx="3" stroke="currentColor" stroke-width="1.5"/></svg>';

  /**
   * Get the turn index from an article element.
   */
  function getTurnIndex(turnEl) {
    var testId = turnEl.getAttribute('data-testid') || '';
    return parseInt(testId.replace('conversation-turn-', ''), 10);
  }

  /**
   * Create the checkbox button for per-message selection.
   * Styled to match ChatGPT's own action buttons.
   */
  function createCheckbox(turnEl) {
    var cb = document.createElement('button');
    cb.className = 'cgexport-msg-checkbox';
    cb.title = 'Select message';
    cb.innerHTML = CHECKBOX_EMPTY;
    cb.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var idx = getTurnIndex(turnEl);
      if (!isNaN(idx)) {
        window.CGExport.SelectionManager.checkMessage(idx);
      }
    });
    return cb;
  }

  /**
   * Find ChatGPT's native action button container for a turn.
   *
   * For assistant messages: the row with copy/thumbs-up/thumbs-down buttons.
   * For user messages: the row with copy/edit buttons.
   *
   * We look for known button patterns and return their parent container.
   */
  function findNativeActionContainer(turnEl, role) {
    var container = null;

    if (role === 'assistant') {
      // Look for the copy button or thumbs-up button in assistant messages
      var copyBtn = turnEl.querySelector('button[data-testid="copy-turn-action-button"]');
      if (copyBtn) {
        container = copyBtn.parentElement;
      }
      if (!container) {
        var thumbsUp = turnEl.querySelector('button[data-testid="good-response-turn-action-button"]');
        if (thumbsUp) {
          container = thumbsUp.parentElement;
        }
      }
    } else if (role === 'user') {
      // Look for the edit button in user messages
      var editBtn = turnEl.querySelector('button[data-testid="edit-turn-action-button"]');
      if (editBtn) {
        container = editBtn.parentElement;
      }
      // Fallback: look for any button container within the user message area
      if (!container) {
        var copyBtn = turnEl.querySelector('button[data-testid="copy-turn-action-button"]');
        if (copyBtn) {
          container = copyBtn.parentElement;
        }
      }
    }

    return container;
  }

  /**
   * Inject the checkbox on a single turn.
   * Works for both user and assistant messages.
   */
  function injectOnTurn(turnEl) {
    // Skip if already injected
    if (turnEl.hasAttribute(MARKER_ATTR)) return;

    // Must have a role (user or assistant)
    var roleEl = turnEl.querySelector('[data-message-author-role]');
    if (!roleEl) return;
    var role = roleEl.getAttribute('data-message-author-role');
    if (role !== 'user' && role !== 'assistant') return;

    // Find ChatGPT's native action container
    var actionContainer = findNativeActionContainer(turnEl, role);
    if (!actionContainer) return; // Buttons haven't rendered yet; observer will retry

    // Create and append checkbox
    var cb = createCheckbox(turnEl);
    actionContainer.appendChild(cb);

    // Mark as injected
    turnEl.setAttribute(MARKER_ATTR, 'true');

    // Apply current selection mode state
    var selection = window.CGExport.SelectionManager;
    if (selection.isSelectionMode()) {
      var idx = getTurnIndex(turnEl);
      if (!isNaN(idx) && selection.isSelected(idx)) {
        cb.classList.add('cgexport-msg-checkbox-checked');
      }
    }
  }

  /**
   * Inject checkboxes on all existing turns.
   */
  function injectAll() {
    var turns = document.querySelectorAll(
      window.CGExport.ContentExtractor.SELECTORS.turn
    );
    turns.forEach(function (turnEl) { injectOnTurn(turnEl); });
  }

  /**
   * Remove all injected checkboxes (e.g. on navigation reset).
   */
  function removeAll() {
    document.querySelectorAll('.cgexport-msg-checkbox').forEach(function (el) { el.remove(); });
    document.querySelectorAll('[' + MARKER_ATTR + ']').forEach(function (el) {
      el.removeAttribute(MARKER_ATTR);
    });
  }

  return { injectOnTurn: injectOnTurn, injectAll: injectAll, removeAll: removeAll };
})();
