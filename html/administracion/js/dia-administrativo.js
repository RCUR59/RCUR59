(() => {
  const STORAGE_KEY='administrador.inicio.checks.v1';
  const LOCAL_BASE='http://localhost/ADMINISTRADOR/html/administracion/dia_administrativo.html';
  if(location.protocol==='file:'){
    let checks='[]';try{checks=localStorage.getItem(STORAGE_KEY)||'[]';}catch{}
    location.replace(`${LOCAL_BASE}#migrar=${encodeURIComponent(checks)}`);
    return;
  }
  const API=new URL('../../api/inicio-paneles.php',location.href).href;
  const cardList=[...document.querySelectorAll('article.card')];
  const panelElements=new Map();
  const statusLabel=document.getElementById('savedLabel');
  const dialog=document.getElementById('indexTaskDialog');
  const form=document.getElementById('indexTaskForm');
  const grid=document.querySelector('.routine-grid');
  let panels=[],tasks=[],dragged=null;
  function slug(value){return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g);}
  function safeData(){try{const value=JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]');return Array.isArray(value)?value:[];}catch{return[];}}
  let migrated=[];
  try{const params=new URLSearchParams(location.hash.slice(1));const raw=params.get('migrar');if(raw)migrated=JSON.parse(raw);}catch{}
  if(location.hash.includes('migrar='))history.replaceState(null,'',location.pathname+location.search);
  const priorChecks=new Set([...safeData(),...(Array.isArray(migrated)?migrated:[])]);
  function textOf(row){const link=row.querySelector('a');if(link)return link.textContent.replace(/\s+/g,' ').trim();const clone=row.cloneNode(true);clone.querySelectorAll('input,button').forEach(node=>node.remove());return clone.textContent.replace(/\s+/g,' ').trim();}
  function buildStaticSeed(){
    const seedPanels=[],seedTasks=[];
    cardList.forEach((card,index)=>{
      const heading=card.querySelector('.card-heading h3');if(!heading)return;
      const name=heading.textContent.replace(/\s+/g,' ').trim();const key=slug(name)||`panel-${index+1}`;card.dataset.panelKey=key;
      const sourceRows=[...card.querySelectorAll('.task')];const used=new Map();
      sourceRows.forEach((row,order)=>{const description=textOf(row);if(!description)return;const checkbox=row.querySelector('input[type="checkbox"]');const link=row.querySelector('a');const legacyKey=checkbox?.dataset.task||'';const occurrence=(used.get(legacyKey)||0)+1;used.set(legacyKey,occurrence);seedTasks.push({panel_key:key,descripcion:description,enlace:link?.getAttribute('href')||'',legacy_key:legacyKey,completada:priorChecks.has(legacyKey),orden:order});});
      seedPanels.push({key,name,orden:index});
      const headingRow=card.querySelector('.card-heading');const icon=headingRow.querySelector('.card-icon');const controls=document.createElement('div');controls.className='panel-controls';
      const add=document.createElement('button');add.type='button';add.className='panel-add';add.dataset.addTask=key;add.textContent='＋';add.title=`Agregar tarea a ${name}`;add.setAttribute('aria-label',add.title);controls.append(add);if(icon)controls.append(icon);headingRow.append(controls);
      card.querySelectorAll('.task-list,.focus-grid').forEach(node=>node.remove());
      const list=document.createElement('div');list.className='task-list';list.dataset.taskList=key;card.append(list);panelElements.set(key,{card,list});
    });
    return{panels:seedPanels,tasks:seedTasks};
  }
  const seed=buildStaticSeed();
  function request(action,data={}){return fetch(API,{method:action?'POST':'GET',headers:action?{'Content-Type':'application/json'}:{},body:action?JSON.stringify({action,...data}):undefined,cache:'no-store'}).then(async response=>{let result;try{result=await response.json();}catch{throw new Error('El servidor no devolvió una respuesta válida.');}if(!response.ok)throw new Error(result.error||'No se pudo guardar.');return result;});}
  function setData(data){panels=data.panels||[];tasks=data.tasks||[];render();}
  function announce(message,error=false){statusLabel.textContent=message;statusLabel.classList.toggle('save-error',error);}
  function actionButton(action,label,id){const button=document.createElement('button');button.type='button';button.className='task-admin-btn';button.dataset[action]=id;button.title=label;button.setAttribute('aria-label',label);button.textContent=action==='edit'?'✎':'×';return button;}
  function render(){
    for(const panel of panels){const view=panelElements.get(panel.panel_key);if(!view)continue;const items=tasks.filter(task=>task.panel_key===panel.panel_key).sort((a,b)=>a.orden-b.orden||a.id-b.id);view.list.replaceChildren();
      if(!items.length){const empty=document.createElement('p');empty.className='panel-empty';empty.textContent='Todavía no hay tareas en este panel.';view.list.append(empty);}
      for(const task of items){const row=document.createElement('div');row.className='task';if(task.completada)row.classList.add('is-complete');row.draggable=true;row.dataset.taskId=task.id;row.dataset.panelKey=panel.panel_key;row.title='Arrastra para cambiar de posición dentro de este panel';const check=document.createElement('input');check.type='checkbox';check.checked=task.completada;check.dataset.toggle=task.id;check.setAttribute('aria-label',task.completada?'Marcar como pendiente':'Marcar como completada');const content=task.enlace?document.createElement('a'):document.createElement('span');content.className='task-content';content.textContent=task.descripcion;if(task.enlace){content.href=task.enlace;if(/^https?:\/\//i.test(task.enlace)){content.target='_blank';content.rel='noopener noreferrer';}}const actions=document.createElement('span');actions.className='task-admin-controls';actions.append(actionButton('edit','Editar tarea',task.id),actionButton('delete','Eliminar tarea',task.id));row.append(check,content,actions);view.list.append(row);}
    }
    const boxes=[...document.querySelectorAll('.task-list input[type="checkbox"][data-toggle]')];const done=boxes.filter(box=>box.checked).length;const percent=boxes.length?Math.round(done/boxes.length*100):0;document.getElementById('progressPercent').textContent=`${percent}%`;document.getElementById('progressText').textContent=`${done} de ${boxes.length} tareas completadas`;document.getElementById('pendingCount').textContent=boxes.length-done;document.getElementById('completedCount').textContent=done;document.getElementById('progressRing').style.setProperty('--progress',`${percent*3.6}deg`);
  }
  const miningSeed=[{descripcion:'WHATAPP'},{descripcion:'YOU TUBE - HATCHE LATER'},{descripcion:'iCloud Reminders',enlace:'https://www.icloud.com/reminders/'},{descripcion:'Google Keep',enlace:'https://keep.google.com/u/0/#home'},{descripcion:'TikTok @rcur8',enlace:'https://www.tiktok.com/@rcur8'},{descripcion:'cliunde',enlace:'https://www.youtube.com/shorts/5mGjfun-kQQ'},{descripcion:'LAP TOP → EFECTIVO / DIDI / SOLUSHOP / ANOTHER CITY'},{descripcion:'lap top',enlace:'https://www.youtube.com/shorts/-ZtKN8EuybY'},{descripcion:'juago de habitacion',enlace:'https://www.instagram.com/reels/DWftYkLDrTJ/'},{descripcion:'juego de habitacxion',enlace:'https://www.instagram.com/reels/DWQC6d7DiSj/'},{descripcion:'https://www.youtube.com/shorts/LSPEK3-lMSA',enlace:'https://www.youtube.com/shorts/LSPEK3-lMSA'}];
  async function load(){try{await request('ensure',{key:'mineria-de-ideas',name:'MINERIA - DE IDEAS',tasks:miningSeed});let data=await request();if(!data.panels?.length)data=await request('initialize',seed);setData(data);announce('Cambios guardados en la base de datos MySQL.');}catch(error){announce(`No se pudo conectar a MySQL: ${error.message}`,true);}}
  async function saveAction(action,payload,message){try{const data=await request(action,payload);setData(data);announce(message);}catch(error){announce(error.message,true);}}
  function openForm(task=null,panelKey=''){form.reset();document.getElementById('indexTaskId').value=task?.id||'';document.getElementById('indexTaskPanel').value=task?.panel_key||panelKey;document.getElementById('indexTaskText').value=task?.descripcion||'';document.getElementById('indexTaskUrl').value=task?.enlace||'';document.getElementById('indexTaskDialogTitle').textContent=task?'Editar tarea':'Nueva tarea';dialog.showModal();document.getElementById('indexTaskText').focus();}
  document.addEventListener('click',async event=>{
    const add=event.target.closest('[data-add-task]');if(add){openForm(null,add.dataset.addTask);return;}
    const edit=event.target.closest('[data-edit]');if(edit){openForm(tasks.find(task=>task.id===Number(edit.dataset.edit)));return;}
    const del=event.target.closest('[data-delete]');if(del){const task=tasks.find(item=>item.id===Number(del.dataset.delete));if(!task||!confirm('¿Eliminar esta tarea?'))return;await saveAction('delete',{id:task.id},'Tarea eliminada de la base de datos.');}
  });
  form.addEventListener('submit',async event=>{event.preventDefault();const id=Number(document.getElementById('indexTaskId').value)||null;const payload={id,panel_key:document.getElementById('indexTaskPanel').value,descripcion:document.getElementById('indexTaskText').value.trim(),enlace:document.getElementById('indexTaskUrl').value.trim()};try{const data=await request(id?'update':'create',payload);setData(data);dialog.close();announce('Tarea guardada en la base de datos.');}catch(error){announce(error.message,true);}});
  dialog.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>dialog.close()));
  document.querySelector('.page').addEventListener('change',async event=>{if(!event.target.matches('[data-toggle]'))return;const box=event.target;await saveAction('toggle',{id:Number(box.dataset.toggle),completada:box.checked},'Estado guardado en MySQL.');});
  const page=document.querySelector('.page');
  page.addEventListener('dragstart',event=>{const row=event.target.closest('.task[data-task-id]');if(!row)return;dragged=row;row.classList.add('dragging');event.dataTransfer.effectAllowed='move';});
  page.addEventListener('dragend',event=>{event.target.closest('.task[data-task-id]')?.classList.remove('dragging');dragged=null;});
  page.addEventListener('dragover',event=>{if(!dragged)return;const list=event.target.closest('[data-task-list]');if(!list||list.dataset.taskList!==dragged.dataset.panelKey)return;event.preventDefault();const target=event.target.closest('.task[data-task-id]');if(target&&target!==dragged){const rect=target.getBoundingClientRect();list.insertBefore(dragged,event.clientY<rect.top+rect.height/2?target:target.nextSibling);}});
  page.addEventListener('drop',async event=>{if(!dragged)return;const list=event.target.closest('[data-task-list]');if(!list||list.dataset.taskList!==dragged.dataset.panelKey)return;event.preventDefault();const panelKey=list.dataset.taskList;const ids=[...list.querySelectorAll('.task[data-task-id]')].map(row=>Number(row.dataset.taskId));await saveAction('reorder',{panel_key:panelKey,ids},'Orden guardado en la base de datos.');});
  document.getElementById('resetButton').addEventListener('click',async()=>{if(!tasks.some(task=>task.completada))return;if(!confirm('¿Quieres desmarcar todas las tareas de esta página?'))return;await saveAction('reset',{},'Todas las tareas quedaron pendientes.');});
  const themeToggle=document.getElementById('themeToggle');function applyTheme(theme,save=true){const mode=theme==='dark'?'dark':'light';document.documentElement.dataset.theme=mode;const label=mode==='dark'?'Cambiar a modo claro':'Cambiar a modo oscuro';themeToggle.setAttribute('aria-label',label);themeToggle.title=label;const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=mode==='dark'?'#121722':'#f5f7fb';if(save){try{localStorage.setItem('administrador.proyectos.theme',mode);}catch{}}}applyTheme(document.documentElement.dataset.theme||'light',false);themeToggle.addEventListener('click',()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark'));
  function readLocalData(){const data={};try{for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith('administrador.'))data[key]=localStorage.getItem(key);}}catch{}return data;}
  function downloadBackup(localData,database,label=''){const backup={app:'Administración Personal',formatVersion:2,createdAt:new Date().toISOString(),origin:location.origin,data:localData,database};const url=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=`administracion-${label?`${label}-`:''}respaldo-${new Date().toISOString().slice(0,10)}.json`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  document.getElementById('backupButton').addEventListener('click',async()=>{try{const database=await request();downloadBackup(readLocalData(),{panels:database.panels,tasks:database.tasks});announce('Copia de seguridad descargada.');}catch(error){announce(`No se pudo incluir la base de datos en la copia: ${error.message}`,true);}});
  const fileInput=document.getElementById('backupFileInput');document.getElementById('restoreButton').addEventListener('click',()=>fileInput.click());
  fileInput.addEventListener('change',async()=>{const file=fileInput.files[0];if(!file)return;try{const backup=JSON.parse(await file.text());const valid=backup?.app==='Administración Personal'&&[1,2].includes(backup.formatVersion)&&backup.data&&typeof backup.data==='object'&&!Array.isArray(backup.data);const entries=valid?Object.entries(backup.data).filter(([key,value])=>key.startsWith('administrador.')&&typeof value==='string'):[];const dbData=backup?.database&&Array.isArray(backup.database.panels)&&Array.isArray(backup.database.tasks)?backup.database:null;if(!valid||(!entries.length&&!dbData)){alert('Este archivo no parece ser una copia válida de Administración.');return;}if(!confirm(`Se restaurarán ${entries.length} grupos de datos${dbData?` y ${dbData.tasks.length} tareas del índice`:''}. Antes se descargará una copia actual. ¿Continuar?`))return;const current=readLocalData();let currentDb=null;try{const actual=await request();currentDb={panels:actual.panels,tasks:actual.tasks};}catch{}downloadBackup(current,currentDb,'antes-de-restaurar');for(const key of Object.keys(current))localStorage.removeItem(key);entries.forEach(([key,value])=>localStorage.setItem(key,value));if(dbData)await request('restore',dbData);alert('La copia se restauró. La página se actualizará.');location.reload();}catch(error){alert(`No se pudo restaurar la copia: ${error.message}`);console.error(error);}finally{fileInput.value='';}});
  document.getElementById('todayLabel').textContent=new Intl.DateTimeFormat('es',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date());
  load();
})();
