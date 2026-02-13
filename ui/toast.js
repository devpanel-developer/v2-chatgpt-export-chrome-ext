/**
 * Toast Notification — Shows dismissable feedback messages.
 */

window.CGExport = window.CGExport || {};

window.CGExport.Toast = (function () {
  'use strict';

  let container = null;

  function ensureContainer() {
    if (container && document.body.contains(container)) return;
    container = document.createElement('div');
    container.id = 'cgexport-toast-container';
    document.body.appendChild(container);
  }

  /**
   * Show a toast notification.
   * @param {string} message — Text or HTML to display
   * @param {'success'|'error'|'info'} type — Visual style
   * @param {number} duration — Auto-dismiss in ms (0 = manual only)
   */
  function show(message, type, duration) {
    if (type === undefined) type = 'info';
    if (duration === undefined) duration = 5000;

    ensureContainer();

    const toast = document.createElement('div');
    toast.className = `cgexport-toast cgexport-toast-${type}`;

    const iconMap = {
      success: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M13.3 4.3L6 11.6 2.7 8.3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      error: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M12 4L4 12M4 4l8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
      info: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="2"/><path d="M8 7v4M8 5.5v0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    };

    toast.innerHTML = `
      <span class="cgexport-toast-icon">${iconMap[type] || iconMap.info}</span>
      <span class="cgexport-toast-message">${message}</span>
      <button class="cgexport-toast-close" title="Dismiss">&times;</button>
    `;

    toast.querySelector('.cgexport-toast-close').addEventListener('click', () => dismiss(toast));

    container.appendChild(toast);

    // Trigger entrance animation
    requestAnimationFrame(() => toast.classList.add('cgexport-toast-visible'));

    if (duration > 0) {
      setTimeout(() => dismiss(toast), duration);
    }

    return toast;
  }

  function dismiss(toast) {
    if (!toast || !toast.parentNode) return;
    toast.classList.remove('cgexport-toast-visible');
    toast.classList.add('cgexport-toast-exit');
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 300);
  }

  function success(message, duration) {
    return show(message, 'success', duration);
  }

  function error(message, duration) {
    return show(message, 'error', duration === undefined ? 8000 : duration);
  }

  function info(message, duration) {
    return show(message, 'info', duration);
  }

  return { show, success, error, info };
})();
