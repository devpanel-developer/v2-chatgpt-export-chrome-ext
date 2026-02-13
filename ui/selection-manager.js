/**
 * Selection Manager — Tracks which conversation messages are selected.
 */

window.CGExport = window.CGExport || {};

window.CGExport.SelectionManager = (function () {
  'use strict';

  const selected = new Set();
  const listeners = [];

  function toggle(turnIndex) {
    if (selected.has(turnIndex)) {
      selected.delete(turnIndex);
    } else {
      selected.add(turnIndex);
    }
    notify();
  }

  function selectAll() {
    const turns = document.querySelectorAll(
      window.CGExport.ContentExtractor.SELECTORS.turn
    );
    turns.forEach(turnEl => {
      const testId = turnEl.getAttribute('data-testid') || '';
      const idx = parseInt(testId.replace('conversation-turn-', ''), 10);
      if (!isNaN(idx)) selected.add(idx);
    });
    notify();
  }

  function deselectAll() {
    selected.clear();
    notify();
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

  function onChange(callback) {
    listeners.push(callback);
  }

  function notify() {
    // Update visual state on all turns
    const turns = document.querySelectorAll(
      window.CGExport.ContentExtractor.SELECTORS.turn
    );
    turns.forEach(turnEl => {
      const testId = turnEl.getAttribute('data-testid') || '';
      const idx = parseInt(testId.replace('conversation-turn-', ''), 10);
      if (isNaN(idx)) return;

      if (selected.has(idx)) {
        turnEl.classList.add('cgexport-selected');
      } else {
        turnEl.classList.remove('cgexport-selected');
      }
    });

    // Notify listeners
    listeners.forEach(cb => {
      try { cb(selected.size); } catch (e) { console.error('CGExport: selection listener error', e); }
    });
  }

  return {
    toggle,
    selectAll,
    deselectAll,
    isSelected,
    getSelected,
    getCount,
    hasSelection,
    onChange,
  };
})();
