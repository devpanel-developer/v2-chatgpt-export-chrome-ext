/**
 * Per-Message Buttons — Injects export buttons on each assistant message.
 */

window.CGExport = window.CGExport || {};

window.CGExport.PerMessageButtons = (function () {
  'use strict';

  const MARKER_ATTR = 'data-cgexport-buttons';

  /**
   * Handle export for a single message.
   */
  async function handleSingleExport(moduleId, turnEl) {
    const registry = window.CGExport.ModuleRegistry;
    const extractor = window.CGExport.ContentExtractor;
    const toast = window.CGExport.Toast;
    const mod = registry.getById(moduleId);

    if (!mod) {
      toast.error('Export module not found.');
      return;
    }

    if (extractor.isStreaming()) {
      toast.info('Please wait for the response to finish streaming.');
      return;
    }

    const content = extractor.extractSingle(turnEl);
    if (!content.messages || content.messages.length === 0) {
      toast.info('No content to export.');
      return;
    }

    const filename = extractor.generateFilename(content.title);

    try {
      const ready = await mod.prepare();
      if (!ready) return;

      const result = await mod.execute(content, filename);

      if (result.success) {
        if (result.url) {
          toast.success(`Exported to <a href="${result.url}" target="_blank" rel="noopener">Google Docs</a>`, 8000);
        } else {
          toast.success(`Downloaded as ${mod.label}`);
        }
      } else {
        toast.error(result.error || 'Export failed.');
      }
    } catch (err) {
      console.error('CGExport: single export error', err);
      toast.error(`Export failed: ${err.message}`);
    }
  }

  /**
   * Create a small icon button for per-message export.
   */
  function createSmallButton(mod, turnEl) {
    const btn = document.createElement('button');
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
   * Inject per-message export buttons on a single turn article.
   */
  function injectOnTurn(turnEl) {
    // Skip if already injected
    if (turnEl.hasAttribute(MARKER_ATTR)) return;

    // Only inject on assistant messages
    const roleEl = turnEl.querySelector('[data-message-author-role="assistant"]');
    if (!roleEl) return;

    // Find the action button area (near the thumbs-up button)
    const thumbsUp = turnEl.querySelector('button[data-testid="good-response-turn-action-button"]');
    if (!thumbsUp) return;

    const actionContainer = thumbsUp.parentElement;
    if (!actionContainer) return;

    // Create a wrapper for our buttons
    const wrapper = document.createElement('span');
    wrapper.className = 'cgexport-msg-btns';

    const modules = window.CGExport.ModuleRegistry.getAll();
    modules.forEach(mod => {
      wrapper.appendChild(createSmallButton(mod, turnEl));
    });

    // Insert our buttons at the end of the action container
    actionContainer.appendChild(wrapper);

    // Mark as injected
    turnEl.setAttribute(MARKER_ATTR, 'true');
  }

  /**
   * Inject buttons on all existing assistant turns.
   */
  function injectAll() {
    const turns = document.querySelectorAll(
      window.CGExport.ContentExtractor.SELECTORS.turn
    );
    turns.forEach(turnEl => injectOnTurn(turnEl));
  }

  /**
   * Remove all injected buttons (e.g. on navigation reset).
   */
  function removeAll() {
    document.querySelectorAll('.cgexport-msg-btns').forEach(el => el.remove());
    document.querySelectorAll(`[${MARKER_ATTR}]`).forEach(el => {
      el.removeAttribute(MARKER_ATTR);
    });
  }

  return { injectOnTurn, injectAll, removeAll };
})();
