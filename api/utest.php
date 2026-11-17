<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
function respond(array $data, int $status=200): never { http_response_code($status); echo json_encode($data, JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES); exit; }
function unpackProjectNotes(?string $value): array {
  $marker='@@UTEST_PROJECT_META_V1@@';
  if(is_string($value)&&str_starts_with($value,$marker)){
    $meta=json_decode(substr($value,strlen($marker)),true);
    if(is_array($meta))return ['notes'=>(string)($meta['notes']??''),'links'=>is_array($meta['links']??null)?$meta['links']:[]];
  }
  return ['notes'=>$value??'','links'=>[]];
}
function packProjectNotes(string $notes,array $links): string {
  if(!$links)return $notes;
  return '@@UTEST_PROJECT_META_V1@@'.json_encode(['notes'=>$notes,'links'=>array_values($links)],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
}
try {
  $file='C:/xampp/private/administracion-db.php';
  if(!is_file($file)) throw new RuntimeException('Falta C:/xampp/private/administracion-db.php.');
  $cfg=require $file;
  if(!is_array($cfg)||empty($cfg['password'])||$cfg['password']==='PON_AQUI_TU_CONTRASENA') throw new RuntimeException('Completa la contraseña en C:/xampp/private/administracion-db.php.');
  $pdo=new PDO('mysql:host='.($cfg['host']??'127.0.0.1').';dbname='.($cfg['database']??'administracion_personal').';charset=utf8mb4',$cfg['username']??'administracion_app',$cfg['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
  function projectData(PDO $pdo,int $id):?array {
    $q=$pdo->prepare('SELECT * FROM utest_projects WHERE id=?');$q->execute([$id]);$p=$q->fetch();if(!$p)return null;
    $q=$pdo->prepare('SELECT id,task_type,task_description,is_completed FROM utest_tasks WHERE project_id=? ORDER BY task_type,sort_order,id');$q->execute([$id]);$p['commonTasks']=[];$p['uniqueTasks']=[];
    foreach($q->fetchAll() as $t){$a=['id'=>(int)$t['id'],'text'=>$t['task_description'],'done'=>(bool)$t['is_completed']];if(in_array($t['task_type'],['common','fixed'],true))$p['commonTasks'][]=$a;else$p['uniqueTasks'][]=$a;}
    $meta=unpackProjectNotes($p['notes']??'');$p['notes']=$meta['notes'];$p['links']=$meta['links'];
    $p['id']=(int)$p['id'];$p['name']=$p['project_name'];$p['cycle']=$p['cycle_name']??'';$p['url']=$p['project_url']??'';$p['locale']=$p['language_locale']??'';return $p;
  }
  $method=$_SERVER['REQUEST_METHOD']??'GET';
  if($method==='GET'){$id=filter_input(INPUT_GET,'id',FILTER_VALIDATE_INT);if($id){$p=projectData($pdo,(int)$id);if(!$p)respond(['error'=>'Proyecto no encontrado.'],404);respond(['project'=>$p]);}$ids=$pdo->query('SELECT id FROM utest_projects ORDER BY id')->fetchAll(PDO::FETCH_COLUMN);$out=[];foreach($ids as $i){$p=projectData($pdo,(int)$i);if($p)$out[]=$p;}respond(['projects'=>$out]);}
  if($method!=='POST')respond(['error'=>'Método no permitido.'],405);
  $b=json_decode(file_get_contents('php://input'),true);if(!is_array($b))respond(['error'=>'JSON no válido.'],400);$action=$b['action']??'';
  if($action==='sync'){
    $syncFlag='C:/xampp/private/utest-sync-complete.flag';
    if(!is_file($syncFlag)){
    $pdo->beginTransaction();$fp=$pdo->prepare('SELECT * FROM utest_projects WHERE LOWER(project_name)=LOWER(?) LIMIT 1');$ip=$pdo->prepare('INSERT INTO utest_projects(project_name,cycle_name,project_url,device,language_locale,deadline,notes) VALUES(?,?,?,?,?,?,?)');$ft=$pdo->prepare('SELECT id,is_completed FROM utest_tasks WHERE project_id=? AND task_type=? AND task_description=? LIMIT 1');$it=$pdo->prepare('INSERT INTO utest_tasks(project_id,task_type,task_description,is_completed,sort_order) VALUES(?,?,?,?,?)');$markDone=$pdo->prepare('UPDATE utest_tasks SET is_completed=1 WHERE id=?');
    foreach(($b['projects']??[]) as $s){if(!is_array($s)||trim((string)($s['name']??''))==='')continue;$fp->execute([trim($s['name'])]);$old=$fp->fetch();$date=($s['deadline']??'')?:null;
      if(!$old){$ip->execute([$s['name'],$s['cycle']??null,$s['url']??null,$s['device']??null,$s['locale']??null,$date,$s['notes']??null]);$pid=(int)$pdo->lastInsertId();}
      else{$pid=(int)$old['id'];$v=['cycle_name'=>$s['cycle']??'','project_url'=>$s['url']??'','device'=>$s['device']??'','language_locale'=>$s['locale']??'','deadline'=>$date??'','notes'=>$s['notes']??''];$sets=[];$params=[];foreach($v as $k=>$value)if(($old[$k]??'')===''&&$value!==''){$sets[]="$k=?";$params[]=$value;}if($sets){$q=$pdo->prepare('UPDATE utest_projects SET '.implode(',',$sets).' WHERE id=?');$q->execute([...$params,$pid]);}}
      foreach(['commonTasks'=>'common','uniqueTasks'=>'specific'] as $key=>$type)foreach(($s[$key]??[]) as $n=>$t){$txt=trim((string)($t['text']??''));if($txt==='')continue;$ft->execute([$pid,$type,$txt]);$known=$ft->fetch();if(!$known)$it->execute([$pid,$type,$txt,!empty($t['done'])?1:0,(int)$n]);elseif(!empty($t['done'])&&!(int)$known['is_completed'])$markDone->execute([(int)$known['id']]);}
    }
    $pdo->commit();
    if(file_put_contents($syncFlag, 'Imported once on '.date(DATE_ATOM))===false) throw new RuntimeException('No se pudo marcar la importación inicial como completada.');
    }
    $ids=$pdo->query('SELECT id FROM utest_projects ORDER BY id')->fetchAll(PDO::FETCH_COLUMN);$out=[];foreach($ids as $i){$p=projectData($pdo,(int)$i);if($p)$out[]=$p;}respond(['projects'=>$out,'synced'=>true]);
  }
  if($action==='saveProject'){$id=(int)($b['id']??0);$name=trim((string)($b['name']??''));if(!$name)respond(['error'=>'El nombre es obligatorio.'],422);$links=is_array($b['links']??null)?$b['links']:[];if($id&&!array_key_exists('links',$b)){$q=$pdo->prepare('SELECT notes FROM utest_projects WHERE id=?');$q->execute([$id]);$links=unpackProjectNotes($q->fetchColumn()?:'')['links'];}$notes=packProjectNotes((string)($b['notes']??''),$links);$v=[$name,$b['cycle']??null,$b['url']??null,$b['device']??null,$b['locale']??null,($b['deadline']??'')?:null,$notes];if($id){$q=$pdo->prepare('UPDATE utest_projects SET project_name=?,cycle_name=?,project_url=?,device=?,language_locale=?,deadline=?,notes=? WHERE id=?');$q->execute([...$v,$id]);}else{$q=$pdo->prepare('INSERT INTO utest_projects(project_name,cycle_name,project_url,device,language_locale,deadline,notes) VALUES(?,?,?,?,?,?,?)');$q->execute($v);$id=(int)$pdo->lastInsertId();}respond(['project'=>projectData($pdo,$id)]);}
  if($action==='saveLinks'){$id=(int)($b['id']??0);$incoming=$b['links']??null;if(!$id||!is_array($incoming)||count($incoming)>100)respond(['error'=>'La lista de enlaces no es válida.'],422);$q=$pdo->prepare('SELECT notes FROM utest_projects WHERE id=?');$q->execute([$id]);$raw=$q->fetchColumn();if($raw===false)respond(['error'=>'Proyecto no encontrado.'],404);$meta=unpackProjectNotes((string)$raw);$links=[];foreach($incoming as $link){if(!is_array($link))continue;$title=trim((string)($link['title']??''));$href=trim((string)($link['url']??''));$type=($link['type']??'web')==='file'?'file':'web';if($title===''||$href===''||strlen($title)>160||strlen($href)>4096)respond(['error'=>'Cada enlace necesita un título y una dirección válidos.'],422);$scheme=parse_url($href,PHP_URL_SCHEME);if($type==='web'&&!in_array(strtolower((string)$scheme),['http','https'],true))respond(['error'=>'Los enlaces web deben empezar con http:// o https://.'],422);if($type==='file'&&strtolower((string)$scheme)!=='file')respond(['error'=>'Las rutas locales deben usar una dirección file:/// válida.'],422);$links[]=['id'=>trim((string)($link['id']??bin2hex(random_bytes(8)))),'title'=>$title,'url'=>$href,'type'=>$type];}$q=$pdo->prepare('UPDATE utest_projects SET notes=? WHERE id=?');$q->execute([packProjectNotes($meta['notes'],$links),$id]);respond(['project'=>projectData($pdo,$id)]);}
  if($action==='saveTask'){$pid=(int)($b['projectId']??0);$txt=trim((string)($b['text']??''));if(!$pid||!$txt)respond(['error'=>'Faltan datos de la tarea.'],422);$tid=(int)($b['id']??0);if($tid){$q=$pdo->prepare('UPDATE utest_tasks SET task_description=?,is_completed=? WHERE id=? AND project_id=?');$q->execute([$txt,!empty($b['done'])?1:0,$tid,$pid]);}else{$q=$pdo->prepare('INSERT INTO utest_tasks(project_id,task_type,task_description,is_completed,sort_order) VALUES(?,?,?,0,?)');$q->execute([$pid,($b['type']??'specific')==='common'?'common':'specific',$txt,(int)($b['sortOrder']??0)]);$tid=(int)$pdo->lastInsertId();}respond(['task'=>['id'=>$tid,'text'=>$txt,'done'=>!empty($b['done'])]]);}
  if($action==='deleteTask'){$q=$pdo->prepare('DELETE FROM utest_tasks WHERE id=? AND project_id=?');$q->execute([(int)($b['id']??0),(int)($b['projectId']??0)]);respond(['ok'=>true]);}
  if($action==='deleteProject'){$q=$pdo->prepare('DELETE FROM utest_projects WHERE id=?');$q->execute([(int)($b['id']??0)]);respond(['ok'=>true]);}
  respond(['error'=>'Acción desconocida.'],400);
}catch(Throwable $e){if(isset($pdo)&&$pdo->inTransaction())$pdo->rollBack();error_log('uTest DB: '.$e->getMessage());respond(['error'=>$e instanceof PDOException?'No se pudo conectar con MySQL. Revisa que MySQL esté iniciado, las tablas existan y la contraseña privada sea correcta.':$e->getMessage()],500);}
