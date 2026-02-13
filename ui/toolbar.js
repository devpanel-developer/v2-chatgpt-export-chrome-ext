/**
 * Toolbar — Injects the export toolbar into the ChatGPT header.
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
    const btn = document.createElement('button');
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
   */
  async function handleExport(moduleId) {
    const registry = window.CGExport.ModuleRegistry;
    const extractor = window.CGExport.ContentExtractor;
    const selection = window.CGExport.SelectionManager;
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

    // Determine content scope
    let content;
    if (selection.hasSelection()) {
      content = extractor.extractSelected(selection.getSelected());
    } else {
      content = extractor.extractAll();
    }

    if (!content.messages || content.messages.length === 0) {
      toast.info('No messages to export.');
      return;
    }

    const filename = extractor.generateFilename(content.title);

    // Set loading state on the clicked button
    const btn = toolbarEl ? toolbarEl.querySelector(`[data-module-id="${moduleId}"]`) : null;
    if (btn) btn.classList.add('cgexport-loading');

    try {
      // Pre-export step (e.g. auth)
      const ready = await mod.prepare();
      if (!ready) {
        if (btn) btn.classList.remove('cgexport-loading');
        return;
      }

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
      console.error('CGExport: export error', err);
      toast.error(`Export failed: ${err.message}`);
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
    const shareBtn = document.querySelector('[data-testid="share-chat-button"]');
    if (!shareBtn) {
      // Retry later via observer
      return false;
    }

    const anchorContainer = shareBtn.parentElement;
    if (!anchorContainer) return false;

    // Create toolbar
    toolbarEl = document.createElement('div');
    toolbarEl.id = TOOLBAR_ID;
    toolbarEl.className = 'cgexport-toolbar';

    // Add module export buttons (dynamically from registry)
    const modules = window.CGExport.ModuleRegistry.getAll();
    modules.forEach(mod => {
      const btn = createButton(mod.icon, mod.label, () => handleExport(mod.id));
      btn.setAttribute('data-module-id', mod.id);
      toolbarEl.appendChild(btn);
    });

    // Separator
    const sep1 = document.createElement('div');
    sep1.className = 'cgexport-toolbar-sep';
    toolbarEl.appendChild(sep1);

    // Select All / Deselect button
    const selectBtn = createButton(ICONS.selectAll, 'Select / Deselect All', () => {
      const sel = window.CGExport.SelectionManager;
      if (sel.hasSelection()) {
        sel.deselectAll();
      } else {
        sel.selectAll();
      }
    }, 'cgexport-select-btn');
    toolbarEl.appendChild(selectBtn);

    // Selection counter badge
    counterBadge = document.createElement('span');
    counterBadge.className = 'cgexport-counter';
    counterBadge.style.display = 'none';
    toolbarEl.appendChild(counterBadge);

    // Separator
    const sep2 = document.createElement('div');
    sep2.className = 'cgexport-toolbar-sep';
    toolbarEl.appendChild(sep2);

    // Info button (placeholder)
    const infoBtn = createButton(ICONS.info, 'Documentation (coming soon)', () => {
      window.CGExport.Toast.info('Documentation page coming soon.');
    }, 'cgexport-info-btn');
    toolbarEl.appendChild(infoBtn);

    // Upgrade button (placeholder)
    const upgradeBtn = createButton(ICONS.upgrade, 'Upgrade (coming soon)', () => {
      window.CGExport.Toast.info('Premium features coming soon.');
    }, 'cgexport-upgrade-btn');
    toolbarEl.appendChild(upgradeBtn);

    // Insert toolbar before the share button's container
    anchorContainer.parentElement.insertBefore(toolbarEl, anchorContainer);

    // Listen for selection changes to update the counter badge
    window.CGExport.SelectionManager.onChange(updateCounter);

    return true;
  }

  /**
   * Update the selection counter badge.
   */
  function updateCounter(count) {
    if (!counterBadge) return;
    if (count > 0) {
      counterBadge.textContent = `(${count})`;
      counterBadge.style.display = 'inline-flex';
    } else {
      counterBadge.style.display = 'none';
    }
  }

  /**
   * Remove the toolbar (e.g. on navigation).
   */
  function remove() {
    const existing = document.getElementById(TOOLBAR_ID);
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

  return { inject, remove, ensurePresent, handleExport };
})();
