<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
function responderPrincipios(array $data, int $status=200): never { http_response_code($status); echo json_encode($data, JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES); exit; }
$paneles=['death','feel-death','joy','calm','adm','money-game','enjoy','small-project'];
function validarPrincipio(array $input, array $paneles): array {
  $panel=(string)($input['panel']??''); $text=trim((string)($input['text']??''));
  if(!in_array($panel,$paneles,true)||$text===''||mb_strlen($text)>2000) responderPrincipios(['error'=>'Selecciona una etapa y escribe una tarea válida.'],400);
  return [$panel,$text];
}
try {
  $db=new PDO('mysql:host=127.0.0.1;dbname=administracion_personal;charset=utf8mb4','root','',[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
  $db->exec("CREATE TABLE IF NOT EXISTS principios_tareas (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, panel_key VARCHAR(40) NOT NULL, descripcion TEXT NOT NULL, completada TINYINT(1) NOT NULL DEFAULT 0, orden INT UNSIGNED NOT NULL DEFAULT 0, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, INDEX idx_principios_panel_orden(panel_key,orden,id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
  $db->exec("CREATE TABLE IF NOT EXISTS principios_tareas_estado (clave VARCHAR(50) NOT NULL PRIMARY KEY, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
  $listar=static function() use($db,$paneles): array { $marks=implode(',',array_fill(0,count($paneles),'?')); $q=$db->prepare("SELECT id,panel_key AS panel,descripcion AS text,completada AS done,orden AS sort_order FROM principios_tareas WHERE panel_key IN ($marks) ORDER BY panel_key,orden,id"); $q->execute($paneles); $items=$q->fetchAll(); foreach($items as &$item){$item['id']=(int)$item['id'];$item['done']=(bool)$item['done'];$item['sort_order']=(int)$item['sort_order'];} unset($item); return $items; };
  $method=$_SERVER['REQUEST_METHOD']??'GET';
  if($method==='GET') responderPrincipios(['success'=>true,'tasks'=>$listar()]);
  if($method!=='POST') responderPrincipios(['error'=>'Método no permitido.'],405);
  $input=json_decode(file_get_contents('php://input')?:'',true); if(!is_array($input)) responderPrincipios(['error'=>'Datos no válidos.'],400);
  $action=(string)($input['action']??'');
  if($action==='initialize'){
    $initial=$input['tasks']??null; if(!is_array($initial)||count($initial)>500) responderPrincipios(['error'=>'No se recibió una lista inicial válida.'],400);
    $db->beginTransaction();
    $state=$db->prepare('INSERT IGNORE INTO principios_tareas_estado(clave) VALUES(?)'); $state->execute(['import_image_v1']);
    if($state->rowCount()===1 && (int)$db->query('SELECT COUNT(*) FROM principios_tareas')->fetchColumn()===0){
      $insert=$db->prepare('INSERT INTO principios_tareas(panel_key,descripcion,completada,orden) VALUES(?,?,?,?)'); $orders=[];
      foreach($initial as $task){if(!is_array($task))continue; [$panel,$text]=validarPrincipio($task,$paneles);$order=$orders[$panel]??0;$insert->execute([$panel,$text,!empty($task['done'])?1:0,$order]);$orders[$panel]=$order+1;}
    }
    $db->commit(); responderPrincipios(['success'=>true,'tasks'=>$listar()]);
  }
  if($action==='create'){
    [$panel,$text]=validarPrincipio($input,$paneles); $q=$db->prepare('INSERT INTO principios_tareas(panel_key,descripcion,orden) VALUES(?,?,?)'); $order=$db->prepare('SELECT COALESCE(MAX(orden),-1)+1 FROM principios_tareas WHERE panel_key=?');$order->execute([$panel]);$q->execute([$panel,$text,(int)$order->fetchColumn()]); responderPrincipios(['success'=>true,'tasks'=>$listar()],201);
  }
  if($action==='update'){
    $id=(int)($input['id']??0); if($id<1)responderPrincipios(['error'=>'Tarea inválida.'],400);[$panel,$text]=validarPrincipio($input,$paneles);$old=$db->prepare('SELECT panel_key,completada,orden FROM principios_tareas WHERE id=?');$old->execute([$id]);$prior=$old->fetch();if(!$prior)responderPrincipios(['error'=>'No se encontró la tarea.'],404);$order=(int)$prior['orden'];if($prior['panel_key']!==$panel){$q=$db->prepare('SELECT COALESCE(MAX(orden),-1)+1 FROM principios_tareas WHERE panel_key=?');$q->execute([$panel]);$order=(int)$q->fetchColumn();}$q=$db->prepare('UPDATE principios_tareas SET panel_key=?,descripcion=?,orden=? WHERE id=?');$q->execute([$panel,$text,$order,$id]);responderPrincipios(['success'=>true,'tasks'=>$listar()]);
  }
  if($action==='toggle'){
    $id=(int)($input['id']??0);$q=$db->prepare('UPDATE principios_tareas SET completada=? WHERE id=?');$q->execute([!empty($input['done'])?1:0,$id]);if(!$q->rowCount() && !(int)$db->query('SELECT COUNT(*) FROM principios_tareas WHERE id='.(int)$id)->fetchColumn())responderPrincipios(['error'=>'No se encontró la tarea.'],404);responderPrincipios(['success'=>true,'tasks'=>$listar()]);
  }
  if($action==='reorder'){
    $panel=(string)($input['panel']??'');$ids=array_values(array_unique(array_map('intval',is_array($input['ids']??null)?$input['ids']:[])));if(!in_array($panel,$paneles,true))responderPrincipios(['error'=>'Etapa inválida.'],400);$db->beginTransaction();$q=$db->prepare('SELECT id FROM principios_tareas WHERE panel_key=? ORDER BY orden,id');$q->execute([$panel]);$actual=array_map('intval',$q->fetchAll(PDO::FETCH_COLUMN));if(count($ids)!==count($actual)||array_diff($actual,$ids)){$db->rollBack();responderPrincipios(['error'=>'No se pudo validar el orden del panel.'],409);} $upd=$db->prepare('UPDATE principios_tareas SET orden=? WHERE id=?');foreach($ids as $i=>$id)$upd->execute([$i,$id]);$db->commit();responderPrincipios(['success'=>true,'tasks'=>$listar()]);
  }
  if($action==='delete'){
    $id=(int)($input['id']??0);$q=$db->prepare('DELETE FROM principios_tareas WHERE id=?');$q->execute([$id]);if(!$q->rowCount())responderPrincipios(['error'=>'No se encontró la tarea.'],404);responderPrincipios(['success'=>true,'tasks'=>$listar()]);
  }
  responderPrincipios(['error'=>'Acción desconocida.'],400);
} catch(Throwable $error){if(isset($db)&&$db instanceof PDO&&$db->inTransaction())$db->rollBack();error_log('Principios API: '.$error->getMessage());responderPrincipios(['error'=>'No se pudo guardar la tarea en MySQL. Revisa la conexión local.'],500);}

