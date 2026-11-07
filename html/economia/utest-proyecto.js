(() => {
  'use strict';
  const STORAGE = 'administrador.utest.projects.v1';
  const id = new URLSearchParams(location.search).get('id');
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  let projects;
  try { const parsed = JSON.parse(localStorage.getItem(STORAGE) || '[]'); projects = Array.isArray(parsed) ? parsed : []; }
  catch { projects = []; }
  let project = projects.find(item => item.id === id);
  const error = $('#utpdError'), content = $('#utpdContent'), projectDialog = $('#utpdProjectDialog'), taskDialog = $('#utpdTaskDialog');
  if (!project) { error.hidden = false; document.title = 'Proyecto no encontrado | uTest'; return; }
  project.commonTasks ||= [];
  project.uniqueTasks ||= [];

  function save() {
    project.updatedAt = new Date().toISOString();
    projects = projects.map(item => item.id === project.id ? project : item);
    try { localStorage.setItem(STORAGE, JSON.stringify(projects)); } catch (e) { console.error('No se pudieron guardar los cambios del proyecto.', e); }
  }
  function safeLink(value) { try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; } catch { return ''; } }
  function counts() { const tasks = [...project.commonTasks, ...project.uniqueTasks], done = tasks.filter(t => t.done).length; return { total: tasks.length, done, pending: tasks.length - done, pct: tasks.length ? Math.round(done / tasks.length * 100) : 0 }; }
  function formatDate(value) { if (!value) return ''; const d = new Date(`${value}T12:00:00`); return Number.isNaN(d.valueOf()) ? value : new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' }).format(d); }
  function render() {
    const c = counts(); content.hidden = false; document.title = `${project.name} | uTest`;
    $('#utpdName').textContent = project.name; $('#utpdCycle').textContent = project.cycle || 'Proyecto de uTest';
    const link = $('#utpdUrl'), href = safeLink(project.url); link.hidden = !href; if (href) link.href = href;
    $('#utpdPercent').textContent = `${c.pct}%`; $('#utpdBar').style.width = `${c.pct}%`; $('#utpdPending').textContent = c.pending; $('#utpdDone').textContent = c.done;
    const info = $('#utpdInfo'); info.replaceChildren();
    [['Dispositivo', project.device], ['Idioma / región', project.locale], ['Fecha límite', formatDate(project.deadline)], ['Plataforma', 'uTest']].forEach(([label, value]) => {
      const article = document.createElement('article'), title = document.createElement('span'), data = document.createElement('strong'); title.textContent = label; data.textContent = value || 'Sin especificar'; article.append(title, data); info.append(article);
    });
    $('#utpdNotes').hidden = !String(project.notes || '').trim(); $('#utpdNotesText').textContent = project.notes || '';
    renderGroup('commonTasks', $('#utpdCommonPending'), $('#utpdCommonDone'), $('#utpdCommonDoneCount'));
    renderGroup('uniqueTasks', $('#utpdUniquePending'), $('#utpdUniqueDone'), $('#utpdUniqueDoneCount'));
  }
  function renderGroup(key, pendingBox, doneBox, doneCount) {
    const pending = project[key].filter(t => !t.done), done = project[key].filter(t => t.done); doneCount.textContent = done.length;
    drawTasks(pendingBox, pending, key, false); drawTasks(doneBox, done, key, true);
  }
  function drawTasks(box, tasks, key, completed) {
    box.replaceChildren();
    if (!tasks.length) { const empty = document.createElement('div'); empty.className = 'utpd-empty-tasks'; empty.textContent = completed ? 'Todavía no hay tareas completadas.' : 'No hay tareas pendientes.'; box.append(empty); return; }
    tasks.forEach(task => {
      const row = document.createElement('div'); row.className = `utpd-task-row${completed ? ' done' : ''}`;
      const check = document.createElement('input'); check.type = 'checkbox'; check.checked = Boolean(task.done); check.setAttribute('aria-label', `${task.done ? 'Restaurar' : 'Completar'} ${task.text}`);
      check.addEventListener('change', () => { task.done = check.checked; save(); render(); });
      const label = document.createElement('span'); label.className = 'utpd-task-text'; label.textContent = task.text;
      row.append(check, label);
      if (key === 'uniqueTasks') {
        const actions = document.createElement('div'); actions.className = 'utpd-row-actions';
        const edit = document.createElement('button'); edit.type = 'button'; edit.textContent = 'Editar'; edit.addEventListener('click', () => openTask(task));
        const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Quitar'; remove.addEventListener('click', () => { if (!confirm(`¿Quitar «${task.text}» de este proyecto?`)) return; project.uniqueTasks = project.uniqueTasks.filter(t => t.id !== task.id); save(); render(); });
        actions.append(edit, remove); row.append(actions);
      }
      box.append(row);
    });
  }
  function openProjectEdit() {
    $('#utpdNameInput').value = project.name || ''; $('#utpdCycleInput').value = project.cycle || ''; $('#utpdUrlInput').value = project.url || '';
    $('#utpdDeviceInput').value = project.device || ''; $('#utpdLocaleInput').value = project.locale || ''; $('#utpdDeadlineInput').value = project.deadline || ''; $('#utpdNotesInput').value = project.notes || '';
    projectDialog.showModal(); $('#utpdNameInput').focus();
  }
  function openTask(task = null) { $('#utpdTaskId').value = task?.id || ''; $('#utpdTaskHeading').textContent = task ? 'Editar tarea' : 'Añadir tarea específica'; $('#utpdTaskText').value = task?.text || ''; taskDialog.showModal(); $('#utpdTaskText').focus(); }
  $('#utpdEditProject').addEventListener('click', openProjectEdit);
  $('#utpdDeleteProject').addEventListener('click', () => { if (!confirm(`¿Eliminar el proyecto «${project.name}» y sus tareas? Esta acción no se puede deshacer.`)) return; projects = projects.filter(item => item.id !== project.id); try { localStorage.setItem(STORAGE, JSON.stringify(projects)); } catch {} location.href = 'utest.html#misProyectosUtest'; });
  $('#utpdAddTask').addEventListener('click', () => openTask());
  $$('[data-utpd-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
  $('#utpdProjectForm').addEventListener('submit', event => {
    event.preventDefault(); const raw = $('#utpdUrlInput').value.trim(), candidate = raw && !/^https?:\/\//i.test(raw) ? `https://${raw}` : raw, url = candidate ? safeLink(candidate) : '';
    if (raw && !url) { alert('Escribe una URL válida que empiece con http:// o https://.'); $('#utpdUrlInput').focus(); return; }
    project.name = $('#utpdNameInput').value.trim(); project.cycle = $('#utpdCycleInput').value.trim(); project.url = url; project.device = $('#utpdDeviceInput').value.trim(); project.locale = $('#utpdLocaleInput').value.trim(); project.deadline = $('#utpdDeadlineInput').value; project.notes = $('#utpdNotesInput').value.trim(); save(); projectDialog.close(); render();
  });
  $('#utpdTaskForm').addEventListener('submit', event => {
    event.preventDefault(); const value = $('#utpdTaskText').value.trim(); if (!value) return; const taskId = $('#utpdTaskId').value, old = project.uniqueTasks.find(t => t.id === taskId);
    if (old) old.text = value; else project.uniqueTasks.push({ id: crypto.randomUUID ? crypto.randomUUID() : `task-${Date.now()}`, text: value, done: false });
    save(); taskDialog.close(); render();
  });
  render();
})();
