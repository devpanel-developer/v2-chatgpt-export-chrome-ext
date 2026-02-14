/**
 * Per-Message Buttons — Injects export buttons + checkbox on every message
 * (both user and assistant), right-aligned below the message content.
 *
 * See INTERACTION-RULES.md for the full behavioral specification.
 *
 * Normal mode:  export buttons active, checkbox empty
 * Selection mode: export buttons disabled, checkbox toggles selection
 */

window.CGExport = window.CGExport || {};

window.CGExport.PerMessageButtons = (function () {
  'use strict';

  const MARKER_ATTR = 'data-cgexport-buttons';

  /** SVG for an empty checkbox */
  const CHECKBOX_EMPTY = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="1" width="14" height="14" rx="3" stroke="currentColor" stroke-width="1.5"/></svg>';

  /** SVG for a checked (green) checkbox */
  const CHECKBOX_CHECKED = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="1" width="14" height="14" rx="3" fill="#22c55e" stroke="#22c55e" stroke-width="1.5"/><path d="M11.5 5.5L6.5 10.5L4 8" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /**
   * Handle export for a single message.
   */
  async function handleSingleExport(moduleId, turnEl) {
    const registry = window.CGExport.ModuleRegistry;
    const extractor = window.CGExport.ContentExtractor;
    const selection = window.CGExport.SelectionManager;
    const toast = window.CGExport.Toast;

    // Block if in selection mode (Rule 12)
    if (selection.isSelectionMode()) return;

    var mod = registry.getById(moduleId);
    if (!mod) {
      toast.error('Export module not found.');
      return;
    }

    if (extractor.isStreaming()) {
      toast.info('Please wait for the response to finish streaming.');
      return;
    }

    var content = extractor.extractSingle(turnEl);
    if (!content.messages || content.messages.length === 0) {
      toast.info('No content to export.');
      return;
    }

    var filename = extractor.generateFilename(content.title);

    try {
      var ready = await mod.prepare();
      if (!ready) return;

      var result = await mod.execute(content, filename);

      if (result.success) {
        if (result.url) {
          toast.success('Exported to <a href="' + result.url + '" target="_blank" rel="noopener">Google Docs</a>', 8000);
        } else {
          toast.success('Downloaded as ' + mod.label);
        }
      } else {
        toast.error(result.error || 'Export failed.');
      }
    } catch (err) {
      console.error('CGExport: single export error', err);
      toast.error('Export failed: ' + err.message);
    }
  }

  /**
   * Get the turn index from an article element.
   */
  function getTurnIndex(turnEl) {
    var testId = turnEl.getAttribute('data-testid') || '';
    return parseInt(testId.replace('conversation-turn-', ''), 10);
  }

  /**
   * Create a small icon button for per-message export.
   */
  function createExportButton(mod, turnEl) {
    var btn = document.createElement('button');
    btn.className = 'cgexport-msg-btn';
    btn.title = mod.label;
    btn.innerHTML = mod.icon;
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      handleSingleExport(mod.id, turnEl);
    });
    return btn;
  }

  /**
   * Create the checkbox button for per-message selection.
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
   * Inject the action row (export buttons + checkbox) on a single turn.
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

    // Create the action row container (right-aligned)
    var row = document.createElement('div');
    row.className = 'cgexport-action-row';

    // Add export buttons from the module registry
    var modules = window.CGExport.ModuleRegistry.getAll();
    modules.forEach(function (mod) {
      row.appendChild(createExportButton(mod, turnEl));
    });

    // Add separator before checkbox
    var sep = document.createElement('div');
    sep.className = 'cgexport-action-row-sep';
    row.appendChild(sep);

    // Add checkbox
    row.appendChild(createCheckbox(turnEl));

    // Find a suitable place to inject the action row.
    // For assistant messages: after the content/action area
    // For user messages: after the message content
    // We append it inside the turn article, at the end.
    turnEl.appendChild(row);

    // Mark as injected
    turnEl.setAttribute(MARKER_ATTR, 'true');

    // Apply current selection mode state
    var selection = window.CGExport.SelectionManager;
    if (selection.isSelectionMode()) {
      row.querySelectorAll('.cgexport-msg-btn').forEach(function (btn) {
        btn.classList.add('cgexport-msg-btn-disabled');
        btn.setAttribute('tabindex', '-1');
      });
      var idx = getTurnIndex(turnEl);
      if (!isNaN(idx) && selection.isSelected(idx)) {
        row.querySelector('.cgexport-msg-checkbox').classList.add('cgexport-msg-checkbox-checked');
      }
    }
  }

  /**
   * Inject buttons on all existing turns.
   */
  function injectAll() {
    var turns = document.querySelectorAll(
      window.CGExport.ContentExtractor.SELECTORS.turn
    );
    turns.forEach(function (turnEl) { injectOnTurn(turnEl); });
  }

  /**
   * Remove all injected action rows (e.g. on navigation reset).
   */
  function removeAll() {
    document.querySelectorAll('.cgexport-action-row').forEach(function (el) { el.remove(); });
    document.querySelectorAll('[' + MARKER_ATTR + ']').forEach(function (el) {
      el.removeAttribute(MARKER_ATTR);
    });
  }

  return { injectOnTurn: injectOnTurn, injectAll: injectAll, removeAll: removeAll };
})();
