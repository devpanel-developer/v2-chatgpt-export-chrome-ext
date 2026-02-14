/**
 * Toolbar — Injects the export toolbar into the ChatGPT header.
 *
 * See INTERACTION-RULES.md for the full behavioral specification.
 *
 * Toolbar export button behavior:
 *   - Selection mode OFF, no selections: export entire conversation (Rule 6)
 *   - Selection mode ON, messages selected: export only selected messages (Rule 17)
 *
 * Toolbar checkmark button:
 *   - Toggles selection mode on/off (Rules 10, 20)
 */

window.CGExport = window.CGExport || {};

window.CGExport.Toolbar = (function () {
  'use strict';

  const TOOLBAR_ID = 'cgexport-toolbar';
  let toolbarEl = null;
  let counterBadge = null;

  /**
   * SVG icons used in the toolbar.
   */
  const ICONS = {
    selectAll: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M15 4.5L7 12.5L3 8.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    info: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="7" stroke="currentColor" stroke-width="1.5"/><path d="M9 8v4.5M9 6v.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    upgrade: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><text x="9" y="13" text-anchor="middle" fill="currentColor" font-size="13" font-weight="600">$</text></svg>',
  };

  /**
   * Create a toolbar button element.
   */
  function createButton(iconSvg, tooltip, onClick, extraClass) {
    var btn = document.createElement('button');
    btn.className = 'cgexport-toolbar-btn' + (extraClass ? ' ' + extraClass : '');
    btn.title = tooltip;
    btn.innerHTML = iconSvg;
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      onClick(e);
    });
    return btn;
  }

  /**
   * Handle export button click — determine scope and run module.
   *
   * Rule 6: No selection mode / no selections → export entire conversation
   * Rule 17: Selection mode with selections → export only selected messages
   */
  async function handleExport(moduleId) {
    var registry = window.CGExport.ModuleRegistry;
    var extractor = window.CGExport.ContentExtractor;
    var selection = window.CGExport.SelectionManager;
    var toast = window.CGExport.Toast;
    var mod = registry.getById(moduleId);

    if (!mod) {
      toast.error('Export module not found.');
      return;
    }

    if (extractor.isStreaming()) {
      toast.info('Please wait for the response to finish streaming.');
      return;
    }

    // Determine content scope
    var content;
    if (selection.isSelectionMode() && selection.hasSelection()) {
      // Rule 17: export only selected messages
      content = extractor.extractSelected(selection.getSelected());
    } else {
      // Rule 6: export entire conversation
      content = extractor.extractAll();
    }

    if (!content.messages || content.messages.length === 0) {
      toast.info('No messages to export.');
      return;
    }

    var filename = extractor.generateFilename(content.title);

    // Set loading state on the clicked button
    var btn = toolbarEl ? toolbarEl.querySelector('[data-module-id="' + moduleId + '"]') : null;
    if (btn) btn.classList.add('cgexport-loading');

    try {
      // Pre-export step (e.g. auth)
      var ready = await mod.prepare();
      if (!ready) {
        if (btn) btn.classList.remove('cgexport-loading');
        return;
      }

      var result = await mod.execute(content, filename);

      if (result.success) {
        if (result.url) {
          toast.success('Exported to <a href="' + result.url + '" target="_blank" rel="noopener">Google Docs</a>', 8000);
        } else {
          toast.success('Downloaded as ' + mod.label);
        }
        // Rule 18: Selections persist after export — do NOT exit selection mode
      } else {
        toast.error(result.error || 'Export failed.');
      }
    } catch (err) {
      console.error('CGExport: export error', err);
      toast.error('Export failed: ' + err.message);
    } finally {
      if (btn) btn.classList.remove('cgexport-loading');
    }
  }

  /**
   * Build and inject the toolbar.
   */
  function inject() {
    // Don't double-inject
    if (document.getElementById(TOOLBAR_ID)) return;

    // Find anchor point: the share button or its parent container
    var shareBtn = document.querySelector('[data-testid="share-chat-button"]');
    if (!shareBtn) {
      // Retry later via observer
      return false;
    }

    var anchorContainer = shareBtn.parentElement;
    if (!anchorContainer) return false;

    // Create toolbar
    toolbarEl = document.createElement('div');
    toolbarEl.id = TOOLBAR_ID;
    toolbarEl.className = 'cgexport-toolbar';

    // Add module export buttons (dynamically from registry)
    var modules = window.CGExport.ModuleRegistry.getAll();
    modules.forEach(function (mod) {
      var btn = createButton(mod.icon, mod.label, function () { handleExport(mod.id); });
      btn.setAttribute('data-module-id', mod.id);
      toolbarEl.appendChild(btn);
    });

    // Separator
    var sep1 = document.createElement('div');
    sep1.className = 'cgexport-toolbar-sep';
    toolbarEl.appendChild(sep1);

    // Selection mode toggle button (checkmark)
    var selectBtn = createButton(ICONS.selectAll, 'Toggle message selection', function () {
      window.CGExport.SelectionManager.toggleSelectionMode();
    }, 'cgexport-select-btn');
    toolbarEl.appendChild(selectBtn);

    // Selection counter badge
    counterBadge = document.createElement('span');
    counterBadge.className = 'cgexport-counter';
    counterBadge.style.display = 'none';
    toolbarEl.appendChild(counterBadge);

    // Separator
    var sep2 = document.createElement('div');
    sep2.className = 'cgexport-toolbar-sep';
    toolbarEl.appendChild(sep2);

    // Info button (placeholder)
    var infoBtn = createButton(ICONS.info, 'Documentation (coming soon)', function () {
      window.CGExport.Toast.info('Documentation page coming soon.');
    }, 'cgexport-info-btn');
    toolbarEl.appendChild(infoBtn);

    // Upgrade button (placeholder)
    var upgradeBtn = createButton(ICONS.upgrade, 'Upgrade (coming soon)', function () {
      window.CGExport.Toast.info('Premium features coming soon.');
    }, 'cgexport-upgrade-btn');
    toolbarEl.appendChild(upgradeBtn);

    // Insert toolbar before the share button's container
    anchorContainer.parentElement.insertBefore(toolbarEl, anchorContainer);

    // Listen for selection changes to update the counter badge
    window.CGExport.SelectionManager.onChange(updateToolbarState);

    return true;
  }

  /**
   * Update toolbar state based on selection changes.
   */
  function updateToolbarState(state) {
    // Update counter badge
    if (counterBadge) {
      if (state.selectionMode && state.count > 0) {
        counterBadge.textContent = '(' + state.count + ')';
        counterBadge.style.display = 'inline-flex';
      } else {
        counterBadge.style.display = 'none';
      }
    }
  }

  /**
   * Remove the toolbar (e.g. on navigation).
   */
  function remove() {
    var existing = document.getElementById(TOOLBAR_ID);
    if (existing) existing.remove();
    toolbarEl = null;
    counterBadge = null;
  }

  /**
   * Re-inject if the toolbar was removed (e.g. after navigation).
   */
  function ensurePresent() {
    if (!document.getElementById(TOOLBAR_ID)) {
      inject();
    }
  }

  return { inject: inject, remove: remove, ensurePresent: ensurePresent, handleExport: handleExport };
})();
