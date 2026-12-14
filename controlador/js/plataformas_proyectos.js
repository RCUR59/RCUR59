(() => {
  'use strict';

  const API = '/ADMINISTRADOR/api/utest.php';
  const STORAGE = 'administrador.utest.projects.v1';

  const COMMON = [
    'Revisar instrucciones y criterios de aceptación',
    'Confirmar el alcance y la fecha límite',
    'Preparar dispositivo y entorno de prueba',
    'Registrar resultados y evidencias solicitadas'
  ];

  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const uid = () => crypto.randomUUID
    ? crypto.randomUUID()
    : `ut-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const task = text => ({ id: uid(), text, done: false });

  async function request(url, options = {}) {
    const r = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });

    let data = null;
    try {
      data = await r.json();
    } catch {
      if (!r.ok) throw new Error(`Error del servidor (${r.status}).`);
      throw new Error('La respuesta del servidor no es un JSON válido.');
    }

    if (!r.ok) throw new Error(data?.error || 'No se pudo completar la operación.');
    return data;
  }

  function importCurrent() {
    const defs = [
      { match: 'tareas proyecto amazon', name: 'Amazon Prime' },
      { match: 'tareas proyecto discovery', name: 'Discovery' },
      { match: 'caribbean customer journey', name: 'Caribbean Customer Journey - Pretrip and Walkaround testing' }
    ];
    const sections = $$('.task-section');

    return defs.flatMap(d => {
      const section = sections.find(el =>
        el.querySelector('h2')?.textContent.toLocaleLowerCase('es').includes(d.match)
      );
      if (!section) return [];

      const uniqueTasks = $$('.task', section)
        .map(el => (el.querySelector('span')?.textContent || el.textContent).trim())
        .filter(Boolean)
        .map(task);

      return [{
        id: uid(),
        name: d.name,
        cycle: '',
        url: '',
        device: '',
        locale: '',
        deadline: '',
        notes: '',
        commonTasks: COMMON.map(task),
        uniqueTasks
      }];
    });
  }

  function readLocal() {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
      const imported = importCurrent();
      if (imported.length) localStorage.setItem(STORAGE, JSON.stringify(imported));
      return imported;
    } catch {
      return importCurrent();
    }
  }

  function writeLocal(items) {
    try {
      localStorage.setItem(STORAGE, JSON.stringify(items));
    } catch {
      // Ignorar errores de cuota o modo privado
    }
  }

  let projects = [];
  const list = $('#utpProjectList');
  const dialog = $('#utpProjectDialog');
  const emptyEl = $('#utpEmpty');
  const defaultEmptyText = emptyEl?.textContent || 'No hay proyectos registrados.';

  async function post(body) {
    return request(API, { method: 'POST', body: JSON.stringify(body) });
  }

  function counts(p) {
    const all = [...(p.commonTasks || []), ...(p.uniqueTasks || [])];
    const done = all.filter(t => t.done).length;
    return {
      total: all.length,
      done,
      pending: all.length - done,
      percent: all.length ? Math.round((done / all.length) * 100) : 0
    };
  }

  function render() {
    if (!list) return;
    const shown = projects;
    list.replaceChildren();

    for (const p of shown) {
      const c = counts(p);
      const card = document.createElement('a');
      card.className = 'utp-project-card';
      card.href = `proyectos/utest-proyecto.html?id=${encodeURIComponent(p.id)}`;
      card.setAttribute('aria-label', `Abrir proyecto ${p.name}`);

      const head = document.createElement('div');
      head.className = 'utp-card-head';

      const box = document.createElement('div');
      const title = document.createElement('h3');
      const cycle = document.createElement('p');
      title.textContent = p.name;
      cycle.className = 'utp-card-cycle';
      cycle.textContent = p.cycle || 'Ciclo o prueba sin especificar';
      box.append(title, cycle);
      head.append(box);

      const summary = document.createElement('div');
      summary.className = 'utp-card-progress';
      const label = document.createElement('span');
      const pct = document.createElement('strong');
      label.textContent = `${c.done} completadas · ${c.pending} pendientes`;
      pct.textContent = `${c.percent}%`;
      summary.append(label, pct);

      const track = document.createElement('div');
      track.className = 'utp-card-track';
      const fill = document.createElement('span');
      fill.style.width = `${c.percent}%`;
      track.append(fill);

      card.append(head, summary, track);
      list.append(card);
    }

    if (emptyEl) {
      emptyEl.textContent = defaultEmptyText;
      emptyEl.hidden = projects.length > 0;
    }

    if (projects.length && !shown.length) {
      const msg = document.createElement('p');
      msg.className = 'utp-empty';
      msg.textContent = 'No hay proyectos que coincidan con la búsqueda.';
      list.append(msg);
    }
  }

  function openDialog() {
    if (!dialog) return;
    $('#utpProjectForm')?.reset();
    dialog.showModal();
    $('#utpName')?.focus();
  }

  $('#utpNewProject')?.addEventListener('click', openDialog);
  $('[data-utp-create]')?.addEventListener('click', openDialog);
  $$('[data-utp-close]').forEach(b => b.addEventListener('click', () => dialog?.close()));

  $('#utpProjectForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const raw = ($('#utpUrl')?.value || '').trim();
    const candidate = raw && !/^https?:\/\//i.test(raw) ? `https://${raw}` : raw;

    let url = '';
    if (candidate) {
      try {
        const u = new URL(candidate);
        if (!['http:', 'https:'].includes(u.protocol)) throw new Error();
        url = u.href;
      } catch {
        alert('Escribe una URL válida que empiece con http:// o https://.');
        $('#utpUrl')?.focus();
        return;
      }
    }

    const button = e.submitter;
    if (button) button.disabled = true;

    try {
      const data = await post({
        action: 'saveProject',
        name: ($('#utpName')?.value || '').trim(),
        cycle: ($('#utpCycle')?.value || '').trim(),
        url,
        device: ($('#utpDevice')?.value || '').trim(),
        locale: ($('#utpLocale')?.value || '').trim(),
        deadline: $('#utpDeadline')?.value || '',
        notes: ($('#utpNotes')?.value || '').trim()
      });

      if (data?.project) {
        projects.push(data.project);
        writeLocal(projects);
      }
      dialog?.close();
      render();
    } catch (err) {
      alert(err.message);
    } finally {
      if (button) button.disabled = false;
    }
  });

  (async () => {
    try {
      const saved = readLocal();
      const data = await post({ action: 'sync', projects: saved });
      projects = Array.isArray(data?.projects) ? data.projects : saved;
      writeLocal(projects);
      render();
    } catch (err) {
      if (emptyEl) {
        emptyEl.hidden = false;
        emptyEl.textContent = `No se pudo cargar la base de datos: ${err.message}`;
      }
      list?.replaceChildren();
    }
  })();
})();



