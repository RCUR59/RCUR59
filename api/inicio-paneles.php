<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function responderInicio(array $data, int $status=200): never { http_response_code($status); echo json_encode($data,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES); exit; }
function validarPanelInicio(array $data): array {
    $key=trim((string)($data['panel_key']??$data['key']??''));$name=trim((string)($data['nombre']??$data['name']??''));
    if(!preg_match('/^[a-z0-9_-]{1,80}$/',$key)||$name===''||mb_strlen($name)>180)responderInicio(['error'=>'El panel o su nombre no es válido.'],400);
    return [$key,$name];
}
function validarTareaInicio(array $data): array {
    $panel=trim((string)($data['panel_key']??''));$text=trim((string)($data['descripcion']??''));$url=trim((string)($data['enlace']??''));
    if(!preg_match('/^[a-z0-9_-]{1,80}$/',$panel)||$text===''||mb_strlen($text)>2000||mb_strlen($url)>2048)responderInicio(['error'=>'Revisa el panel, la descripción y el enlace.'],400);
    if($url!==''&&!preg_match('/^(https?:\/\/|mailto:|tel:|ms-outlook:|\/|\.\/|\.\.\/|#)/i',$url))responderInicio(['error'=>'El enlace debe ser web o una ruta relativa válida.'],400);
    return [$panel,$text,$url];
}

