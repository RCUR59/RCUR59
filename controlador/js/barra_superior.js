(() => {
  const THEME_KEY = 'administrador.proyectos.theme';
  const SIDEBAR_KEY = 'administrador.sidebar.collapsed';
  const HOME_URL = '/ADMINISTRADOR/html/administracion/tablero.html';

  const headerHTML = `
    <header class="topbar">
      <div class="topbar-start">
        <button class="icon-button menu-toggle" id="sidebarToggle" type="button" aria-label="Contraer menú lateral" aria-expanded="true" title="Contraer o expandir menú">☰</button>
        <a class="brand" href="${HOME_URL}" aria-label="Administración personal, inicio">
          <span class="brand-mark">A</span>
          <span class="brand-name">Administración personal</span>
        </a>
      </div>

      <div class="bar-tools" aria-label="Herramientas globales">
        <button class="icon-button theme-toggle" id="themeToggle" type="button" aria-label="Cambiar a modo oscuro" title="Cambiar tema">
          <span aria-hidden="true" class="theme-icon theme-sun">☀</span>
          <span aria-hidden="true" class="theme-icon theme-moon">☾</span>
        </button>
      </div>
    </header>
  `;

  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
    const btn = document.getElementById('themeToggle');
    if (btn) {
      btn.setAttribute('aria-label', isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
      btn.setAttribute('aria-pressed', String(isDark));
    }
  }

  function applySidebar(collapsed) {
    document.documentElement.classList.toggle('sidebar-collapsed', collapsed);
    const btn = document.getElementById('sidebarToggle');
    if (btn) {
      btn.setAttribute('aria-expanded', String(!collapsed));
      btn.setAttribute('aria-label', collapsed ? 'Expandir menú lateral' : 'Contraer menú lateral');
    }
  }

  function mountTopbar() {
    if (!document.body.id) document.body.id = 'inicio';

    const existing = document.querySelector('header.topbar, header.global-bar');
    if (existing) {
      existing.outerHTML = headerHTML;
    } else {
      document.body.insertAdjacentHTML('afterbegin', headerHTML);
    }

    let savedTheme = 'light';
    let savedCollapsed = false;
    try {
      savedTheme = localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
      savedCollapsed = localStorage.getItem(SIDEBAR_KEY) === 'true';
    } catch {}

    applyTheme(savedTheme);
    applySidebar(savedCollapsed);

    document.getElementById('themeToggle')?.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(THEME_KEY, next); } catch {}
      applyTheme(next);
    });

    document.getElementById('sidebarToggle')?.addEventListener('click', () => {
      const next = !document.documentElement.classList.contains('sidebar-collapsed');
      try { localStorage.setItem(SIDEBAR_KEY, String(next)); } catch {}
      applySidebar(next);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountTopbar);
  } else {
    mountTopbar();
  }
})();
