/**
 * Module Registry — Generic module interface and registration system.
 *
 * Every export module must implement:
 *   id           {string}  — Unique identifier (e.g. 'markdown', 'pdf', 'google-docs')
 *   label        {string}  — Display label for UI buttons
 *   icon         {string}  — SVG markup string for the button icon
 *   type         {string}  — 'download' (local file) or 'export' (remote service)
 *   fileExtension {string|null} — File extension for downloads, null for exports
 *   prepare()    {async () => boolean} — Optional pre-export step (auth, config). Return true to proceed.
 *   execute(content, filename) {async (Object, string) => Object} — Perform the export.
 *     content: { title: string, messages: [{ role, html, text, turnIndex }] }
 *     Returns: { success: boolean, url?: string, error?: string }
 */

window.CGExport = window.CGExport || {};

window.CGExport.ModuleRegistry = (function () {
  'use strict';

  const REQUIRED_FIELDS = ['id', 'label', 'icon', 'type', 'execute'];

  const modules = [];

  function validate(mod) {
    for (const field of REQUIRED_FIELDS) {
      if (mod[field] == null) {
        throw new Error(`CGExport: Module is missing required field "${field}"`);
      }
    }
    if (mod.type !== 'download' && mod.type !== 'export') {
      throw new Error(`CGExport: Module type must be "download" or "export", got "${mod.type}"`);
    }
    if (modules.some(m => m.id === mod.id)) {
      throw new Error(`CGExport: Module with id "${mod.id}" is already registered`);
    }
  }

  function register(mod) {
    // Apply defaults for optional fields
    const registered = Object.assign({
      fileExtension: null,
      prepare: async () => true
    }, mod);

    validate(registered);
    modules.push(registered);
    return registered;
  }

  function getAll() {
    return modules.slice();
  }

  function getById(id) {
    return modules.find(m => m.id === id) || null;
  }

  function getByType(type) {
    return modules.filter(m => m.type === type);
  }

  return { register, getAll, getById, getByType };
})();