try {
    $db=new PDO('mysql:host=127.0.0.1;dbname=administracion_personal;charset=utf8mb4','root','',[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
    $db->exec("CREATE TABLE IF NOT EXISTS inicio_paneles (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      panel_key VARCHAR(80) NOT NULL UNIQUE,
      nombre VARCHAR(180) NOT NULL,
      orden INT UNSIGNED NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_inicio_paneles_orden(orden,id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $db->exec("CREATE TABLE IF NOT EXISTS inicio_paneles_tareas (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      panel_key VARCHAR(80) NOT NULL,
      descripcion TEXT NOT NULL,
      enlace VARCHAR(2048) NOT NULL DEFAULT '',
      legacy_key VARCHAR(120) NOT NULL DEFAULT '',
      completada TINYINT(1) NOT NULL DEFAULT 0,
      orden INT UNSIGNED NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_inicio_tareas_panel FOREIGN KEY(panel_key) REFERENCES inicio_paneles(panel_key) ON DELETE CASCADE,
      INDEX idx_inicio_tareas_panel_orden(panel_key,orden,id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $db->exec("CREATE TABLE IF NOT EXISTS inicio_paneles_estado (clave VARCHAR(60) NOT NULL PRIMARY KEY, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $listar=static function()use($db):array{$panels=$db->query('SELECT panel_key,nombre,orden FROM inicio_paneles ORDER BY orden,id')->fetchAll();$tasks=$db->query('SELECT id,panel_key,descripcion,enlace,legacy_key,completada,orden FROM inicio_paneles_tareas ORDER BY panel_key,orden,id')->fetchAll();foreach($panels as &$p){$p['orden']=(int)$p['orden'];}unset($p);foreach($tasks as &$t){$t['id']=(int)$t['id'];$t['completada']=(bool)$t['completada'];$t['orden']=(int)$t['orden'];}unset($t);return ['success'=>true,'panels'=>$panels,'tasks'=>$tasks];};
    $method=$_SERVER['REQUEST_METHOD']??'GET';if($method==='GET')responderInicio($listar());if($method!=='POST')responderInicio(['error'=>'Método no permitido.'],405);
    $input=json_decode(file_get_contents('php://input')?:'',true);if(!is_array($input))responderInicio(['error'=>'Datos no válidos.'],400);$action=(string)($input['action']??'');
    if($action==='initialize'){
      $panels=$input['panels']??null;$tasks=$input['tasks']??null;if(!is_array($panels)||!is_array($tasks)||count($panels)>100||count($tasks)>3000)responderInicio(['error'=>'Los datos iniciales no son válidos.'],400);
      $db->beginTransaction();$mark=$db->prepare('INSERT IGNORE INTO inicio_paneles_estado(clave) VALUES(?)');$mark->execute(['migracion_indice_v1']);
      if($mark->rowCount()===1&&(int)$db->query('SELECT COUNT(*) FROM inicio_paneles')->fetchColumn()===0){$insPanel=$db->prepare('INSERT INTO inicio_paneles(panel_key,nombre,orden) VALUES(?,?,?)');$keys=[];foreach($panels as $panel){if(!is_array($panel))continue;[$key,$name]=validarPanelInicio($panel);if(isset($keys[$key]))continue;$insPanel->execute([$key,$name,max(0,(int)($panel['orden']??0))]);$keys[$key]=true;}$insTask=$db->prepare('INSERT INTO inicio_paneles_tareas(panel_key,descripcion,enlace,legacy_key,completada,orden) VALUES(?,?,?,?,?,?)');$orders=[];foreach($tasks as $task){if(!is_array($task))continue;[$panel,$text,$url]=validarTareaInicio($task);if(!isset($keys[$panel]))continue;$order=$orders[$panel]??0;$insTask->execute([$panel,$text,$url,substr((string)($task['legacy_key']??''),0,120),!empty($task['completada'])?1:0,$order]);$orders[$panel]=$order+1;}}
      $db->commit();responderInicio($listar());
    }
    if($action==='ensure') {
      [$panel,$name]=validarPanelInicio($input);$seed=$input['tasks']??null;if(!is_array($seed)||count($seed)>300)responderInicio(['error'=>'Las ideas iniciales no son válidas.'],400);
      $db->beginTransaction();$next=(int)$db->query('SELECT COALESCE(MAX(orden),-1)+1 FROM inicio_paneles')->fetchColumn();$addPanel=$db->prepare('INSERT IGNORE INTO inicio_paneles(panel_key,nombre,orden) VALUES(?,?,?)');$addPanel->execute([$panel,$name,$next]);
      $seedKey=($panel==='mineria-de-ideas')?'mineria_ideas_v1':'panel_seed_'.$panel.'_v1';$mark=$db->prepare('INSERT IGNORE INTO inicio_paneles_estado(clave) VALUES(?)');$mark->execute([$seedKey]);$count=$db->prepare('SELECT COUNT(*) FROM inicio_paneles_tareas WHERE panel_key=?');$count->execute([$panel]);
      if($mark->rowCount()===1&&(int)$count->fetchColumn()===0){$insert=$db->prepare('INSERT INTO inicio_paneles_tareas(panel_key,descripcion,enlace,orden) VALUES(?,?,?,?)');foreach($seed as $order=>$item){if(!is_array($item))continue;$item['panel_key']=$panel;[$taskPanel,$description,$url]=validarTareaInicio($item);$insert->execute([$taskPanel,$description,$url,$order]);}}
      $db->commit();responderInicio($listar());
    }    if($action==='create') {[$panel,$text,$url]=validarTareaInicio($input);$check=$db->prepare('SELECT panel_key FROM inicio_paneles WHERE panel_key=?');$check->execute([$panel]);if(!$check->fetch())responderInicio(['error'=>'No se encontró el panel.'],404);$next=$db->prepare('SELECT COALESCE(MAX(orden),-1)+1 FROM inicio_paneles_tareas WHERE panel_key=?');$next->execute([$panel]);$q=$db->prepare('INSERT INTO inicio_paneles_tareas(panel_key,descripcion,enlace,orden) VALUES(?,?,?,?)');$q->execute([$panel,$text,$url,(int)$next->fetchColumn()]);responderInicio($listar(),201);}
    if($action==='update') {[$panel,$text,$url]=validarTareaInicio($input);$id=(int)($input['id']??0);$q=$db->prepare('UPDATE inicio_paneles_tareas SET descripcion=?,enlace=? WHERE id=? AND panel_key=?');$q->execute([$text,$url,$id,$panel]);$check=$db->prepare('SELECT id FROM inicio_paneles_tareas WHERE id=? AND panel_key=?');$check->execute([$id,$panel]);if(!$check->fetch())responderInicio(['error'=>'No se encontró la tarea.'],404);responderInicio($listar());}
    if($action==='toggle') {$id=(int)($input['id']??0);$q=$db->prepare('UPDATE inicio_paneles_tareas SET completada=? WHERE id=?');$q->execute([!empty($input['completada'])?1:0,$id]);$check=$db->prepare('SELECT id FROM inicio_paneles_tareas WHERE id=?');$check->execute([$id]);if(!$check->fetch())responderInicio(['error'=>'No se encontró la tarea.'],404);responderInicio($listar());}
    if($action==='delete') {$id=(int)($input['id']??0);$q=$db->prepare('DELETE FROM inicio_paneles_tareas WHERE id=?');$q->execute([$id]);if(!$q->rowCount())responderInicio(['error'=>'No se encontró la tarea.'],404);responderInicio($listar());}
    if($action==='reorder') {$panel=trim((string)($input['panel_key']??''));$ids=$input['ids']??null;if(!preg_match('/^[a-z0-9_-]{1,80}$/',$panel)||!is_array($ids)||count($ids)>3000)responderInicio(['error'=>'El orden del panel no es válido.'],400);$ids=array_values(array_unique(array_map('intval',$ids)));$db->beginTransaction();$q=$db->prepare('SELECT id FROM inicio_paneles_tareas WHERE panel_key=? ORDER BY orden,id FOR UPDATE');$q->execute([$panel]);$actual=array_map('intval',$q->fetchAll(PDO::FETCH_COLUMN));if(count($actual)!==count($ids)||array_diff($actual,$ids)||array_diff($ids,$actual)){$db->rollBack();responderInicio(['error'=>'No se pudo validar el orden de las tareas.'],409);}$upd=$db->prepare('UPDATE inicio_paneles_tareas SET orden=? WHERE id=? AND panel_key=?');foreach($ids as $order=>$id)$upd->execute([$order,$id,$panel]);$db->commit();responderInicio($listar());}
    if($action==='reset') {$db->exec('UPDATE inicio_paneles_tareas SET completada=0');responderInicio($listar());}
    if($action==='restore') {$panels=$input['panels']??null;$tasks=$input['tasks']??null;if(!is_array($panels)||!is_array($tasks)||count($panels)>100||count($tasks)>3000)responderInicio(['error'=>'La copia de tareas no es válida.'],400);$db->beginTransaction();$db->exec('DELETE FROM inicio_paneles');$insPanel=$db->prepare('INSERT INTO inicio_paneles(panel_key,nombre,orden) VALUES(?,?,?)');$keys=[];foreach($panels as $p){if(!is_array($p))continue;[$key,$name]=validarPanelInicio($p);if(isset($keys[$key]))continue;$insPanel->execute([$key,$name,max(0,(int)($p['orden']??0))]);$keys[$key]=true;}$insTask=$db->prepare('INSERT INTO inicio_paneles_tareas(panel_key,descripcion,enlace,legacy_key,completada,orden) VALUES(?,?,?,?,?,?)');$orders=[];foreach($tasks as $t){if(!is_array($t))continue;[$panel,$text,$url]=validarTareaInicio($t);if(!isset($keys[$panel]))continue;$order=$orders[$panel]??0;$insTask->execute([$panel,$text,$url,substr((string)($t['legacy_key']??''),0,120),!empty($t['completada'])?1:0,$order]);$orders[$panel]=$order+1;}$db->commit();responderInicio($listar());}
    responderInicio(['error'=>'Acción desconocida.'],400);
}catch(Throwable $error){if(isset($db)&&$db instanceof PDO&&$db->inTransaction())$db->rollBack();error_log('Paneles del índice: '.$error->getMessage());responderInicio(['error'=>'No se pudo guardar en MySQL. Abre el índice desde localhost y comprueba que Apache y MySQL estén activos.'],500);}
