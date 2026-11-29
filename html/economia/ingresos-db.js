(() => {
  'use strict';

  const API = '../../api/ingresos.php';
  const LEGACY_STORAGE_KEY = 'administrador.ingresos.paneles.v1';
  const panelDefinitions = [
    { id: 'fuentes', title: 'FUENTES' },
    { id: 'freelancer', title: 'FREELANCER' },
    { id: 'sin-intereses', title: 'SIN INTERESES' },
    { id: 'con-intereses', title: 'CON INTERESES' },
    { id: 'por-hacer', title: 'TAREAS POR HACER' },
    { id: 'estrategias', title: 'ESTRATEGIAS' },
    { id: 'nuevas-formas', title: 'NUEVAS FORMAS' }
  ];
  const panelIds = new Set(panelDefinitions.map(panel => panel.id));
  const seedTasks = [
    ...['IUR', 'FREELANCER'].map((text, index) => ({ task_key: `seed-fuentes-${index + 1}`, panel: 'fuentes', descripcion: text, completada: false })),
    ...['UTEST - DISCOVERY', 'AIR TM - AMAZON', 'MICRO1 - RUMI'].map((text, index) => ({ task_key: `seed-freelancer-${index + 1}`, panel: 'freelancer', descripcion: text, completada: false })),
    ...['JOSE - MA', 'JUAN LUIS', 'DAMARIS', 'DANIEL', 'EVELIN', 'ELIANA', 'ENMANNUEL', 'DONBACK', 'STEVE', 'MARIA', 'BRU', 'Elizabeth'].map((text, index) => ({ task_key: `seed-sin-intereses-${index + 1}`, panel: 'sin-intereses', descripcion: text, completada: false })),
    ...['BPD - ESTRA CREDIT', 'BPD - LOAN', 'BHD', 'QIK - LOAN', 'BSC - LOAN', 'BSC - CREDIT CARD - 02', 'VIMENCA CREDIT CARD- 10', 'QIK - CREDIT CARD 16', '-21', 'CIBAO - CREDIT CARD - 28'].map((text, index) => ({ task_key: `seed-con-intereses-${index + 1}`, panel: 'con-intereses', descripcion: text, completada: false })),
    ...['CON ALEGRIA PROYECTOS DE VIDEOS - EL CAFÉ - FREGAR - COCINAR - UN PLATO / claru ai / contratated', 'Projecto de Audio - 15-20 USD /HR → https://www.freelancer.com/groups/freelancer-onboarding/feed/436022/comments?uniqid=62600608-538174-6ad252d7-b34e3c3d&linkid=2', 'https://app.telusinternational.ai/contributor/jobs/my-applications', 'BANESCO / CARIBE / BANRESERVAS / WOMAN', 'BPD - SOLITIA DE PRESTAMO EN APLICACION →COBRA MUCHO SEGURO DEUDOR / PUEDES USARLO PARA ACTIVAR A BHD 150,000.00', 'ALIENIER - PROYECTO IUR', 'Crowtado → Cepillado - 8 USD'].map((text, index) => ({ task_key: `seed-por-hacer-${index + 1}`, panel: 'por-hacer', descripcion: text, completada: false })),
    ...['WOMAN → DEE - talk about she don’t have capital', 'QIK AGREGAR DINERO → SOLO DEBITOS VISA POR AHORA', 'BANCO SATNA CRUZ DICE TARJETA NO PERMITIDA', 'QIK DICE TARJETA NO PERMITIDA', 'VIMENCA DICE TARJETA NO PERMITIDA', 'VIMENCA CREDIT CAR - SANTA JAVIER - 138.000'].map((text, index) => ({ task_key: `seed-realizadas-${index + 1}`, panel: 'por-hacer', descripcion: text, completada: true })),
    ...['Estudiar pago mínimo intereses', 'bpd CONSOLIDAR - BAJO INTERESS / ABRIR LINEAS BHD / BPD', '1 - AÑO DE TRABAJOS SIN GASTOS', 'AFTER PAY - BSC - LINEA DE CREDITO', 'BHD - PETRONILA - CORREO PRESTAMO → LOAN / LINEA BHD / BPD', 'Waitng for invest ments  - iur - airtm - tarjeta de vimenca o santa cruz / QIK ADQUIRE MONEY FROM OTHER CREDIT CARD', 'DESEMBOLSOS DEL BPD GENERAN DINERO'].map((text, index) => ({ task_key: `seed-estrategias-${index + 1}`, panel: 'estrategias', descripcion: text, completada: false })),
    ...['I - CRIPTO METODO', 'WMAN', 'lm trainer', 'crowtado 1 hour a day', 'AIRTM - JOB', 'MERCOR INTERVIEW', 'OPENTRAIN SING UP', 'SHAIP SING UP', 'ALIGNER SIGUP'].map((text, index) => ({ task_key: `seed-nuevas-formas-${index + 1}`, panel: 'nuevas-formas', descripcion: text, completada: false }))
  ];

  const panels = panelDefinitions.map(panel => ({ ...panel, tasks: [] }));
  const grid = document.getElementById('panelGrid');
  let draggedRow = null;
  const dialog = document.getElementById('taskDialog');
  const form = document.getElementById('taskForm');
  let activePanelId = null;
  let editingTaskKey = null;

  function setStatus(message, error = false, retry = false) {
    const status = document.getElementById('databaseStatus');
    status.classList.toggle('error', error);
    document.getElementById('databaseMessage').textContent = message;
    document.getElementById('retryDatabase').hidden = !retry;
  }

  async function request(url, options = {}) {
    const response = await fetch(url, { cache: 'no-store', ...options });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.error || 'No se pudo conectar con MySQL.');
    return data;
  }

  function getInitialTasks() {
    try {
      const saved = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || 'null');
      if (Array.isArray(saved) && saved.every(panel => panel && typeof panel.id === 'string' && Array.isArray(panel.tasks))) {
        const imported = [];
        const usedKeys = new Set();
        const orderByPanel = new Map();
        saved.forEach(panel => {
          const targetPanel = panel.id === 'realizadas' ? 'por-hacer' : panel.id;
          if (!panelIds.has(targetPanel)) return;
          (panel.tasks || []).forEach((task, index) => {
            const descripcion = typeof task === 'string' ? task : task?.text;
            if (typeof descripcion !== 'string' || !descripcion.trim()) return;
            let key = String(task?.id || `migrada-${panel.id}-${index + 1}`).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 110);
            while (usedKeys.has(key)) key = `${key}-${index + 1}`.slice(0, 120);
            usedKeys.add(key);
            const orden = orderByPanel.get(targetPanel) || 0;
            orderByPanel.set(targetPanel, orden + 1);
            imported.push({
              task_key: key,
              panel: targetPanel,
              descripcion: descripcion.trim(),
              completada: panel.id === 'realizadas' || Boolean(task?.completed),
              orden
            });
          });
        });
        if (imported.length) return imported;
      }
    } catch {
      // Si no hay respaldo local válido, la tabla se inicia con las listas originales.
    }
    const orders = new Map();
    return seedTasks.map(task => {
      const orden = orders.get(task.panel) || 0;
      orders.set(task.panel, orden + 1);
      return { ...task, orden };
    });
  }

  async function initializeDatabase() {
    setStatus('Conectando con la base de datos…');
    try {
      await request(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'inicializar', tareas: getInitialTasks() })
      });
      await loadTasks();
      setStatus('Conectado: los cambios se guardan en la base de datos MySQL.');
    } catch (error) {
      panels.forEach(panel => { panel.tasks = []; });
      render();
      setStatus(`No se pudo conectar con MySQL: ${error.message}`, true, true);
    }
  }

  async function loadTasks() {
    const data = await request(API);
    panels.forEach(panel => { panel.tasks = []; });
    (data.tareas || []).forEach(row => {
      const panel = panels.find(item => item.id === row.panel_key);
      if (!panel) return;
      panel.tasks.push({
        id: row.task_key,
        text: row.descripcion,
        completed: Number(row.completada) === 1,
        order: Number(row.orden) || 0
      });
    });
    panels.forEach(panel => panel.tasks.sort((a, b) => a.order - b.order));
    render();
  }

  async function saveTask(task, panel, message = 'Tarea actualizada.') {
    const order = panel.tasks.findIndex(item => item.id === task.id);
    await request(API, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task_key: task.id, panel: panel.id, descripcion: task.text, completada: task.completed, orden: Math.max(order, 0) })
    });
    await loadTasks();
    setStatus('Conectado: los cambios se guardan en la base de datos MySQL.');
  }

  function makeIconButton(action, label, handler) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', label);
    window.AdminActionIcons?.apply(button, action, label);
    button.addEventListener('click', handler);
    return button;
  }

  function appendTaskText(container, text) {
    text.split(/(https?:\/\/[^\s]+)/g).forEach(piece => {
      if (/^https?:\/\//i.test(piece)) {
        const link = document.createElement('a');
        link.href = piece;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = piece;
        container.appendChild(link);
      } else {
        container.appendChild(document.createTextNode(piece));
      }
    });
  }

  function renderTask(panel, task) {
    const row = document.createElement('div');
    row.className = `task-row${task.completed ? ' completed' : ''}`;
    row.dataset.taskKey = task.id;
    row.draggable = true;
    const checkbox = document.createElement('input');
    checkbox.className = 'task-check';
    checkbox.type = 'checkbox';
    checkbox.checked = Boolean(task.completed);
    checkbox.setAttribute('aria-label', `${task.completed ? 'Marcar como pendiente' : 'Marcar como realizada'}: ${task.text}`);
    checkbox.addEventListener('change', async () => {
      const previous = task.completed;
      task.completed = checkbox.checked;
      checkbox.disabled = true;
      try { await saveTask(task, panel); }
      catch (error) { task.completed = previous; checkbox.checked = previous; setStatus(error.message, true, true); alert(error.message); }
      finally { checkbox.disabled = false; }
    });

    const text = document.createElement('div');
    text.className = 'task-text';
    appendTaskText(text, task.text);
    const actions = document.createElement('div');
    actions.className = 'task-actions';
    actions.append(
      makeIconButton('edit', `Editar tarea: ${task.text}`, () => openDialog(panel.id, task.id)),
      makeIconButton('trash', `Eliminar tarea: ${task.text}`, () => removeTask(panel, task))
    );
    row.append(checkbox, text, actions);
    return row;
  }

  function makeTaskSection(label, tasks, panel) {
    const section = document.createElement('section');
    section.className = 'task-section';
    const heading = document.createElement('div');
    heading.className = 'task-section-heading';
    const name = document.createElement('span');
    name.textContent = label;
    const count = document.createElement('span');
    count.className = 'task-count';
    count.textContent = String(tasks.length);
    heading.append(name, count);
    const list = document.createElement('div');
    list.className = 'task-list';
    tasks.forEach(task => list.appendChild(renderTask(panel, task)));
    if (!tasks.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-list';
      empty.textContent = label === 'Pendientes' ? 'No hay tareas pendientes.' : 'Aún no hay tareas realizadas.';
      list.appendChild(empty);
    }
    section.append(heading, list);
    return section;
  }

  function renderPanel(panel) {
    const card = document.createElement('article');
    card.className = 'task-panel';
    card.dataset.panelId = panel.id;
    const pending = panel.tasks.filter(task => !task.completed);
    const completed = panel.tasks.filter(task => task.completed);
    const percent = panel.tasks.length ? Math.round((completed.length / panel.tasks.length) * 100) : 0;
    const head = document.createElement('div');
    head.className = 'panel-head';
    const titleWrap = document.createElement('div');
    titleWrap.className = 'panel-title-wrap';
    const kicker = document.createElement('p');
    kicker.className = 'panel-kicker';
    kicker.textContent = 'PANEL DE INGRESOS';
    const title = document.createElement('h2');
    title.textContent = panel.title;
    const subtitle = document.createElement('p');
    subtitle.className = 'panel-subtitle';
    subtitle.textContent = `${completed.length} realizadas · ${pending.length} pendientes`;
    titleWrap.append(kicker, title, subtitle);
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'add-task';
    add.setAttribute('aria-label', `Agregar tarea a ${panel.title}`);
    window.AdminActionIcons?.apply(add, 'plus', `Agregar tarea a ${panel.title}`);
    add.addEventListener('click', () => openDialog(panel.id));
    head.append(titleWrap, add);
    card.appendChild(head);

    const progressLabel = document.createElement('div');
    progressLabel.className = 'progress-label';
    const progressText = document.createElement('span');
    progressText.textContent = 'Avance';
    const progressPercent = document.createElement('strong');
    progressPercent.textContent = `${percent}%`;
    progressLabel.append(progressText, progressPercent);
    const track = document.createElement('div');
    track.className = 'progress-track';
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-label', `Avance de ${panel.title}`);
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', '100');
    track.setAttribute('aria-valuenow', String(percent));
    const bar = document.createElement('span');
    bar.style.width = `${percent}%`;
    track.appendChild(bar);
    card.append(progressLabel, track, makeTaskSection('Pendientes', pending, panel), makeTaskSection('Realizadas', completed, panel));
    return card;
  }

  function render() {
    grid.replaceChildren(...panels.map(renderPanel));
    const allTasks = panels.flatMap(panel => panel.tasks);
    document.getElementById('pendingTotal').textContent = String(allTasks.filter(task => !task.completed).length);
    document.getElementById('completedTotal').textContent = String(allTasks.filter(task => task.completed).length);
  }

  function openDialog(panelId, taskKey = null) {
    activePanelId = panelId;
    editingTaskKey = taskKey;
    const panel = panels.find(item => item.id === panelId);
    const task = taskKey ? panel?.tasks.find(item => item.id === taskKey) : null;
    document.getElementById('dialogTitle').textContent = task ? 'Editar tarea' : 'Agregar tarea';
    document.getElementById('taskText').value = task?.text || '';
    dialog.showModal();
    document.getElementById('taskText').focus();
  }

  async function removeTask(panel, task) {
    if (!confirm(`¿Eliminar esta tarea de ${panel.title}?`)) return;
    try {
      await request(`${API}?task_key=${encodeURIComponent(task.id)}`, { method: 'DELETE' });
      await loadTasks();
      setStatus('Conectado: los cambios se guardan en la base de datos MySQL.');
    } catch (error) {
      setStatus(error.message, true, true);
      alert(error.message);
    }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const panel = panels.find(item => item.id === activePanelId);
    const text = document.getElementById('taskText').value.trim();
    if (!panel || !text) return;
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      if (editingTaskKey) {
        const task = panel.tasks.find(item => item.id === editingTaskKey);
        if (!task) throw new Error('No se encontró la tarea que deseas editar.');
        await request(API, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ task_key: task.id, panel: panel.id, descripcion: text, completada: task.completed, orden: task.order })
        });
      } else {
        await request(API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ task_key: `task-${crypto.randomUUID()}`, panel: panel.id, descripcion: text, completada: false, orden: panel.tasks.length })
        });
      }
      dialog.close();
      await loadTasks();
      setStatus('Conectado: los cambios se guardan en la base de datos MySQL.');
    } catch (error) {
      setStatus(error.message, true, true);
      alert(error.message);
    } finally {
      submit.disabled = false;
    }
  });

  document.getElementById('closeDialog').addEventListener('click', () => dialog.close());
  document.getElementById('cancelDialog').addEventListener('click', () => dialog.close());
  document.getElementById('retryDatabase').addEventListener('click', initializeDatabase);
  dialog.addEventListener('close', () => { form.reset(); editingTaskKey = null; });
  grid.addEventListener('dragstart', event => {
    const row = event.target.closest('.task-row');
    if (!row) return;
    draggedRow = row;
    row.classList.add('dragging');
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', row.dataset.taskKey);
  });

  grid.addEventListener('dragend', event => {
    event.target.closest('.task-row')?.classList.remove('dragging');
    draggedRow = null;
  });

  grid.addEventListener('dragover', event => {
    if (!draggedRow) return;
    const destination = event.target.closest('.task-list');
    if (!destination || destination !== draggedRow.parentElement) return;
    event.preventDefault();
    const target = event.target.closest('.task-row');
    if (!target || target === draggedRow) return;
    const bounds = target.getBoundingClientRect();
    destination.insertBefore(draggedRow, event.clientY < bounds.top + bounds.height / 2 ? target : target.nextSibling);
  });

  grid.addEventListener('drop', async event => {
    if (!draggedRow) return;
    const list = event.target.closest('.task-list');
    if (!list || list !== draggedRow.parentElement) return;
    event.preventDefault();
    const panelCard = list.closest('.task-panel');
    const panel = panels.find(item => item.id === panelCard?.dataset.panelId);
    if (!panel) return;
    const changedGroup = [...list.querySelectorAll('.task-row')].map(row => row.dataset.taskKey);
    const changedSet = new Set(changedGroup);
    let next = 0;
    const orderedKeys = panel.tasks.map(task => changedSet.has(task.id) ? changedGroup[next++] : task.id);
    try {
      await request(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'reordenar', panel: panel.id, task_keys: orderedKeys })
      });
      await loadTasks();
      setStatus('Orden actualizado en la base de datos MySQL.');
    } catch (error) {
      await loadTasks();
      setStatus(error.message, true, true);
    }
  });

  initializeDatabase();
})();



