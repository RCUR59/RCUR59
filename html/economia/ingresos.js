(() => {
  'use strict';

  const STORAGE_KEY = 'administrador.ingresos.paneles.v1';
  const seedPanels = [
    { id: 'fuentes', title: 'FUENTES', tasks: ['IUR', 'FREELANCER'] },
    { id: 'freelancer', title: 'FREELANCER', tasks: ['UTEST - DISCOVERY', 'AIR TM - AMAZON', 'MICRO1 - RUMI'] },
    { id: 'sin-intereses', title: 'SIN INTERESES', tasks: ['JOSE - MA', 'JUAN LUIS', 'DAMARIS', 'DANIEL', 'EVELIN', 'ELIANA', 'ENMANNUEL', 'DONBACK', 'STEVE', 'MARIA', 'BRU', 'Elizabeth'] },
    { id: 'con-intereses', title: 'CON INTERESES', tasks: ['BPD - ESTRA CREDIT', 'BPD - LOAN', 'BHD', 'QIK - LOAN', 'BSC - LOAN', 'BSC - CREDIT CARD - 02', 'VIMENCA CREDIT CARD- 10', 'QIK - CREDIT CARD 16', '-21', 'CIBAO - CREDIT CARD - 28'] },
    { id: 'por-hacer', title: 'TAREAS POR HACER', tasks: ['CON ALEGRIA PROYECTOS DE VIDEOS - EL CAFÉ - FREGAR - COCINAR - UN PLATO / claru ai / contratated', 'Projecto de Audio - 15-20 USD /HR → https://www.freelancer.com/groups/freelancer-onboarding/feed/436022/comments?uniqid=62600608-538174-6ad252d7-b34e3c3d&linkid=2', 'https://app.telusinternational.ai/contributor/jobs/my-applications', 'BANESCO / CARIBE / BANRESERVAS / WOMAN', 'BPD - SOLITIA DE PRESTAMO EN APLICACION →COBRA MUCHO SEGURO DEUDOR / PUEDES USARLO PARA ACTIVAR A BHD 150,000.00', 'ALIENIER - PROYECTO IUR', 'Crowtado → Cepillado - 8 USD'] },
    { id: 'estrategias', title: 'ESTRATEGIAS', tasks: ['Estudiar pago mínimo intereses', 'bpd CONSOLIDAR - BAJO INTERESS / ABRIR LINEAS BHD / BPD', '1 - AÑO DE TRABAJOS SIN GASTOS', 'AFTER PAY - BSC - LINEA DE CREDITO', 'BHD - PETRONILA - CORREO PRESTAMO → LOAN / LINEA BHD / BPD', 'Waitng for invest ments  - iur - airtm - tarjeta de vimenca o santa cruz / QIK ADQUIRE MONEY FROM OTHER CREDIT CARD', 'DESEMBOLSOS DEL BPD GENERAN DINERO'] },
    { id: 'nuevas-formas', title: 'NUEVAS FORMAS', tasks: ['I - CRIPTO METODO', 'WMAN', 'lm trainer', 'crowtado 1 hour a day', 'AIRTM - JOB', 'MERCOR INTERVIEW', 'OPENTRAIN SING UP', 'SHAIP SING UP', 'ALIGNER SIGUP'] },
    { id: 'realizadas', title: 'TAREAS REALIZADAS', tasks: ['WOMAN → DEE - talk about she don’t have capital', 'QIK AGREGAR DINERO → SOLO DEBITOS VISA POR AHORA', 'BANCO SATNA CRUZ DICE TARJETA NO PERMITIDA', 'QIK DICE TARJETA NO PERMITIDA', 'VIMENCA DICE TARJETA NO PERMITIDA', 'VIMENCA CREDIT CAR - SANTA JAVIER - 138.000'], completedByDefault: true }
  ];

  const panels = seedPanels.map(panel => ({
    id: panel.id,
    title: panel.title,
    tasks: panel.tasks.map((text, index) => ({ id: `${panel.id}-${index + 1}`, text, completed: Boolean(panel.completedByDefault) }))
  }));

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (Array.isArray(saved) && saved.length === seedPanels.length && saved.every(panel => panel && typeof panel.id === 'string' && Array.isArray(panel.tasks))) {
      panels.splice(0, panels.length, ...saved);
    }
  } catch {
    // Mantiene las tareas iniciales si el almacenamiento todavía no está disponible.
  }

  const grid = document.getElementById('panelGrid');
  const dialog = document.getElementById('taskDialog');
  const form = document.getElementById('taskForm');
  let activePanelId = null;
  let editingTaskId = null;

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(panels));
      return true;
    } catch {
      alert('No se pudieron guardar los cambios en este navegador.');
      return false;
    }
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
    const pieces = text.split(/(https?:\/\/[^\s]+)/g);
    pieces.forEach(piece => {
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

    const checkbox = document.createElement('input');
    checkbox.className = 'task-check';
    checkbox.type = 'checkbox';
    checkbox.checked = Boolean(task.completed);
    checkbox.setAttribute('aria-label', `${task.completed ? 'Marcar como pendiente' : 'Marcar como realizada'}: ${task.text}`);
    checkbox.addEventListener('change', () => {
      task.completed = checkbox.checked;
      save();
      render();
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

  function renderPanel(panel) {
    const card = document.createElement('article');
    card.className = 'task-panel';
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
    progressLabel.innerHTML = `<span>Avance</span><strong>${percent}%</strong>`;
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
    card.append(progressLabel, track);

    const pendingSection = makeTaskSection('Pendientes', pending, panel);
    const completedSection = makeTaskSection('Realizadas', completed, panel);
    card.append(pendingSection, completedSection);
    return card;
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

  function render() {
    grid.replaceChildren(...panels.map(renderPanel));
    const allTasks = panels.flatMap(panel => panel.tasks);
    document.getElementById('pendingTotal').textContent = String(allTasks.filter(task => !task.completed).length);
    document.getElementById('completedTotal').textContent = String(allTasks.filter(task => task.completed).length);
  }

  function openDialog(panelId, taskId = null) {
    activePanelId = panelId;
    editingTaskId = taskId;
    const panel = panels.find(item => item.id === panelId);
    const task = taskId ? panel?.tasks.find(item => item.id === taskId) : null;
    document.getElementById('dialogTitle').textContent = task ? 'Editar tarea' : 'Agregar tarea';
    document.getElementById('taskText').value = task?.text || '';
    dialog.showModal();
    document.getElementById('taskText').focus();
  }

  function removeTask(panel, task) {
    if (!confirm(`¿Eliminar esta tarea de ${panel.title}?`)) return;
    panel.tasks = panel.tasks.filter(item => item.id !== task.id);
    save();
    render();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const panel = panels.find(item => item.id === activePanelId);
    const text = document.getElementById('taskText').value.trim();
    if (!panel || !text) return;
    if (editingTaskId) {
      const task = panel.tasks.find(item => item.id === editingTaskId);
      if (task) task.text = text;
    } else {
      panel.tasks.push({ id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, text, completed: panel.id === 'realizadas' });
    }
    save();
    dialog.close();
    render();
  });

  function closeDialog() { dialog.close(); }
  document.getElementById('closeDialog').addEventListener('click', closeDialog);
  document.getElementById('cancelDialog').addEventListener('click', closeDialog);
  dialog.addEventListener('close', () => { form.reset(); editingTaskId = null; });
  render();
})();
