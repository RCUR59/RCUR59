(() => {
  'use strict';
  const icons = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m5 5v5m4-5v5"/></svg>'
  };
  function apply(button, action, label) {
    if (!button || !icons[action]) return;
    const accessibleLabel = label || button.getAttribute('aria-label') || button.title || button.textContent.trim() || action;
    button.dataset.iconAction = action;
    button.classList.add('icon-action');
    button.innerHTML = icons[action];
    button.setAttribute('aria-label', accessibleLabel);
    button.title = accessibleLabel;
  }
  window.AdminActionIcons = { apply };
  document.querySelectorAll('[data-icon-action]').forEach(button => apply(button, button.dataset.iconAction));
})();
