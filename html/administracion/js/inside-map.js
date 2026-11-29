(() => {
  const API='../../api/inside-principios.php';
  const nodes=[
    {key:'inside-concentration',name:'CONCENTRATION',tasks:['INSIDE','START ON YOUR MIND','3 - ONE THINK AT A TIME','MIND STATE','WAIT FOR A THINKING','START INSIDE THE MIND','START AT BREATHING']},
    {key:'inside-calm',name:'CALM',tasks:['WAY TO STAR HAVING CALM','WALKING','MOVE THE MOUSE','STROKE THE KEY BOARD','MOVE THE PENSIL']},
    {key:'inside-quietness',name:'QUITENESS',tasks:['WITH CALM EVERYTHING GET DONE PROPERLY','DEMINISH THE SPOSE TO STRESS PEOPLE THAT GENERATE DESTURB / PUNISHMENT','FIND A WAY TO BE WAY FROM PEOPLE THAT CAUSES ISSUE']},
    {key:'inside-rush',name:'RUSH',tasks:['GENERATION','WHY RUSH - TIME BOUND','MANY TASKS','MANY PROJECT','RESULTS','RUSHING DEPRESS THE IS','PROJECTS ABANDONE']},
    {key:'inside-actions',name:'ACTIONS',tasks:['ONE PROJECT AT A TIME','ELIMINATE THE TIME BOUND','ONE SMALL THING AT A TIME','ONE THING AT A TIME','MAKE YOU DO THINGS WELL DONE']},
    {key:'inside-unquietness',name:'UNQUITENESS',tasks:['MATTERS','ECONOMICAL MATTERS','CHILDREN','FAMILY','CARS - FIXING','MANY TASKS GENERATE UNQUITENESS','OTHER SPECTATION','NOT FUFILL SPECTATIVE','DONT HAVE SPECTATIVE']},
    {key:'inside-peace',name:'PEACE',tasks:['BE IN THE PRESENT','BEING IN THE PRESENT MEANS THAT YOU DON’T NEED NOTHING FROM THE FUTURE']},
    {key:'inside-what-gives-quietness',name:'WHAT GIVE US QUITENESS',tasks:['MIND STATE','Arasing the past thinking every time they pop up','THANKFULL','INCOMMING','INDEPENDECY','NO DESIRE','NO PARTNER','MAID','LONELINESS']},
    {key:'inside-happiness',name:'HAPPYNESS',tasks:['HAPPYNESS DOESN’T DEPEND ON A CAUSE','HAPPYNESS ISN’T LOGICAL']},
    {key:'inside-loving-state',name:'LOVING STATE',tasks:['QUITENESS - THAN LOVE']},
    {key:'inside-body-awareness',name:'1 - BODY CONCIENCE - AWARENESS',tasks:['PHISIOLOGIC','BELTS','LACE','PRESSURE / CUSHION','NECK - BENDING']},
    {key:'inside-discipline-spontaneity',name:'ALL THINKING TO HAPPYNESS',tasks:['DISCIPLINE -SPONTANEITY','SPONTANEITY GET YOU CLOSER TO THE HAPPINESS','Arasing the past thinking every time they pop up','Pensamientos = sirvientes','arasing the past thinking every time they pop up']}
  ];
  const map=document.getElementById('insideMap'),container=document.getElementById('insideNodes'),status=document.getElementById('insideStatus');
  const dialog=document.getElementById('insideTaskDialog'),form=document.getElementById('insideTaskForm');let tasks=[],dragged=null;
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  function request(action,data={}){return fetch(API,{method:action?'POST':'GET',headers:action?{'Content-Type':'application/json'}:{},body:action?JSON.stringify({action,...data}):undefined,cache:'no-store'}).then(async response=>{let result;try{result=await response.json();}catch{throw new Error('El servidor no devolvió una respuesta válida.');}if(!response.ok)throw new Error(result.error||'No se pudo guardar.');return result;});}
  function say(text,error=false){status.textContent=text;status.classList.toggle('error',error);}
  function actionButton(action,label,id){const button=el('button','inside-icon-button');button.type='button';button.setAttribute(`data-${action}`,id);button.dataset.iconAction=action==='edit'?'edit':action==='delete'?'trash':'plus';button.title=label;button.setAttribute('aria-label',label);window.AdminActionIcons?.apply(button,button.dataset.iconAction,label);return button;}
  function render(){
    container.replaceChildren();let complete=0,total=0;
    nodes.forEach((node,index)=>{
      const card=el('article',`inside-node inside-node-${index}`);card.dataset.panel=node.key;
      const heading=el('header','inside-node-head');heading.append(el('h2','inside-node-title',node.name));const add=actionButton('add',`Agregar concepto a ${node.name}`,node.key);heading.append(add);
      const list=el('div','inside-node-list');list.dataset.list=node.key;
      const items=tasks.filter(task=>task.panel===node.key).sort((a,b)=>a.sort_order-b.sort_order||a.id-b.id);total+=items.length;complete+=items.filter(item=>item.done).length;
      if(!items.length)list.append(el('p','inside-empty','Agrega un concepto con +'));
      items.forEach(task=>{const row=el('div',`inside-task${task.done?' done':''}`);row.dataset.id=task.id;row.draggable=true;row.title='Arrastra para cambiar el orden en este círculo';const check=document.createElement('input');check.type='checkbox';check.checked=task.done;check.dataset.toggle=task.id;check.setAttribute('aria-label',task.done?'Marcar como pendiente':'Marcar como completado');const text=el('span','inside-task-text',task.text);if(['GENERATION','RESULTS'].includes(task.text))text.classList.add('subheading');const actions=el('span','inside-task-actions');actions.append(actionButton('edit-task','Editar concepto',task.id),actionButton('delete-task','Eliminar concepto',task.id));row.append(check,text,actions);list.append(row);});
      card.append(heading,list);container.append(card);
    });
    document.getElementById('insideProgressText').textContent=`${complete} de ${total} conceptos completados`;
    document.getElementById('insideProgressPercent').textContent=`${total?Math.round(complete/total*100):0}%`;
  }
  async function load(){try{let data=await request();if(!data.tasks.length)data=await request('seed',{nodes});tasks=data.tasks;render();say('INSIDE se guarda en la misma base de datos de Principios.');}catch(error){say(`No se pudo cargar INSIDE: ${error.message}`,true);}}
  function openForm(task=null,panel='inside-concentration'){form.reset();const panelKey=task?.panel||panel;document.getElementById('insideTaskId').value=task?.id||'';document.getElementById('insideTaskPanel').value=panelKey;document.getElementById('insideTaskText').value=task?.text||'';document.getElementById('insideDialogTitle').textContent=task?'Editar concepto':'Nuevo concepto';document.getElementById('insidePanelLabel').textContent=nodes.find(node=>node.key===panelKey)?.name||'INSIDE';dialog.showModal();document.getElementById('insideTaskText').focus();}
  container.addEventListener('click',async event=>{const add=event.target.closest('[data-add]');if(add){openForm(null,add.dataset.add);return;}const edit=event.target.closest('[data-edit-task]');if(edit){openForm(tasks.find(task=>task.id===Number(edit.dataset.editTask)));return;}const del=event.target.closest('[data-delete-task]');if(del){if(!confirm('¿Eliminar este concepto?'))return;try{const data=await request('delete',{id:Number(del.dataset.deleteTask)});tasks=data.tasks;render();say('Concepto eliminado.');}catch(error){say(error.message,true);}}});
  form.addEventListener('submit',async event=>{event.preventDefault();const id=Number(document.getElementById('insideTaskId').value)||null;try{const data=await request(id?'update':'create',{id,panel:document.getElementById('insideTaskPanel').value,text:document.getElementById('insideTaskText').value.trim()});tasks=data.tasks;dialog.close();render();say('Concepto guardado en la base de datos.');}catch(error){say(error.message,true);}});
  dialog.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>dialog.close()));
  container.addEventListener('change',async event=>{if(!event.target.matches('.inside-task input[type=checkbox]'))return;try{const data=await request('toggle',{id:Number(event.target.dataset.toggle),done:event.target.checked});tasks=data.tasks;render();say('Estado guardado.');}catch(error){say(error.message,true);}});
  container.addEventListener('dragstart',event=>{const row=event.target.closest('.inside-task');if(!row)return;dragged=row;row.classList.add('dragging');event.dataTransfer.effectAllowed='move';});
  container.addEventListener('dragend',event=>{event.target.closest('.inside-task')?.classList.remove('dragging');dragged=null;});
  container.addEventListener('dragover',event=>{if(!dragged)return;const list=event.target.closest('.inside-node-list');if(!list||list.dataset.list!==dragged.closest('.inside-node-list').dataset.list)return;event.preventDefault();const target=event.target.closest('.inside-task');if(target&&target!==dragged){const rect=target.getBoundingClientRect();list.insertBefore(dragged,event.clientY<rect.top+rect.height/2?target:target.nextSibling);}});
  container.addEventListener('drop',async event=>{if(!dragged)return;const list=event.target.closest('.inside-node-list');if(!list||list.dataset.list!==dragged.closest('.inside-node-list').dataset.list)return;event.preventDefault();const panel=list.dataset.list,ids=[...list.querySelectorAll('.inside-task')].map(row=>Number(row.dataset.id));try{const data=await request('reorder',{panel,ids});tasks=data.tasks;render();say('Orden actualizado en MySQL.');}catch(error){say(error.message,true);render();}});
  load();
})();
