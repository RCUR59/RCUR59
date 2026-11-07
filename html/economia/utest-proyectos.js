(() => {
  'use strict';
  const STORAGE = 'administrador.utest.projects.v1';
  const COMMON = [
    'Revisar instrucciones y criterios de aceptación',
    'Confirmar el alcance y la fecha límite',
    'Preparar dispositivo y entorno de prueba',
    'Registrar resultados y evidencias solicitadas'
  ];
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const uid = () => crypto.randomUUID ? crypto.randomUUID() : `ut-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const task = value => ({ id: uid(), text: value, done: false });

  function importCurrentProjects() {
    const definitions = [
      { match: 'tareas proyecto amazon', name: 'Amazon Prime' },
      { match: 'tareas proyecto discovery', name: 'Discovery' },
      { match: 'caribbean customer journey', name: 'Caribbean Customer Journey - Pretrip and Walkaround testing' }
    ];
    const sections = $$('.task-section');
    return definitions.flatMap(def => {
      const section = sections.find(el => el.querySelector('h2')?.textContent.toLocaleLowerCase('es').includes(def.match));
      if (!section) return [];
      const uniqueTasks = $$('.task', section).map(el => (el.querySelector('span')?.textContent || el.textContent).trim()).filter(Boolean).map(task);
      return [{ id: uid(), name: def.name, cycle: '', url: '', device: '', locale: '', deadline: '', notes: '', commonTasks: COMMON.map(task), uniqueTasks, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }];
    });
  }
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw !== null) { const parsed = JSON.parse(raw); return Array.isArray(parsed) ? parsed : []; }
      const initial = importCurrentProjects();
      localStorage.setItem(STORAGE, JSON.stringify(initial));
      return initial;
    } catch (error) { console.warn('El almacenamiento local de proyectos uTest no está disponible.', error); return importCurrentProjects(); }
  }
  let projects = load();
  const list = $('#utpProjectList');
  const search = $('#utpSearch');
  const dialog = $('#utpProjectDialog');
  function save() { try { localStorage.setItem(STORAGE, JSON.stringify(projects)); } catch (error) { console.error('No se pudieron guardar los proyectos uTest.', error); } }
  function counts(p) { const tasks = [...(p.commonTasks || []), ...(p.uniqueTasks || [])], done = tasks.filter(t => t.done).length; return { total: tasks.length, done, pending: tasks.length - done, percent: tasks.length ? Math.round(done / tasks.length * 100) : 0 }; }
  function render() {
    const query = search.value.trim().toLocaleLowerCase('es');
    const shown = projects.filter(p => `${p.name} ${p.cycle}`.toLocaleLowerCase('es').includes(query));
    $('#utpCount').textContent = projects.length;
    list.replaceChildren();
    for (const p of shown) {
      const c = counts(p), card = document.createElement('article'); card.className = 'utp-project-card';
      const head = document.createElement('div'); head.className = 'utp-card-head';
      const titleBox = document.createElement('div'), title = document.createElement('h3'), cycle = document.createElement('p'); title.textContent = p.name; cycle.className = 'utp-card-cycle'; cycle.textContent = p.cycle || 'Ciclo o prueba sin especificar'; titleBox.append(title, cycle); head.append(titleBox);
      const summary = document.createElement('div'); summary.className = 'utp-card-progress'; const countsLabel = document.createElement('span'); countsLabel.textContent = `${c.done} completadas · ${c.pending} pendientes`; const percent = document.createElement('strong'); percent.textContent = `${c.percent}%`; summary.append(countsLabel, percent);
      const track = document.createElement('div'); track.className = 'utp-card-track'; const fill = document.createElement('span'); fill.style.width = `${c.percent}%`; track.append(fill);
      const open = document.createElement('a'); open.className = 'utp-card-open'; open.href = `utest-proyecto.html?id=${encodeURIComponent(p.id)}`; open.textContent = 'Abrir página del proyecto →';
      card.append(head, summary, track, open); list.append(card);
    }
    $('#utpEmpty').hidden = projects.length > 0;
    if (projects.length && !shown.length) { const msg = document.createElement('p'); msg.className = 'utp-empty'; msg.textContent = 'No hay proyectos que coincidan con la búsqueda.'; list.append(msg); }
  }
  function openDialog() { $('#utpProjectForm').reset(); dialog.showModal(); $('#utpName').focus(); }
  $('#utpNewProject').addEventListener('click', openDialog);
  $('[data-utp-create]').addEventListener('click', openDialog);
  $$('[data-utp-close]').forEach(button => button.addEventListener('click', () => dialog.close()));
  search.addEventListener('input', render);
  $('#utpProjectForm').addEventListener('submit', event => {
    event.preventDefault();
    const raw = $('#utpUrl').value.trim();
    const urlValue = raw && !/^https?:\/\//i.test(raw) ? `https://${raw}` : raw;
    let url = '';
    if (urlValue) { try { const parsed = new URL(urlValue); if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error(); url = parsed.href; } catch { alert('Escribe una URL válida que empiece con http:// o https://.'); $('#utpUrl').focus(); return; } }
    const now = new Date().toISOString();
    projects.push({ id: uid(), name: $('#utpName').value.trim(), cycle: $('#utpCycle').value.trim(), url, device: $('#utpDevice').value.trim(), locale: $('#utpLocale').value.trim(), deadline: $('#utpDeadline').value, notes: $('#utpNotes').value.trim(), commonTasks: COMMON.map(task), uniqueTasks: [], createdAt: now, updatedAt: now });
    save(); dialog.close(); render();
  });
  render();
})();
