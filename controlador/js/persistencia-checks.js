/* Guardado local reutilizable para las listas de checks estáticas. */
(() => {
  const checkboxes = [...document.querySelectorAll('input[type="checkbox"]')];
  if (!checkboxes.length) return;

  // La ruta separa los datos de cada página; el texto distingue sus tareas.
  const storageKey = `administrador.checks.v1:${location.pathname.toLowerCase()}`;
  const occurrences = new Map();
  checkboxes.forEach((checkbox, index) => {
    const card = checkbox.closest('.task, label') || checkbox.parentElement;
    const section = checkbox.closest('.task-section, section, .container, main');
    const heading = section?.querySelector('h2, h3, h1')?.textContent.replace(/\s+/g, ' ').trim() || document.title;
    const copy = card?.cloneNode(true);
    copy?.querySelectorAll('input,button').forEach(element => element.remove());
    const text = copy?.textContent.replace(/\s+/g, ' ').trim() || `Tarea ${index + 1}`;
    const base = `${heading}::${text}`;
    const occurrence = (occurrences.get(base) || 0) + 1;
    occurrences.set(base, occurrence);
    checkbox.dataset.localCheckId = `${base}::${occurrence}`;
  });

  function save() {
    try {
      const done = checkboxes.filter(checkbox => checkbox.checked).map(checkbox => checkbox.dataset.localCheckId);
      localStorage.setItem(storageKey, JSON.stringify(done));
    } catch (error) {
      console.error('No se pudieron guardar los checks de esta página.', error);
    }
  }

  document.addEventListener('change', event => {
    if (event.target.matches('input[type="checkbox"]') && checkboxes.includes(event.target)) save();
  });
  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button && /reset|reiniciar|limpiar/i.test(`${button.id} ${button.textContent} ${button.getAttribute('onclick') || ''}`)) setTimeout(save, 0);
  });
  window.addEventListener('pagehide', save);

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(saved)) checkboxes.forEach(checkbox => {
      if (!saved.includes(checkbox.dataset.localCheckId)) return;
      checkbox.checked = true;
      checkbox.dispatchEvent(new Event('change', { bubbles: true }));
    });
  } catch (error) {
    console.error('No se pudieron leer los checks guardados de esta página.', error);
  }
  if (typeof window.updateProgress === 'function') window.updateProgress();
})();
