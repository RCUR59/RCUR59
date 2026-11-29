(() => {
  'use strict';

  const API = '/ADMINISTRADOR/api/utest.php';
  const STORAGE = 'administrador.utest.projects.v1';

  const id = new URLSearchParams(location.search).get('id');
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  const error = $('#utpdError');
  const content = $('#utpdContent');
  const projectDialog = $('#utpdProjectDialog');
  const taskDialog = $('#utpdTaskDialog');
  const resourcesDialog = $('#utpdResourcesDialog');

  let project;
  let draggedQuickLinkId = null;

  function syncLocalProject(updatedProject, deletedId = null) {
    try {
      const raw = localStorage.getItem(STORAGE);
      const list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return;

      let next;
      if (deletedId !== null) {
        next = list.filter(item => String(item.id) !== String(deletedId));
      } else if (updatedProject) {
        const idx = list.findIndex(item => String(item.id) === String(updatedProject.id));
        next = idx >= 0
          ? list.map((item, i) => (i === idx ? updatedProject : item))
          : [...list, updatedProject];
      } else {
        return;
      }

      localStorage.setItem(STORAGE, JSON.stringify(next));
    } catch {
      // Ignorar errores de almacenamiento local
    }
  }

  async function post(body) {
    const r = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    let data = null;
    try {
      data = await r.json();
    } catch {
      if (!r.ok) throw new Error(`Error del servidor (${r.status}).`);
      throw new Error('La respuesta del servidor no es un JSON válido.');
    }

    if (!r.ok) throw new Error(data?.error || 'No se pudo guardar.');
    return data;
  }

  async function load() {
    if (!id) throw new Error('Falta el parámetro id en la URL.');
    const r = await fetch(`${API}?id=${encodeURIComponent(id)}`);

    let data = null;
    try {
      data = await r.json();
    } catch {
      if (!r.ok) throw new Error(`Error del servidor (${r.status}).`);
      throw new Error('La respuesta del servidor no es un JSON válido.');
    }

    if (!r.ok || !data?.project) {
      throw new Error(data?.error || 'No se encontró el proyecto.');
    }
    return data.project;
  }

  function safeLink(v) {
    try {
      const u = new URL(v);
      return ['http:', 'https:'].includes(u.protocol) ? u.href : '';
    } catch {
      return '';
    }
  }

  function counts() {
    const all = [...(project.commonTasks || []), ...(project.uniqueTasks || [])];
    const done = all.filter(t => t.done).length;
    return {
      done,
      pending: all.length - done,
      pct: all.length ? Math.round((done / all.length) * 100) : 0
    };
  }

  function formatDate(v) {
    if (!v) return '';
    const d = new Date(`${v}T12:00:00`);
    return Number.isNaN(d.valueOf())
      ? v
      : new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
  }

  function render() {
    const c = counts();
    content.hidden = false;
    document.title = `${project.name} | uTest`;

    $('#utpdName').textContent = project.name;
    $('#utpdCycle').textContent = project.cycle || 'Proyecto de uTest';

    const link = $('#utpdUrl');
    const href = safeLink(project.url);
    if (link) {
      link.hidden = !href;
      if (href) link.href = href;
    }

    if ($('#utpdDeadline')) {
      const formatted = formatDate(project.deadline);
      $('#utpdDeadline').textContent = formatted;
      $('#utpdDeadline').hidden = !formatted;
    }

    $('#utpdPercent').textContent = `${c.pct}%`;
    $('#utpdBar').style.width = `${c.pct}%`;
    $('#utpdPending').textContent = c.pending;
    $('#utpdDone').textContent = c.done;

    project.links ||= [];
    renderLinks();

    $('#utpdNotes').hidden = !String(project.notes || '').trim();
    $('#utpdNotesText').textContent = project.notes || '';

    group('commonTasks', $('#utpdCommonPending'), $('#utpdCommonDone'), $('#utpdCommonDoneCount'));
    group('uniqueTasks', $('#utpdUniquePending'), $('#utpdUniqueDone'), $('#utpdUniqueDoneCount'));

    syncLocalProject(project);
  }

  function bindQuickLinkReordering() {
    const box = $('#utpdLinkList');
    box.addEventListener('dragstart', event => {
      const card = event.target.closest('.utpd-resource-card');
      if (!card || event.target.closest('button')) { event.preventDefault(); return; }
      draggedQuickLinkId = card.dataset.linkId;
      card.classList.add('dragging');
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', draggedQuickLinkId);
    });
    box.addEventListener('dragend', () => {
      box.querySelectorAll('.utpd-resource-card').forEach(card => card.classList.remove('dragging', 'drop-target'));
      draggedQuickLinkId = null;
    });
    box.addEventListener('dragover', event => {
      const target = event.target.closest('.utpd-resource-card');
      if (!draggedQuickLinkId || !target || target.dataset.linkId === draggedQuickLinkId) return;
      event.preventDefault();
      box.querySelectorAll('.drop-target').forEach(card => card.classList.remove('drop-target'));
      target.classList.add('drop-target');
    });
    box.addEventListener('dragleave', event => {
      const target = event.target.closest('.utpd-resource-card');
      if (target && !target.contains(event.relatedTarget)) target.classList.remove('drop-target');
    });
    box.addEventListener('drop', async event => {
      const target = event.target.closest('.utpd-resource-card');
      if (!draggedQuickLinkId || !target || target.dataset.linkId === draggedQuickLinkId) return;
      event.preventDefault();
      const from = project.links.findIndex(link => String(link.id) === draggedQuickLinkId);
      const to = project.links.findIndex(link => String(link.id) === target.dataset.linkId);
      if (from < 0 || to < 0) return;
      const rect = target.getBoundingClientRect();
      const after = event.clientY > rect.top + rect.height / 2 || (Math.abs(event.clientY - (rect.top + rect.height / 2)) < rect.height * .25 && event.clientX > rect.left + rect.width / 2);
      const ordered = [...project.links];
      const moved = ordered.splice(from, 1)[0];
      let at = to - (from < to ? 1 : 0) + (after ? 1 : 0);
      ordered.splice(Math.max(0, Math.min(at, ordered.length)), 0, moved);
      if (ordered.every((link, index) => String(link.id) === String(project.links[index].id))) return;
      try { await persistLinks(ordered); }
      catch (error) { renderLinks(); alert(error.message); }
    });
  }
  bindQuickLinkReordering();

  function renderLinks() {
    const box = $('#utpdLinkList');
    box.replaceChildren();

    if (!project.links.length) {
      const empty = document.createElement('div');
      empty.className = 'utpd-link-empty';
      empty.textContent = 'Todavía no hay enlaces agregados a este proyecto.';
      box.append(empty);
      return;
    }

    project.links.forEach(link => {
      const card = document.createElement('article');
      card.className = 'utpd-resource-card';
      card.dataset.linkId = String(link.id);
      card.draggable = true;
      card.title = 'Arrastra para cambiar el orden';
      const grip = document.createElement('span');
      grip.className = 'utpd-resource-grip';
      grip.setAttribute('aria-hidden', 'true');
      grip.textContent = '⠿';

      const anchor = document.createElement('a');
      anchor.className = 'utpd-resource-title';
      anchor.textContent = link.title;
      anchor.href = link.url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.draggable = false;
      anchor.title = link.title;

      const actions = document.createElement('div');
      actions.className = 'utpd-resource-actions';

      const edit = document.createElement('button');
      edit.type = 'button';
      AdminActionIcons.apply(edit, 'edit', `Editar enlace: ${link.title}`);
      edit.addEventListener('click', () => editLink(link));

      const remove = document.createElement('button');
      remove.type = 'button';
      AdminActionIcons.apply(remove, 'trash', `Quitar enlace: ${link.title}`);
      remove.addEventListener('click', () => removeLink(link));

      actions.append(edit, remove);
      card.append(grip, anchor, actions);
      box.append(card);
    });
  }

  function normalizeLink(type, value) {
    const raw = value.trim();
    if (type === 'web') {
      const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      const url = new URL(candidate);
      if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error('Usa una dirección web que empiece con http:// o https://.');
      }
      return url.href;
    }

    if (/^file:\/\//i.test(raw)) {
      const url = new URL(raw);
      if (url.protocol !== 'file:') throw new Error('La ruta del archivo no es válida.');
      return url.href;
    }

    const path = raw.replace(/\\/g, '/');
    if (!/^[a-zA-Z]:\//.test(path) && !path.startsWith('/')) {
      throw new Error('Escribe la ruta completa del archivo, por ejemplo C:\\Users\\...\\archivo.pdf.');
    }
    return path.startsWith('/') ? `file://${encodeURI(path)}` : `file:///${encodeURI(path)}`;
  }

  function editLink(link) {
    $('#utpdLinkId').value = link.id;
    $('#utpdLinkType').value = link.type || 'web';
    $('#utpdLinkTitle').value = link.title;
    $('#utpdLinkUrl').value =
      link.type === 'file' && link.url.startsWith('file:///')
        ? decodeURI(link.url.slice(8))
        : link.url;
    $('#utpdResourcesTitle').textContent = 'Editar enlace';
    AdminActionIcons.apply($('#utpdSaveLink'), 'edit', 'Guardar cambios');
    $('#utpdCancelLinkEdit').hidden = false;
    if (!resourcesDialog.open) resourcesDialog.showModal();
    $('#utpdLinkTitle').focus();
  }

  function resetLinkForm() {
    $('#utpdLinkForm').reset();
    $('#utpdLinkId').value = '';
    $('#utpdResourcesTitle').textContent = 'Agregar enlace';
    AdminActionIcons.apply($('#utpdSaveLink'), 'plus', 'Agregar enlace');
    $('#utpdCancelLinkEdit').hidden = true;
  }

  function openResources() {
    resetLinkForm();
    resourcesDialog.showModal();
    $('#utpdLinkTitle').focus();
  }

  resourcesDialog.addEventListener('close', resetLinkForm);

  async function persistLinks(links) {
    const data = await post({ action: 'saveLinks', id: project.id, links });
    project = data.project;
    renderLinks();
    syncLocalProject(project);
  }

  async function removeLink(link) {
    if (!confirm(`¿Quitar el enlace «${link.title}» de este proyecto?`)) return;
    try {
      await persistLinks(project.links.filter(item => item.id !== link.id));
    } catch (e) {
      alert(e.message);
    }
  }

  function group(key, pending, done, count) {
    const list = project[key] || [];
    if (key === 'commonTasks') {
      draw(pending, list, key, false);
      return;
    }
    const a = list.filter(t => !t.done);
    const b = list.filter(t => t.done);
    count.textContent = b.length;
    draw(pending, a, key, false);
    draw(done, b, key, true);
  }

  function draw(box, tasks, key, completed) {
    box.replaceChildren();
    if (!tasks.length) {
      const e = document.createElement('div');
      e.className = 'utpd-empty-tasks';
      e.textContent = completed ? 'Todavía no hay tareas completadas.' : 'No hay tareas pendientes.';
      box.append(e);
      return;
    }

    tasks.forEach(t => {
      const row = document.createElement('div');
      row.className = `utpd-task-row${t.done ? ' done' : ''}`;

      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = Boolean(t.done);
      check.setAttribute('aria-label', `${t.done ? 'Restaurar' : 'Completar'} ${t.text}`);

      check.addEventListener('change', async () => {
        check.disabled = true;
        try {
          await post({
            action: 'saveTask',
            id: t.id,
            projectId: project.id,
            text: t.text,
            done: check.checked
          });
          project = await load();
          render();
        } catch (e) {
          check.checked = !check.checked;
          check.disabled = false;
          alert(e.message);
        }
      });

      const label = document.createElement('span');
      label.className = 'utpd-task-text';
      label.textContent = t.text;

      const actions = document.createElement('div');
      actions.className = 'utpd-row-actions';

      const edit = document.createElement('button');
      edit.type = 'button';
      AdminActionIcons.apply(edit, 'edit', `Editar tarea: ${t.text}`);
      edit.addEventListener('click', () => openTask(t, key));

      const remove = document.createElement('button');
      remove.type = 'button';
      AdminActionIcons.apply(remove, 'trash', `Quitar tarea: ${t.text}`);
      remove.addEventListener('click', async () => {
        if (!confirm(`¿Quitar «${t.text}» de este proyecto?`)) return;
        remove.disabled = true;
        try {
          await post({ action: 'deleteTask', id: t.id, projectId: project.id });
          project = await load();
          render();
        } catch (e) {
          remove.disabled = false;
          alert(e.message);
        }
      });

      actions.append(edit, remove);
      row.append(check, label, actions);
      box.append(row);
    });
  }

  function editProject() {
    $('#utpdNameInput').value = project.name || '';
    $('#utpdCycleInput').value = project.cycle || '';
    $('#utpdUrlInput').value = project.url || '';
    $('#utpdDeviceInput').value = project.device || '';
    $('#utpdLocaleInput').value = project.locale || '';
    $('#utpdDeadlineInput').value = project.deadline || '';
    $('#utpdNotesInput').value = project.notes || '';
    projectDialog.showModal();
    $('#utpdNameInput').focus();
  }

  function openTask(t = null, key = 'uniqueTasks') {
    $('#utpdTaskId').value = t?.id || '';
    $('#utpdTaskType').value = key;
    const common = key === 'commonTasks';
    $('#utpdTaskKicker').textContent = common ? 'TAREAS CÍCLICAS' : 'TAREA ESPECÍFICA';
    $('#utpdTaskHeading').textContent = t ? 'Editar tarea' : common ? 'Añadir tarea repetitiva' : 'Añadir tarea específica';
    $('#utpdTaskText').value = t?.text || '';
    taskDialog.showModal();
    $('#utpdTaskText').focus();
  }

  $('#utpdOpenResources')?.addEventListener('click', openResources);
  $('#utpdQuickAdd')?.addEventListener('click', openResources);
  $('#utpdEditProject')?.addEventListener('click', editProject);

  $('#utpdDeleteProject')?.addEventListener('click', async () => {
    if (!confirm(`¿Eliminar el proyecto «${project.name}» y sus tareas? Esta acción no se puede deshacer.`)) return;
    try {
      await post({ action: 'deleteProject', id: project.id });
      syncLocalProject(null, project.id);
      location.href = '../utest.html#misProyectosUtest';
    } catch (e) {
      alert(e.message);
    }
  });

  $('#utpdAddTask')?.addEventListener('click', () => openTask());
  $('#utpdAddCommonTask')?.addEventListener('click', () => openTask(null, 'commonTasks'));

  $$('[data-utpd-close]').forEach(b =>
    b.addEventListener('click', () => b.closest('dialog')?.close())
  );

  $('#utpdProjectForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const raw = $('#utpdUrlInput').value.trim();
    const candidate = raw && !/^https?:\/\//i.test(raw) ? `https://${raw}` : raw;
    const url = candidate ? safeLink(candidate) : '';
    if (raw && !url) {
      alert('Escribe una URL válida que empiece con http:// o https://.');
      $('#utpdUrlInput').focus();
      return;
    }

    const b = e.submitter;
    if (b) b.disabled = true;
    try {
      const data = await post({
        action: 'saveProject',
        id: project.id,
        name: $('#utpdNameInput').value.trim(),
        cycle: $('#utpdCycleInput').value.trim(),
        url,
        device: $('#utpdDeviceInput').value.trim(),
        locale: $('#utpdLocaleInput').value.trim(),
        deadline: $('#utpdDeadlineInput').value,
        notes: $('#utpdNotesInput').value.trim(),
        links: project.links || []
      });
      project = data.project;
      projectDialog.close();
      render();
    } catch (err) {
      alert(err.message);
    } finally {
      if (b) b.disabled = false;
    }
  });

  $('#utpdLinkType')?.addEventListener('change', () => {
    $('#utpdLinkUrl').placeholder =
      $('#utpdLinkType').value === 'file'
        ? 'C:\\Users\\...\\archivo.pdf o file:///C:/...'
        : 'https://...';
  });

  $('#utpdCancelLinkEdit')?.addEventListener('click', resetLinkForm);

  $('#utpdLinkForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const title = $('#utpdLinkTitle').value.trim();
    const type = $('#utpdLinkType').value;
    const raw = $('#utpdLinkUrl').value.trim();
    const linkId = $('#utpdLinkId').value;
    if (!title || !raw) return;

    let url;
    try {
      url = normalizeLink(type, raw);
    } catch (err) {
      alert(err.message);
      $('#utpdLinkUrl').focus();
      return;
    }

    const item = {
      id: linkId || (crypto.randomUUID ? crypto.randomUUID() : `link-${Date.now()}-${Math.random().toString(36).slice(2)}`),
      title,
      url,
      type
    };
    const links = linkId
      ? project.links.map(link => (link.id === linkId ? item : link))
      : [...project.links, item];

    const button = $('#utpdSaveLink');
    if (button) button.disabled = true;
    try {
      await persistLinks(links);
      resetLinkForm();
    } catch (err) {
      alert(err.message);
    } finally {
      if (button) button.disabled = false;
    }
  });

  $('#utpdTaskForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const text = $('#utpdTaskText').value.trim();
    if (!text) return;

    const taskId = $('#utpdTaskId').value;
    const key = $('#utpdTaskType').value || 'uniqueTasks';
    const tasks = project[key] || [];
    const old = tasks.find(t => String(t.id) === taskId);
    const type = key === 'commonTasks' ? 'recurring' : 'specific';

    const button = e.submitter;
    if (button) button.disabled = true;
    try {
      await post({
        action: 'saveTask',
        id: old?.id || 0,
        projectId: project.id,
        type,
        text,
        done: old?.done || false,
        sortOrder: tasks.length
      });
      project = await load();
      taskDialog.close();
      render();
    } catch (err) {
      alert(err.message);
    } finally {
      if (button) button.disabled = false;
    }
  });

  async function initializeProject() {
    if (!id) throw new Error('Falta el parámetro id en la URL.');
    await post({ action: 'resetRecurringTasks', projectId: Number(id) });
    return load();
  }

  initializeProject()
    .then(p => {
      project = p;
      render();
    })
    .catch(e => {
      error.hidden = false;
      error.textContent = `No se pudo abrir el proyecto: ${e.message}`;
      document.title = 'Proyecto no disponible | uTest';
    });
})();