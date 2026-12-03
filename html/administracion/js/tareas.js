(() => {
  const institution=(document.body.dataset.institution||'UASD').toUpperCase();
  const projectMode=institution==='ADMINISTRACION';
  const API=institution==='UASD'?'../../../api/tareas-academicas.php':'../../api/tareas-academicas.php';
  const STORAGE_KEY='administrador.tareas.ganadoras.v1';
  const aula='https://aulavirtual.uasd.edu.do/course/view.php?id=798&section=-1';
  const legacy=[
    'SOFTWARE ADMINISTRADOR → C:\\Users\\rcur\\ADMINISTRADOR / CRISTAL BACK GROUND / LISTA Y LUEGO CIRCULOS DE TAREAS',
    'SET UP OUT LET','COMPUTER MONITOR FOR AIRTM/WHAT APPA','CAMA','LAVADORA','ELECTRO HOGAR A/A 11,000 SANSUNG','ROUTER BARERY ALL DAY',
    'SET UP → SET UP / MONITOR / contacto sync con iphone / chrome://flags / traductor chrome','SET UP / GO PRO 9 BLACK','QIK / BLUE POINT / SPECIAL NET',
    'ASOCIACION CIBAO PAGO EXPRESS','STUDY PAGE','CONTROL LIST OF TASKS'
  ];
  const starters=[
    {key:'ganadoras',nombre:'Tareas ganadoras de tiempo',profesor:'',codigo:'',clase:'',aula_url:'',orden:0},
    {key:'inf5160',nombre:'Lenguaje de Programación III',profesor:'Jhairo Núñez García',codigo:'INF5160-2',clase:'INF 5170-10 / 35467 Class / 2:00 PM–3:50 PM / CI 302',aula_url:aula,orden:1}
  ];
  const courseTasks=['Actividad 7.1: Mapa Conceptual','Actividad 7.2: Ensayo','Examen Final'];
  const grid=document.getElementById('subjectGrid'), status=document.getElementById('saveStatus');
  const subjectDialog=document.getElementById('subjectDialog'), subjectForm=document.getElementById('subjectForm');
  const taskDialog=document.getElementById('taskDialog'), taskForm=document.getElementById('taskForm');
  let subjects=[],tasks=[],dragged=null;
  const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
  function api(action,data={}){return fetch(API,{method:action?'POST':'GET',headers:action?{'Content-Type':'application/json'}:{},body:action?JSON.stringify({action,...data}):undefined,cache:'no-store'}).then(async response=>{let result;try{result=await response.json();}catch{throw new Error('El servidor no devolvió una respuesta válida.');}if(!response.ok)throw new Error(result.error||'No se pudieron guardar los cambios.');return result;});}
  function getLegacyDone(){try{const stored=JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]');return new Set(Array.isArray(stored)?stored:[]);}catch{return new Set();}}
  function initialData(){const done=getLegacyDone();const occurrences=new Map();const oldTasks=legacy.map((descripcion,index)=>{const text=descripcion.replace(/\s+/g,' ').trim();const occurrence=(occurrences.get(text)||0)+1;occurrences.set(text,occurrence);return{materia_key:'ganadoras',descripcion,completada:done.has(`${text}::${occurrence}`),orden:index};});return{materias:starters.map((subject)=>({...subject,institucion:subject.key==='ganadoras'?'ADMINISTRACION':'UASD'})),tareas:[...oldTasks,...courseTasks.map((descripcion,orden)=>({materia_key:'inf5160',descripcion,completada:false,orden}))]};}
  function setData(data){subjects=(data.materias||[]).filter(subject=>(subject.institucion||'UASD').toUpperCase()===institution);const allowed=new Set(subjects.map(subject=>subject.id));tasks=(data.tareas||[]).filter(task=>allowed.has(task.materia_id));render();}
  function announce(message,error=false){status.textContent=message;status.classList.toggle('error',error);}
  async function load(){try{let data=await api();if(!data.materias?.length)data=await api('initialize',initialData());setData(data);announce(projectMode?'Tus proyectos y tareas se guardan en la base de datos MySQL.':'Tus materias y tareas se guardan en la base de datos MySQL.');}catch(error){announce(`No se pudo cargar la base de datos: ${error.message}`,true);}}
  function actionButton(action,label,id){const button=el('button','icon-action');button.type='button';button.setAttribute(`data-${action}`,id);button.dataset.iconAction=action==='add'?'plus':action.startsWith('edit')?'edit':action.startsWith('delete')?'trash':'plus';button.title=label;button.setAttribute('aria-label',label);window.AdminActionIcons?.apply(button,button.dataset.iconAction,label);return button;}
  function render(){
    grid.replaceChildren();
    const subjectSelect=document.getElementById('taskSubject');subjectSelect.replaceChildren(...subjects.map(subject=>{const option=document.createElement('option');option.value=subject.id;option.textContent=subject.nombre;return option;}));
    const done=tasks.filter(task=>task.completada).length,total=tasks.length,pct=total?Math.round(done/total*100):0;
    document.getElementById('progressText').textContent=`${done} de ${total} tareas completadas`;
    document.getElementById('progressPercent').textContent=`${pct}%`;
    document.getElementById('progressBar').style.width=`${pct}%`;
    document.getElementById('progressTrack').setAttribute('aria-valuemax',total||1);
    document.getElementById('progressTrack').setAttribute('aria-valuenow',done);
    document.getElementById('subjectCount').textContent=subjects.length;
    document.getElementById('taskCount').textContent=total;
    document.getElementById('emptyState').hidden=subjects.length>0;
    for(const subject of subjects){
      const items=tasks.filter(task=>task.materia_id===subject.id);
      const card=el('article','subject-card');card.dataset.subject=subject.id;
      const head=el('header','subject-head'),topline=el('div','subject-topline'),titleWrap=el('div','subject-title-wrap');
      titleWrap.append(el('h2','subject-title',subject.nombre));
      if(subject.profesor)titleWrap.append(el('p','subject-professor',projectMode?`Responsable: ${subject.profesor}`:subject.profesor));
      topline.append(titleWrap,el('span','subject-badge',`${items.length} ${items.length===1?'tarea':'tareas'}`));head.append(topline);
      const details=el('div','subject-details');
      if(subject.codigo)addDetail(details,'▤',`${projectMode?'Referencia':'Código'}: ${subject.codigo}`);
      if(subject.clase)addDetail(details,'◷',subject.clase);
      if(subject.aula_url){const line=el('div','subject-detail');line.append(el('span','detail-icon','↗'));const link=el('a','',projectMode?'Abrir proyecto':'Abrir aula virtual');link.href=subject.aula_url;link.target='_blank';link.rel='noopener noreferrer';line.append(link);details.append(line);}
      if(details.childElementCount)head.append(details);
      const toolbar=el('div','subject-toolbar');toolbar.append(el('span','subject-toolbar-label',projectMode?'Tareas del proyecto':'Tareas de la materia'));
      const tools=el('div','toolbar-actions');const add=actionButton('add','Agregar tarea',subject.id);const edit=actionButton('edit',projectMode?'Editar proyecto':'Editar materia',subject.id);const del=actionButton('delete',projectMode?'Eliminar proyecto y sus tareas':'Eliminar materia y sus tareas',subject.id);tools.append(add,edit,del);toolbar.append(tools);head.append(toolbar);card.append(head);
      const list=el('div','task-list');list.dataset.list=subject.id;
      if(!items.length)list.append(el('p','empty-panel','Todavía no hay tareas. Usa + para agregar una.'));
      for(const task of items){
        const row=el('div',`task-row${task.completada?' done':''}`);row.dataset.id=task.id;row.draggable=true;row.title=projectMode?'Arrastra para cambiar la posición dentro de este proyecto':'Arrastra para cambiar de posición dentro de esta materia';
        const check=document.createElement('input');check.type='checkbox';check.checked=task.completada;check.dataset.toggle=task.id;check.setAttribute('aria-label',task.completada?'Marcar como pendiente':'Marcar como completada');
        const text=el('span','task-text',task.descripcion);const actions=el('span','task-actions');actions.append(actionButton('edit-task','Editar tarea',task.id),actionButton('delete-task','Eliminar tarea',task.id));row.append(check,text,actions);list.append(row);
      }
      card.append(list);grid.append(card);
    }
  }
  function addDetail(parent,icon,text){const line=el('div','subject-detail');line.append(el('span','detail-icon',icon),el('span','',text));parent.append(line);}
  async function updateFrom(action,data,message){try{const result=await api(action,data);setData(result);announce(message);}catch(error){announce(error.message,true);}}
  function openSubject(subject=null){subjectForm.reset();document.getElementById('subjectId').value=subject?.id||'';document.getElementById('subjectName').value=subject?.nombre||'';document.getElementById('subjectProfessor').value=subject?.profesor||'';document.getElementById('subjectCode').value=subject?.codigo||'';document.getElementById('subjectClass').value=subject?.clase||'';document.getElementById('subjectUrl').value=subject?.aula_url||'';document.getElementById('subjectDialogTitle').textContent=subject?(projectMode?'Editar proyecto':'Editar materia'):(projectMode?'Nuevo proyecto':'Nueva materia');subjectDialog.showModal();document.getElementById('subjectName').focus();}
  function openTask(task=null,subjectId=null){if(!subjects.length)return;taskForm.reset();document.getElementById('taskId').value=task?.id||'';document.getElementById('taskSubject').value=task?.materia_id||subjectId||subjects[0].id;document.getElementById('taskDescription').value=task?.descripcion||'';document.getElementById('taskDialogTitle').textContent=task?'Editar tarea':'Nueva tarea';taskDialog.showModal();document.getElementById('taskDescription').focus();}
  document.getElementById('addSubject').addEventListener('click',()=>openSubject());document.querySelector('[data-empty-add]').addEventListener('click',()=>openSubject());
  subjectForm.addEventListener('submit',async event=>{event.preventDefault();const id=Number(document.getElementById('subjectId').value)||null;const data={id,institucion:institution,nombre:document.getElementById('subjectName').value.trim(),profesor:document.getElementById('subjectProfessor').value.trim(),codigo:document.getElementById('subjectCode').value.trim(),clase:document.getElementById('subjectClass').value.trim(),aula_url:document.getElementById('subjectUrl').value.trim()};try{const result=await api(id?'update_subject':'create_subject',data);setData(result);subjectDialog.close();announce(projectMode?'Proyecto guardado en la base de datos.':'Materia guardada en la base de datos.');}catch(error){announce(error.message,true);}});
  taskForm.addEventListener('submit',async event=>{event.preventDefault();const id=Number(document.getElementById('taskId').value)||null;const data={id,materia_id:Number(document.getElementById('taskSubject').value),descripcion:document.getElementById('taskDescription').value.trim()};try{const result=await api(id?'update_task':'create_task',data);setData(result);taskDialog.close();announce('Tarea guardada en la base de datos.');}catch(error){announce(error.message,true);}});
  document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>button.closest('dialog').close()));
  grid.addEventListener('click',async event=>{
    const add=event.target.closest('[data-add]');if(add){openTask(null,Number(add.dataset.add));return;}
    const editSubject=event.target.closest('[data-edit]');if(editSubject){openSubject(subjects.find(item=>item.id===Number(editSubject.dataset.edit)));return;}
    const deleteSubject=event.target.closest('[data-delete]');if(deleteSubject){const subject=subjects.find(item=>item.id===Number(deleteSubject.dataset.delete));if(!subject)return;if(!confirm(projectMode?`¿Eliminar el proyecto “${subject.nombre}” y todas sus tareas? Esta acción no se puede deshacer.`:`¿Eliminar “${subject.nombre}” y todas las tareas que contiene? Esta acción no se puede deshacer.`))return;await updateFrom('delete_subject',{id:subject.id},projectMode?'Proyecto y tareas eliminados.':'Materia y tareas eliminadas.');return;}
    const editTask=event.target.closest('[data-edit-task]');if(editTask){openTask(tasks.find(item=>item.id===Number(editTask.dataset.editTask)));return;}
    const deleteTask=event.target.closest('[data-delete-task]');if(deleteTask){const task=tasks.find(item=>item.id===Number(deleteTask.dataset.deleteTask));if(!task||!confirm('¿Eliminar esta tarea?'))return;await updateFrom('delete_task',{id:task.id},'Tarea eliminada de la base de datos.');}
  });
  grid.addEventListener('change',async event=>{if(!event.target.matches('[data-toggle]'))return;const checkbox=event.target;const taskId=Number(checkbox.dataset.toggle);try{const data=await api('toggle_task',{id:taskId,completada:checkbox.checked});setData(data);announce('Estado de la tarea guardado en la base de datos.');}catch(error){announce(error.message,true);load();}});
  grid.addEventListener('dragstart',event=>{const row=event.target.closest('.task-row');if(!row)return;dragged=row;row.classList.add('dragging');event.dataTransfer.effectAllowed='move';});
  grid.addEventListener('dragend',event=>{event.target.closest('.task-row')?.classList.remove('dragging');dragged=null;});
  grid.addEventListener('dragover',event=>{if(!dragged)return;const list=event.target.closest('.task-list');if(!list||list.dataset.list!==dragged.closest('.task-list').dataset.list)return;event.preventDefault();const target=event.target.closest('.task-row');if(target&&target!==dragged){const rect=target.getBoundingClientRect();list.insertBefore(dragged,event.clientY<rect.top+rect.height/2?target:target.nextSibling);}});
  grid.addEventListener('drop',async event=>{if(!dragged)return;const list=event.target.closest('.task-list');if(!list||list.dataset.list!==dragged.closest('.task-list').dataset.list)return;event.preventDefault();const subject=Number(list.dataset.list),ids=[...list.querySelectorAll('.task-row')].map(row=>Number(row.dataset.id));try{const data=await api('reorder_tasks',{materia_id:subject,ids});setData(data);announce('Orden de tareas guardado en la base de datos.');}catch(error){announce(error.message,true);load();}});
  document.getElementById('themeToggle').addEventListener('click',()=>{const dark=document.documentElement.dataset.theme!=='dark';document.documentElement.dataset.theme=dark?'dark':'light';try{localStorage.setItem('administrador.proyectos.theme',dark?'dark':'light');}catch{}});
  load();
})();


