(() => {
  'use strict';
  const KEY = 'administrador.proyectos.theme';
  const button = document.getElementById('themeToggle');
  if (!button) return;
  function applyTheme(value, save = true) {
    const theme = value === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    const label = theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
    button.setAttribute('aria-label', label);
    button.title = label;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#121722' : '#f1f5f9';
    if (save) { try { localStorage.setItem(KEY, theme); } catch {} }
  }
  let stored = 'light';
  try { stored = localStorage.getItem(KEY) || 'light'; } catch {}
  applyTheme(document.documentElement.dataset.theme || stored, false);
  button.addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
})();
