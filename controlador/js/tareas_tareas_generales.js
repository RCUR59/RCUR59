(() => {
  const api = '../../../../api/utest-general-tasks.php';
  const pending = document.getElementById('pendingTasks'), completed = document.getElementById('completedTasks');
  const empty = document.getElementById('emptyMessage'), status = document.getElementById('utestSaveStatus');
  const dialog = document.getElementById('utgDialog'), form = document.getElementById('utgForm');
  const textInput = document.getElementById('utgText'), urlInput = document.getElementById('utgUrl');
  const idInput = document.getElementById('utgId');
  const legacyKey = 'administrador.utest.legacyChecks.v1';
  let tasks = [];
  const original = [...pending.querySelectorAll('.task')].map(row => ({
    text: row.querySelector('span')?.textContent.trim() || row.textContent.trim(),
    url: row.querySelector('a')?.getAttribute('href') || '', done: false
  }));
  try {
    const keys = JSON.parse(localStorage.getItem(legacyKey) || '[]');
    const counts = new Map();
    original.forEach((t, i) => { const base = `Tareas generales 9::${t.text}`; const n=(counts.get(base)||0)+1; counts.set(base,n); t.done=Array.isArray(keys)&&keys.includes(`${base}::${n}`); });
  } catch (_) {}
  const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function request(action, data={}) {
    const response = await fetch(api, {method: action ? 'POST' : 'GET', headers: action ? {'Content-Type':'application/json'} : {}, body: action ? JSON.stringify({action,...data}) : undefined, cache:'no-store'});
    const result = await response.json(); if(!response.ok) throw new Error(result.error || 'No se pudo guardar.'); return result;
  }
  function makeRow(task) {
    const row=document.createElement('div'); row.className='task'; row.dataset.id=task.id; row.draggable=true;
    const url=task.url ? `<a href="${escapeHtml(task.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(task.text)}</a>` : escapeHtml(task.text);
    row.innerHTML=`<input type="checkbox" aria-label="Marcar tarea como completada" ${task.done?'checked':''}><span class="utg-task-label">${url}</span><span class="utg-actions"><button type="button" class="icon-action" data-icon-action="edit" data-utg-edit aria-label="Editar tarea" title="Editar"></button><button type="button" class="icon-action" data-icon-action="trash" data-utg-delete aria-label="Eliminar tarea" title="Eliminar"></button></span>`;
    window.AdminActionIcons?.apply(row.querySelector('[data-utg-edit]'),'edit','Editar tarea');
    window.AdminActionIcons?.apply(row.querySelector('[data-utg-delete]'),'trash','Eliminar tarea');
    return row;
  }
  function render() {
    pending.replaceChildren(); completed.replaceChildren();
    tasks.forEach(t => (t.done?completed:pending).appendChild(makeRow(t)));
    const done=tasks.filter(t=>t.done).length, total=tasks.length, pct=total?Math.round(done/total*100):0;
    document.getElementById('pendingCount').textContent=total-done; document.getElementById('completedCount').textContent=done;
    document.getElementById('progressText').textContent=`${done} de ${total} tareas completadas`; document.getElementById('progressPercent').textContent=`${pct}%`;
    document.getElementById('progressBar').style.width=`${pct}%`; document.getElementById('progressTrack').setAttribute('aria-valuenow',done); document.getElementById('progressTrack').setAttribute('aria-valuemax',total); empty.hidden=done>0;
  }
  function message(text, error=false){ status.textContent=text; status.classList.toggle('save-error',error); }
  async function load(){
    try { const response=await request(); if(response.tasks.length){tasks=response.tasks;} else {const initialized=await request('initialize',{tasks:original}); tasks=initialized.tasks;} render(); message('Tareas generales guardadas en la base de datos.'); }
    catch(err){ message(`No se pudo cargar la base de datos: ${err.message}`,true); }
  }
  function openForm(task=null){ form.reset(); idInput.value=task?.id||''; textInput.value=task?.text||''; urlInput.value=task?.url||''; document.getElementById('utgDialogTitle').textContent=task?'Editar tarea general':'Nueva tarea general'; document.getElementById('utgSubmit').textContent=task?'Guardar cambios':'Agregar tarea'; dialog.showModal(); textInput.focus(); }
  document.getElementById('utgAdd').addEventListener('click',()=>openForm());
  form.addEventListener('submit',async e=>{e.preventDefault(); try{const data={text:textInput.value.trim(),url:urlInput.value.trim()}; const result=await request(idInput.value?'update':'create',idInput.value?{id:Number(idInput.value),...data,done:tasks.find(t=>t.id===Number(idInput.value))?.done}:{...data}); tasks=result.tasks; dialog.close();render();message('Cambios guardados en la base de datos.');}catch(err){message(err.message,true);}});
  dialog.querySelectorAll('[data-utg-close]').forEach(b=>b.addEventListener('click',()=>dialog.close()));
  document.addEventListener('click',async e=>{
    const row=e.target.closest('.task'); if(!row)return; const id=Number(row.dataset.id); const button=e.target.closest('[data-utg-edit], [data-utg-delete]'); if(!button)return;
    try{
      if(button.matches('[data-utg-edit]')) openForm(tasks.find(t=>t.id===id));
      else if(button.matches('[data-utg-delete]')) {if(!confirm('¿Eliminar esta tarea general?'))return; const r=await request('delete',{id});tasks=r.tasks;render();message('Tarea eliminada.');}
    }catch(err){message(err.message,true);}
  });
  document.addEventListener('change',async e=>{if(!e.target.matches('.task input[type=checkbox]'))return;const row=e.target.closest('.task'),id=Number(row.dataset.id),t=tasks.find(x=>x.id===id);try{const r=await request('update',{id,text:t.text,url:t.url||'',done:e.target.checked});tasks=r.tasks;render();message('Estado guardado en la base de datos.');}catch(err){e.target.checked=!e.target.checked;message(err.message,true);}});
  let dragged=null;
  document.addEventListener('dragstart',e=>{const row=e.target.closest('.task');if(!row)return;dragged=row;row.classList.add('utg-dragging');e.dataTransfer.effectAllowed='move';});
  document.addEventListener('dragend',e=>{const row=e.target.closest('.task');row?.classList.remove('utg-dragging');dragged=null;});
  document.querySelectorAll('.task-list').forEach(list=>list.addEventListener('dragover',e=>{if(!dragged||dragged.parentElement!==list)return;e.preventDefault();const target=e.target.closest('.task');if(target&&target!==dragged){const r=target.getBoundingClientRect();list.insertBefore(dragged,e.clientY<r.top+r.height/2?target:target.nextSibling);}}));
  document.querySelectorAll('.task-list').forEach(list=>list.addEventListener('drop',async e=>{if(!dragged||dragged.parentElement!==list)return;e.preventDefault();try{await persistOrder(list);message('Orden actualizado en la base de datos.');}catch(err){message(err.message,true);load();}}));
  async function persistOrder(list){const groupRows=[...list.querySelectorAll('.task')].map(r=>Number(r.dataset.id));const groupSet=new Set(groupRows);let cursor=0;const ids=tasks.map(t=>t.id).map(id=>groupSet.has(id)?groupRows[cursor++]:id);const result=await request('reorder',{ids});tasks=result.tasks;render();}
  document.getElementById('resetButton').addEventListener('click',async()=>{if(!confirm('¿Reiniciar el estado de todas las tareas? Las tareas se conservarán y volverán a pendientes.'))return;try{const r=await request('reset');tasks=r.tasks;render();message('Tareas reiniciadas y guardadas en la base de datos.');}catch(err){message(err.message,true);}});
  load();
})();





