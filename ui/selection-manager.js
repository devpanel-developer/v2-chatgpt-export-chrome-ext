/**
 * Selection Manager — Tracks selection mode and which messages are selected.
 *
 * See INTERACTION-RULES.md for the full behavioral specification.
 *
 * Two modes:
 *   - Normal mode (selectionMode OFF): per-message export buttons active, no selections
 *   - Selection mode (selectionMode ON): per-message buttons disabled, click messages to select
 *
 * Selection mode enters when:
 *   - A per-message checkbox is clicked (that message becomes the first selection)
 *   - The toolbar checkmark is clicked
 *
 * Selection mode exits when:
 *   - The toolbar checkmark is clicked again
 *   - All messages are individually deselected (count reaches 0)
 */

window.CGExport = window.CGExport || {};

window.CGExport.SelectionManager = (function () {
  'use strict';

  const selected = new Set();
  let selectionMode = false;
  const listeners = [];

  /**
   * Enter selection mode. Optionally select a first message.
   */
  function enterSelectionMode(firstTurnIndex) {
    selectionMode = true;
    if (firstTurnIndex != null && !isNaN(firstTurnIndex)) {
      selected.add(firstTurnIndex);
    }
    notify();
  }

  /**
   * Exit selection mode. Clears all selections.
   */
  function exitSelectionMode() {
    selectionMode = false;
    selected.clear();
    notify();
  }

  /**
   * Toggle selection mode on/off (called by toolbar checkmark).
   */
  function toggleSelectionMode() {
    if (selectionMode) {
      exitSelectionMode();
    } else {
      enterSelectionMode();
    }
  }

  /**
   * Toggle a single message's selection (only works when in selection mode).
   */
  function toggle(turnIndex) {
    if (!selectionMode) return;

    if (selected.has(turnIndex)) {
      selected.delete(turnIndex);
      // Rule 19: if count reaches 0, auto-exit selection mode
      if (selected.size === 0) {
        exitSelectionMode();
        return;
      }
    } else {
      selected.add(turnIndex);
    }
    notify();
  }

  /**
   * Check a message's checkbox (enters selection mode if not already in it).
   * Called by the per-message checkbox click handler.
   */
  function checkMessage(turnIndex) {
    if (!selectionMode) {
      // Entering selection mode via checkbox — this message is the first selection
      enterSelectionMode(turnIndex);
    } else {
      // Already in selection mode — toggle this message
      toggle(turnIndex);
    }
  }

  function isSelected(turnIndex) {
    return selected.has(turnIndex);
  }

  function getSelected() {
    return new Set(selected);
  }

  function getCount() {
    return selected.size;
  }

  function hasSelection() {
    return selected.size > 0;
  }

  function isSelectionMode() {
    return selectionMode;
  }

  function onChange(callback) {
    listeners.push(callback);
  }

  function notify() {
    // Update visual state on all turns
    const turns = document.querySelectorAll(
      window.CGExport.ContentExtractor.SELECTORS.turn
    );
    turns.forEach(function (turnEl) {
      const testId = turnEl.getAttribute('data-testid') || '';
      const idx = parseInt(testId.replace('conversation-turn-', ''), 10);
      if (isNaN(idx)) return;

      if (selected.has(idx)) {
        turnEl.classList.add('cgexport-selected');
      } else {
        turnEl.classList.remove('cgexport-selected');
      }

      // Toggle clickable message area in selection mode
      if (selectionMode) {
        turnEl.classList.add('cgexport-selectable');
      } else {
        turnEl.classList.remove('cgexport-selectable');
      }
    });

    // Update per-message button states (disabled in selection mode)
    document.querySelectorAll('.cgexport-msg-btn').forEach(function (btn) {
      if (selectionMode) {
        btn.classList.add('cgexport-msg-btn-disabled');
        btn.setAttribute('tabindex', '-1');
      } else {
        btn.classList.remove('cgexport-msg-btn-disabled');
        btn.removeAttribute('tabindex');
      }
    });

    // Update per-message checkbox visuals
    document.querySelectorAll('.cgexport-msg-checkbox').forEach(function (cb) {
      const turnEl = cb.closest('article[data-testid^="conversation-turn-"]');
      if (!turnEl) return;
      const testId = turnEl.getAttribute('data-testid') || '';
      const idx = parseInt(testId.replace('conversation-turn-', ''), 10);
      if (isNaN(idx)) return;

      if (selected.has(idx)) {
        cb.classList.add('cgexport-msg-checkbox-checked');
      } else {
        cb.classList.remove('cgexport-msg-checkbox-checked');
      }
    });

    // Update toolbar checkmark active state
    var selectBtn = document.querySelector('.cgexport-select-btn');
    if (selectBtn) {
      if (selectionMode) {
        selectBtn.classList.add('cgexport-select-btn-active');
      } else {
        selectBtn.classList.remove('cgexport-select-btn-active');
      }
    }

    // Notify listeners
    listeners.forEach(function (cb) {
      try {
        cb({ count: selected.size, selectionMode: selectionMode });
      } catch (e) {
        console.error('CGExport: selection listener error', e);
      }
    });
  }

  return {
    enterSelectionMode: enterSelectionMode,
    exitSelectionMode: exitSelectionMode,
    toggleSelectionMode: toggleSelectionMode,
    toggle: toggle,
    checkMessage: checkMessage,
    isSelected: isSelected,
    getSelected: getSelected,
    getCount: getCount,
    hasSelection: hasSelection,
    isSelectionMode: isSelectionMode,
    onChange: onChange,
  };
})();
