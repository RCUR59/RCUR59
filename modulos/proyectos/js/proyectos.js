(() => {
  'use strict';
  const KEY = 'administrador.proyectos.v1';
  const DEFAULTS = [
    'Revisar las instrucciones y criterios de aceptación',
    'Confirmar el ciclo, alcance y fecha límite',
    'Preparar el dispositivo y el entorno de prueba',
    'Verificar el idioma y la región configurados',
    'Explorar el flujo indicado antes de probar',
    'Registrar resultados y evidencias solicitadas',
    'Revisar y enviar el reporte de prueba'
  ];
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ui = { list: $('#projectList'), empty: $('#emptyList'), welcome: $('#welcome'), detail: $('#projectDetail'), projectDialog: $('#projectDialog'), taskDialog: $('#taskDialog'), projectForm: $('#projectForm'), taskForm: $('#taskForm'), search: $('#searchProjects'), save: $('#saveState') };
  let projects = load();
  let activeId = projects[0]?.id || null;
  let saveTimer;
  const themeToggle = $('#themeToggle');
  function setTheme(theme, save = true) {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    const label = next === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
    themeToggle.setAttribute('aria-label', label);
    themeToggle.title = label;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = next === 'dark' ? '#121722' : '#f4f6fb';
    if (save) { try { localStorage.setItem('administrador.proyectos.theme', next); } catch (e) { console.warn('No se pudo guardar la preferencia de tema.', e); } }
  }
  setTheme(document.documentElement.dataset.theme || 'light', false);
  themeToggle.addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));

  function id() { return crypto.randomUUID ? crypto.randomUUID() : `p-${Date.now()}-${Math.random().toString(36).slice(2)}`; }
  function normalizeTask(t = {}) { return { id: t.id || id(), text: String(t.text || ''), done: Boolean(t.done), createdAt: t.createdAt || new Date().toISOString() }; }
  function normalize(p = {}) {
    return { id: p.id || id(), name: String(p.name || ''), platform: String(p.platform || ''), url: String(p.url || ''), cycle: String(p.cycle || ''), device: String(p.device || ''), locale: String(p.locale || ''), deadline: String(p.deadline || ''), notes: String(p.notes || ''), fixedTasks: Array.isArray(p.fixedTasks) ? p.fixedTasks.map(normalizeTask) : [], incomingTasks: Array.isArray(p.incomingTasks) ? p.incomingTasks.map(normalizeTask) : [], createdAt: p.createdAt || new Date().toISOString(), updatedAt: p.updatedAt || new Date().toISOString() };
  }
  function load() {
    try { const data = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(data) ? data.filter(p => p && typeof p === 'object').map(normalize) : []; }
    catch (e) { console.warn('No se pudieron leer los proyectos guardados.', e); return []; }
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(projects)); ui.save.textContent = 'Guardado en este navegador'; ui.save.style.color = ''; }
    catch (e) { ui.save.textContent = 'No se pudo guardar'; ui.save.style.color = '#b44e4a'; console.error('No se pudieron guardar los proyectos.', e); }
  }
  function saveSoon() { ui.save.textContent = 'Guardando…'; clearTimeout(saveTimer); saveTimer = setTimeout(persist, 100); }
  function active() { return projects.find(p => p.id === activeId) || null; }
  function validUrl(v) { try { const u = new URL(v); return ['http:', 'https:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } }
  function date(v) { if (!v) return ''; const d = new Date(`${v}T12:00:00`); return isNaN(d) ? v : new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' }).format(d); }
  function counts(p) { const tasks = [...p.fixedTasks, ...p.incomingTasks], done = tasks.filter(t => t.done).length; return { total: tasks.length, done, pending: tasks.length - done, pct: tasks.length ? Math.round(done / tasks.length * 100) : 0 }; }
  function setText(root, selector, value, fallback = '—') { $(selector, root).textContent = value || fallback; }

  function render() { renderList(); renderSummary(); renderDetail(); }
  function renderSummary() {
    $('#projectCount').textContent = projects.length;
    $('#pendingCount').textContent = projects.reduce((n, p) => n + counts(p).pending, 0);
    $('#doneCount').textContent = projects.reduce((n, p) => n + counts(p).done, 0);
  }
  function renderList() {
    const q = ui.search.value.trim().toLocaleLowerCase('es');
    const shown = projects.filter(p => `${p.name} ${p.platform} ${p.cycle}`.toLocaleLowerCase('es').includes(q));
    $('#listCount').textContent = projects.length; ui.list.replaceChildren();
    for (const p of shown) {
      const c = counts(p), button = document.createElement('button'); button.type = 'button'; button.className = `project-item${p.id === activeId ? ' active' : ''}`; button.setAttribute('aria-current', String(p.id === activeId));
      const name = document.createElement('strong'); name.textContent = p.name || 'Proyecto sin nombre';
      const meta = document.createElement('small'), platform = document.createElement('span'), taskCount = document.createElement('span'); platform.textContent = p.platform || 'Sin plataforma'; taskCount.textContent = `${c.done}/${c.total}`; meta.append(platform, taskCount);
      const track = document.createElement('div'); track.className = 'mini-track'; const fill = document.createElement('span'); fill.style.width = `${c.pct}%`; track.append(fill); button.append(name, meta, track); button.addEventListener('click', () => { activeId = p.id; render(); }); ui.list.append(button);
    }
    ui.empty.hidden = projects.length > 0;
    if (projects.length && !shown.length) { const msg = document.createElement('p'); msg.className = 'task-empty'; msg.textContent = 'No hay proyectos que coincidan con la búsqueda.'; ui.list.append(msg); }
  }
  function renderDetail() {
    const p = active(); ui.welcome.hidden = Boolean(p); ui.detail.hidden = !p;
    if (!p) { ui.detail.replaceChildren(); return; }
    const fragment = $('#detailTemplate').content.cloneNode(true), root = fragment.firstElementChild, c = counts(p);
    setText(root, '[data-name]', p.name); setText(root, '[data-ref]', p.cycle ? `CICLO · ${p.cycle}` : 'DETALLES DEL PROYECTO');
    $('[data-platform]', root).textContent = p.platform || 'Sin plataforma'; $('[data-deadline]', root).textContent = p.deadline ? `Límite · ${date(p.deadline)}` : 'Sin fecha límite';
    setText(root, '[data-cycle]', p.cycle); setText(root, '[data-device]', p.device); setText(root, '[data-locale]', p.locale);
    const href = validUrl(p.url), link = $('[data-link]', root); link.hidden = !href; if (href) { link.href = href; link.title = href; } $('[data-no-link]', root).hidden = Boolean(href);
    $('[data-notes-box]', root).hidden = !p.notes.trim(); $('[data-notes]', root).textContent = p.notes;
    $('[data-progress-copy]', root).textContent = `${c.done} de ${c.total} tareas`; $('[data-percent]', root).textContent = `${c.pct}%`; $('[data-bar]', root).style.width = `${c.pct}%`;
    const progress = $('[role="progressbar"]', root); progress.setAttribute('aria-valuenow', c.pct); progress.setAttribute('aria-valuemin', 0); progress.setAttribute('aria-valuemax', 100);
    $('[data-pending]', root).textContent = c.pending; $('[data-done]', root).textContent = c.done; $('[data-total]', root).textContent = c.total;
    renderTasks(p, 'fixedTasks', $('[data-fixed]', root), $('[data-fixed-done]', root), $('[data-fixed-count]', root));
    renderTasks(p, 'incomingTasks', $('[data-incoming]', root), $('[data-incoming-done]', root), $('[data-incoming-count]', root));
    AdminActionIcons.apply($('[data-edit]', root), 'edit', 'Editar proyecto'); AdminActionIcons.apply($('[data-delete]', root), 'trash', 'Eliminar proyecto');
    AdminActionIcons.apply($('[data-add-fixed]', root), 'plus', 'Añadir tarea fija'); AdminActionIcons.apply($('[data-add-incoming]', root), 'plus', 'Añadir tarea entrante');
    $('[data-edit]', root).addEventListener('click', () => openProject(p)); $('[data-delete]', root).addEventListener('click', deleteProject);
    $('[data-add-fixed]', root).addEventListener('click', () => openTask('fixedTasks')); $('[data-add-incoming]', root).addEventListener('click', () => openTask('incomingTasks'));
    ui.detail.replaceChildren(fragment);
  }
  function renderTasks(p, key, pendingBox, doneBox, doneCount) {
    const pending = p[key].filter(t => !t.done), done = p[key].filter(t => t.done); doneCount.textContent = done.length;
    renderTaskRows(pendingBox, pending, p, key, false); renderTaskRows(doneBox, done, p, key, true);
  }
  function renderTaskRows(box, tasks, p, key, completed) {
    box.replaceChildren();
    if (!tasks.length) { const empty = document.createElement('div'); empty.className = 'task-empty'; empty.textContent = completed ? 'Todavía no hay tareas completadas.' : 'No hay tareas pendientes.'; box.append(empty); return; }
    for (const task of tasks) {
      const row = document.createElement('div'); row.className = `task-row${completed ? ' completed' : ''}`;
      const check = document.createElement('input'); check.type = 'checkbox'; check.className = 'task-check'; check.checked = task.done; check.setAttribute('aria-label', `${task.done ? 'Restaurar' : 'Completar'}: ${task.text}`);
      check.addEventListener('change', () => { task.done = check.checked; p.updatedAt = new Date().toISOString(); saveSoon(); render(); });
      const label = document.createElement('span'); label.className = 'task-text'; label.textContent = task.text;
      const actions = document.createElement('div'); actions.className = 'task-actions';
      const edit = document.createElement('button'); edit.type = 'button'; AdminActionIcons.apply(edit, 'edit', `Editar tarea: ${task.text}`); edit.addEventListener('click', () => openTask(key, task));
      const remove = document.createElement('button'); remove.type = 'button'; AdminActionIcons.apply(remove, 'trash', `Eliminar tarea: ${task.text}`); remove.addEventListener('click', () => { if (!confirm(`¿Eliminar la tarea «${task.text}»?`)) return; p[key] = p[key].filter(t => t.id !== task.id); p.updatedAt = new Date().toISOString(); saveSoon(); render(); });
      actions.append(edit, remove); row.append(check, label, actions); box.append(row);
    }
  }

  function openProject(p = null) {
    ui.projectForm.reset(); $('#projectId').value = p?.id || ''; $('#dialogTitle').textContent = p ? 'Editar proyecto' : 'Nuevo proyecto';
    $('#projectName').value = p?.name || ''; $('#platform').value = p?.platform || ''; $('#projectUrl').value = p?.url || ''; $('#cycle').value = p?.cycle || ''; $('#device').value = p?.device || ''; $('#locale').value = p?.locale || ''; $('#deadline').value = p?.deadline || ''; $('#notes').value = p?.notes || ''; ui.projectDialog.showModal(); $('#projectName').focus();
  }
  function openTask(key, task = null) {
    ui.taskForm.reset(); $('#taskType').value = key; $('#taskId').value = task?.id || ''; const incoming = key === 'incomingTasks';
    $('#taskKind').textContent = incoming ? 'TAREA ENTRANTE' : 'TAREA FIJA'; $('#taskTitle').textContent = task ? 'Editar tarea' : incoming ? 'Añadir tarea entrante' : 'Añadir tarea fija'; $('#taskText').value = task?.text || ''; ui.taskDialog.showModal(); $('#taskText').focus();
  }
  function deleteProject() { const p = active(); if (!p || !confirm(`¿Eliminar «${p.name}» y todas sus tareas? Esta acción no se puede deshacer.`)) return; projects = projects.filter(item => item.id !== p.id); activeId = projects[0]?.id || null; saveSoon(); render(); }

  ui.projectForm.addEventListener('submit', event => {
    event.preventDefault(); const oldId = $('#projectId').value, old = projects.find(p => p.id === oldId), name = $('#projectName').value.trim(); if (!name) return;
    const raw = $('#projectUrl').value.trim(), normalized = raw && !/^https?:\/\//i.test(raw) ? `https://${raw}` : raw, url = normalized ? validUrl(normalized) : '';
    if (raw && !url) { alert('Escribe una URL válida que empiece con http:// o https://.'); $('#projectUrl').focus(); return; }
    const now = new Date().toISOString(); const p = { ...(old || { id: id(), fixedTasks: DEFAULTS.map(text => ({ id: id(), text, done: false, createdAt: now })), incomingTasks: [], createdAt: now }), name, platform: $('#platform').value.trim(), url, cycle: $('#cycle').value.trim(), device: $('#device').value.trim(), locale: $('#locale').value.trim(), deadline: $('#deadline').value, notes: $('#notes').value.trim(), updatedAt: now };
    if (old) projects = projects.map(item => item.id === oldId ? p : item); else { projects.push(p); activeId = p.id; }
    ui.projectDialog.close(); saveSoon(); render();
  });
  ui.taskForm.addEventListener('submit', event => {
    event.preventDefault(); const p = active(); if (!p) return; const key = $('#taskType').value, oldId = $('#taskId').value, value = $('#taskText').value.trim(); if (!value) return;
    const old = p[key].find(t => t.id === oldId); if (old) old.text = value; else p[key].push({ id: id(), text: value, done: false, createdAt: new Date().toISOString() }); p.updatedAt = new Date().toISOString(); ui.taskDialog.close(); saveSoon(); render();
  });
  $$('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
  $('#newProject').addEventListener('click', () => openProject()); $('#emptyNew').addEventListener('click', () => openProject()); $('#welcomeNew').addEventListener('click', () => openProject());
  $('#resetAll').addEventListener('click', () => { if (!projects.length) { alert('Todavía no hay datos para restablecer.'); return; } if (!confirm('¿Restablecer todos los proyectos y sus tareas? Esta acción no se puede deshacer.')) return; projects = []; activeId = null; saveSoon(); render(); });
  ui.search.addEventListener('input', renderList); render();
})();
