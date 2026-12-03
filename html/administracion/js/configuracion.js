(() => {
  const canonicalBoard='http://localhost/ADMINISTRADOR/html/administracion/tablero.html';
  if(location.origin!=='http://localhost'){
    location.replace(canonicalBoard+location.hash);
    return;
  }
  const API=new URL('../../api/inicio-paneles.php',location.href).href;
  const backupButton=document.getElementById('backupButton');
  const restoreButton=document.getElementById('restoreButton');
  const fileInput=document.getElementById('backupFileInput');
  const status=document.getElementById('backupStatus');
  if(!backupButton||!restoreButton||!fileInput||!status)return;
  function readLocalData(){const data={};try{for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith('administrador.'))data[key]=localStorage.getItem(key);}}catch{}return data;}
  async function request(action,data={}){const response=await fetch(API,{method:action?'POST':'GET',headers:action?{'Content-Type':'application/json'}:{},body:action?JSON.stringify({action,...data}):undefined,cache:'no-store'});let result;try{result=await response.json();}catch{throw new Error('El servidor no devolvió una respuesta válida.');}if(!response.ok||result.success===false)throw new Error(result.error||'No se pudo completar la operación.');return result;}
  function announce(message,error=false){status.textContent=message;status.classList.toggle('save-error',error);}
  function downloadBackup(localData,database,label=''){const backup={app:'Administración Personal',formatVersion:2,createdAt:new Date().toISOString(),origin:location.origin,data:localData,database};const url=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=`administracion-${label?`${label}-`:''}respaldo-${new Date().toISOString().slice(0,10)}.json`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  backupButton.addEventListener('click',async()=>{backupButton.disabled=true;try{const database=await request();downloadBackup(readLocalData(),{panels:database.panels,tasks:database.tasks});announce('Copia de seguridad descargada.');}catch(error){announce(`No se pudo incluir los paneles y tareas en la copia: ${error.message}`,true);}finally{backupButton.disabled=false;}});
  restoreButton.addEventListener('click',()=>fileInput.click());
  fileInput.addEventListener('change',async()=>{const file=fileInput.files[0];if(!file)return;restoreButton.disabled=true;try{const backup=JSON.parse(await file.text());const valid=backup?.app==='Administración Personal'&&[1,2].includes(backup.formatVersion)&&backup.data&&typeof backup.data==='object'&&!Array.isArray(backup.data);const entries=valid?Object.entries(backup.data).filter(([key,value])=>key.startsWith('administrador.')&&typeof value==='string'):[];const dbData=backup?.database&&Array.isArray(backup.database.panels)&&Array.isArray(backup.database.tasks)?backup.database:null;if(!valid||(!entries.length&&!dbData)){alert('Este archivo no parece ser una copia válida de Administración.');return;}if(!confirm(`Se restaurarán ${entries.length} grupos de datos${dbData?` y ${dbData.tasks.length} tareas de los paneles administrativos`:''}. Antes se descargará una copia actual. ¿Continuar?`))return;const current=readLocalData();let currentDb=null;try{const actual=await request();currentDb={panels:actual.panels,tasks:actual.tasks};}catch{}downloadBackup(current,currentDb,'antes-de-restaurar');for(const key of Object.keys(current))localStorage.removeItem(key);entries.forEach(([key,value])=>localStorage.setItem(key,value));if(dbData)await request('restore',dbData);alert('La copia se restauró. El tablero se actualizará.');location.reload();}catch(error){alert(`No se pudo restaurar la copia: ${error.message}`);console.error(error);}finally{fileInput.value='';restoreButton.disabled=false;}});
})();
