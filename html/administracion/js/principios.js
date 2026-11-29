(() => {
  const API='../../api/principios.php';
  const stages=[
    {key:'death',name:'DEATH',tasks:['METHOD','GN','WATER','EFC','30 A','120V','WET SKINDY','PILL','INTN','PIC','MRITC - INCAN','MAN WITH WEIGHT','DAN with weight','UNDER-GROUND','BODY CONCIENCE','AFTER DTH','INSURANCE - CHILDN']},
    {key:'feel-death',name:'FEEL THE DEATH',tasks:['CHANGE','APPLY THE DEATH TO EVERY PROFESSIONAL','DITH THINKING AS A PILL TO DEBTS','1,500,000.00','SHIP QUE AND E','DEATH TO THE NEW BUSINESS','DEATH TO WOMAN LOST','TO THE DENIED ACCESS','TO PROJECT FAIL','DEATH TO THE ILLNESS','Death method to jeep motor']},
    {key:'joy',name:'JOY',tasks:['PAYMENTS','THERE IS BUT HAVE AN INDEPENDENT CHURCH - MAKE YOU FEEL ALIVE OR WORK FOR SOMETHING','SETJOY - OUTSIDE']},
    {key:'calm',name:'CALM',tasks:['24 HOURS OF CONCENTRATION','ATTENTION EN PIA','SMALL PEACE OF TIME']},
    {key:'adm',name:'ADM',tasks:['1 YEAR WITHOUT DEATH','NO FEAR TO DEBTS','THANKS! EN LESS FOR HEALTHY']},
    {key:'money-game',name:'MONEY GAME',tasks:['DISTRATI FROM DEATH','what you want to be done (there isn’t time for every thing) prepare to lose the other things']},
    {key:'enjoy',name:'ENJOY SECTION',tasks:['COFFEE MORNING','RESTAURANT ROMANTIC','NIGHT - KAIRO / ENSENADA / MOSQUITO / SQUARE ONE / OCHO / ME GRILLED / FAUSTO / MURANO / PORTEÑA / AMIGOS / NOAH / TG','MONUMENT SECTION','HOUSE SECTION','MIN SUPERIA SECTION - HUNNING SECTION','BEACH','HOUSE ROMANTIC NIGHT','LICOUR STORE - HELGUATUS / CAMPARI / JULIO','SUNDAY KIDS - RESTAURANT','ROOF TOP - SUNDAY','PARK - ROMANTIC AFTERNOON - SUNDAY','CHASE NAKED WOMAN','BUSINESS SECTION ON FRONT OF BPD GURABO BUSINESS SECTION ON AGORA MALL','BUSINESS SECTION ON AGORA MALL FRIENDS - DRINKLIGIA CHOUFFE','BRANDS - DRINKLIGIA CHOUFFE','CHASE WOMAN']},
    {key:'small-project',name:'SMALL PROJECT',tasks:['DEVIL ON THE BUSINESS','SMALL - FABRIC / QUITE PLACE','SMALL BUSINESS WAVE']}
  ];
  const nav=document.getElementById('stageNav'), grid=document.getElementById('stageGrid'), dialog=document.getElementById('taskDialog'), form=document.getElementById('taskForm');
  const taskId=document.getElementById('taskId'), taskPanel=document.getElementById('taskPanel'), taskText=document.getElementById('taskText'), status=document.getElementById('saveStatus');
  let tasks=[], dragged=null;
  function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
  function createLayout(){
    stages.forEach((stage,i)=>{
      const link=el('a','stage-step',stage.name);link.href=`#stage-${stage.key}`;nav.append(link);
      const card=el('article','stage-card');card.id=`stage-${stage.key}`;card.dataset.panel=stage.key;
      const head=el('header','stage-card-head'), titleWrap=el('div','stage-card-title');titleWrap.append(el('small','',`ETAPA ${String(i+1).padStart(2,'0')}`),el('h2','',stage.name));
      const count=el('span','stage-count','0');count.dataset.count=stage.key;count.setAttribute('aria-label','Tareas en esta etapa');
      const add=el('button','stage-add','');add.type='button';add.dataset.add=stage.key;add.dataset.iconAction='plus';add.title=`Agregar tarea a ${stage.name}`;add.setAttribute('aria-label',add.title);window.AdminActionIcons?.apply(add,'plus',add.title);head.append(titleWrap,count,add);
      const list=el('div','stage-task-list');list.dataset.list=stage.key;card.append(head,list);grid.append(card);
    });
    taskPanel.replaceChildren(...stages.map(s=>{const o=document.createElement('option');o.value=s.key;o.textContent=s.name;return o;}));
  }
  function request(action,data={}){return fetch(API,{method:action?'POST':'GET',headers:action?{'Content-Type':'application/json'}:{},body:action?JSON.stringify({action,...data}):undefined,cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'No se pudo guardar.');return d;});}
  function render(){
    for(const stage of stages){const list=grid.querySelector(`[data-list="${stage.key}"]`);list.replaceChildren();const items=tasks.filter(t=>t.panel===stage.key);grid.querySelector(`[data-count="${stage.key}"]`).textContent=items.length;if(!items.length){list.append(el('p','empty-panel','Todavía no hay tareas en esta etapa.'));continue;}
      for(const task of items){const row=el('div',`principle-task${task.done?' done':''}`);row.dataset.id=task.id;row.draggable=true;const check=document.createElement('input');check.type='checkbox';check.checked=task.done;check.setAttribute('aria-label','Marcar tarea como realizada');const text=el('span','principle-task-text',task.text);const actions=el('span','principle-actions');const edit=el('button','icon-action','');edit.type='button';edit.dataset.edit=task.id;edit.dataset.iconAction='edit';edit.title='Editar tarea';edit.setAttribute('aria-label','Editar tarea');const del=el('button','icon-action','');del.type='button';del.dataset.delete=task.id;del.dataset.iconAction='trash';del.title='Eliminar tarea';del.setAttribute('aria-label','Eliminar tarea');actions.append(edit,del);row.append(check,text,actions);window.AdminActionIcons?.apply(edit,'edit','Editar tarea');window.AdminActionIcons?.apply(del,'trash','Eliminar tarea');list.append(row);}
    }
    const complete=tasks.filter(t=>t.done).length,total=tasks.length,pct=total?Math.round(complete/total*100):0;document.getElementById('progressText').textContent=`${complete} de ${total} tareas completadas`;document.getElementById('progressPercent').textContent=`${pct}%`;document.getElementById('progressBar').style.width=`${pct}%`;document.getElementById('progressTrack').setAttribute('aria-valuemax',total||1);document.getElementById('progressTrack').setAttribute('aria-valuenow',complete);
  }
  function say(text,isError=false){status.textContent=text;status.classList.toggle('error',isError);}
  async function load(){try{let d=await request();if(!d.tasks.length){d=await request('initialize',{tasks:stages.flatMap(s=>s.tasks.map((text,order)=>({panel:s.key,text,order})))});}tasks=d.tasks;render();say('Tus tareas se guardan en la base de datos.');}catch(e){say(`No se pudo cargar la base de datos: ${e.message}`,true);}}
  function openForm(task=null,panel='death'){form.reset();taskId.value=task?.id||'';taskPanel.value=task?.panel||panel;taskText.value=task?.text||'';document.getElementById('dialogTitle').textContent=task?'Editar tarea':'Nueva tarea';document.getElementById('saveTask').textContent=task?'Guardar cambios':'Guardar tarea';dialog.showModal();taskText.focus();}
  grid.addEventListener('click',async e=>{const add=e.target.closest('[data-add]');if(add){openForm(null,add.dataset.add);return;}const edit=e.target.closest('[data-edit]');if(edit){openForm(tasks.find(t=>t.id===Number(edit.dataset.edit)));return;}const del=e.target.closest('[data-delete]');if(del){if(!confirm('¿Eliminar esta tarea?'))return;try{const d=await request('delete',{id:Number(del.dataset.delete)});tasks=d.tasks;render();say('Tarea eliminada.');}catch(err){say(err.message,true);}}});
  form.addEventListener('submit',async e=>{e.preventDefault();const id=Number(taskId.value)||null;try{const d=await request(id?'update':'create',{id,panel:taskPanel.value,text:taskText.value.trim()});tasks=d.tasks;dialog.close();render();say('Cambios guardados en la base de datos.');}catch(err){say(err.message,true);}});
  dialog.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>dialog.close()));
  grid.addEventListener('change',async e=>{if(!e.target.matches('.principle-task input[type=checkbox]'))return;const id=Number(e.target.closest('.principle-task').dataset.id);try{const d=await request('toggle',{id,done:e.target.checked});tasks=d.tasks;render();say('Estado guardado en la base de datos.');}catch(err){say(err.message,true);}});
  grid.addEventListener('dragstart',e=>{const row=e.target.closest('.principle-task');if(!row)return;dragged=row;row.classList.add('dragging');e.dataTransfer.effectAllowed='move';});
  grid.addEventListener('dragend',e=>{e.target.closest('.principle-task')?.classList.remove('dragging');dragged=null;});
  grid.addEventListener('dragover',e=>{if(!dragged)return;const list=e.target.closest('.stage-task-list');if(!list||list.dataset.list!==dragged.closest('.stage-task-list').dataset.list)return;e.preventDefault();const target=e.target.closest('.principle-task');if(target&&target!==dragged){const r=target.getBoundingClientRect();list.insertBefore(dragged,e.clientY<r.top+r.height/2?target:target.nextSibling);}});
  grid.addEventListener('drop',async e=>{if(!dragged)return;const list=e.target.closest('.stage-task-list');if(!list||list.dataset.list!==dragged.closest('.stage-task-list').dataset.list)return;e.preventDefault();const panel=list.dataset.list,ids=[...list.querySelectorAll('.principle-task')].map(n=>Number(n.dataset.id));try{const d=await request('reorder',{panel,ids});tasks=d.tasks;render();say('Orden actualizado en la base de datos.');}catch(err){say(err.message,true);render();}});
  document.getElementById('themeToggle').addEventListener('click',()=>{const dark=document.documentElement.dataset.theme!=='dark';document.documentElement.dataset.theme=dark?'dark':'light';try{localStorage.setItem('administrador.proyectos.theme',dark?'dark':'light');}catch{}});
  createLayout();load();
})();

