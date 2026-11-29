<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
function reply(array $data, int $status = 200): never { http_response_code($status); echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit; }
try {
  $file = 'C:/xampp/private/administracion-db.php';
  if (!is_file($file)) throw new RuntimeException('No se encuentra la configuración privada de la base de datos.');
  $cfg = require $file;
  if (!is_array($cfg) || empty($cfg['password']) || $cfg['password'] === 'PON_AQUI_TU_CONTRASENA') throw new RuntimeException('Completa la contraseña de la base de datos.');
  $pdo = new PDO('mysql:host='.($cfg['host'] ?? '127.0.0.1').';dbname='.($cfg['database'] ?? 'administracion_personal').';charset=utf8mb4', $cfg['username'] ?? 'administracion_app', $cfg['password'], [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
  $list = static function() use ($pdo): array { $rows=$pdo->query('SELECT id, task_description AS text, task_url AS url, is_completed AS done, sort_order AS sortOrder FROM utest_general_tasks ORDER BY sort_order,id')->fetchAll(); foreach($rows as &$r){$r['id']=(int)$r['id'];$r['done']=(bool)$r['done'];$r['sortOrder']=(int)$r['sortOrder'];} return $rows; };
  $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
  if ($method === 'GET') reply(['tasks'=>$list()]);
  if ($method !== 'POST') reply(['error'=>'Método no permitido.'],405);
  $b=json_decode(file_get_contents('php://input') ?: '',true); if(!is_array($b)) reply(['error'=>'Solicitud no válida.'],400);
  $action=(string)($b['action'] ?? '');
  if($action==='initialize'){
    $pdo->beginTransaction();
    $q=$pdo->prepare('SELECT state_key FROM utest_general_tasks_state WHERE state_key=? FOR UPDATE'); $q->execute(['legacy_import_v1']);
    if(!$q->fetch()){
      $pdo->prepare('INSERT INTO utest_general_tasks_state(state_key) VALUES(?)')->execute(['legacy_import_v1']);
      if((int)$pdo->query('SELECT COUNT(*) FROM utest_general_tasks')->fetchColumn()===0){
        $ins=$pdo->prepare('INSERT INTO utest_general_tasks(task_description,task_url,is_completed,sort_order) VALUES(?,?,?,?)');
        foreach(($b['tasks'] ?? []) as $i=>$t){ if(!is_array($t)) continue; $text=trim((string)($t['text']??'')); if($text==='') continue; $url=trim((string)($t['url']??'')); if($url!=='' && !preg_match('~^(https?://|file://)~i',$url)) $url=''; $ins->execute([$text,$url?:null,!empty($t['done'])?1:0,(int)$i]); }
      }
    }
    $pdo->commit(); reply(['tasks'=>$list(),'initialized'=>true]);
  }
  if($action==='create'){
    $text=trim((string)($b['text']??'')); if($text==='') reply(['error'=>'Escribe el nombre o detalle de la tarea.'],400); $url=trim((string)($b['url']??'')); if($url!==''&&!preg_match('~^(https?://|file://)~i',$url)) reply(['error'=>'El enlace debe comenzar con http://, https:// o file://.'],400);
    $q=$pdo->prepare('INSERT INTO utest_general_tasks(task_description,task_url,sort_order) VALUES(?,?,?)'); $q->execute([$text,$url?:null,(int)$pdo->query('SELECT COALESCE(MAX(sort_order),-1)+1 FROM utest_general_tasks')->fetchColumn()]); reply(['tasks'=>$list()]);
  }
  if($action==='update'){
    $id=(int)($b['id']??0); $text=trim((string)($b['text']??'')); $url=trim((string)($b['url']??'')); if($id<1||$text==='') reply(['error'=>'Datos de tarea incompletos.'],400); if($url!==''&&!preg_match('~^(https?://|file://)~i',$url)) reply(['error'=>'El enlace debe comenzar con http://, https:// o file://.'],400);
    $q=$pdo->prepare('UPDATE utest_general_tasks SET task_description=?,task_url=?,is_completed=? WHERE id=?'); $q->execute([$text,$url?:null,!empty($b['done'])?1:0,$id]); reply(['tasks'=>$list()]);
  }
  if($action==='delete') { $q=$pdo->prepare('DELETE FROM utest_general_tasks WHERE id=?'); $q->execute([(int)($b['id']??0)]); reply(['tasks'=>$list()]); }
  if($action==='reorder'){
    $ids=array_values(array_unique(array_map('intval',is_array($b['ids']??null)?$b['ids']:[]))); $pdo->beginTransaction(); $all=array_map('intval',$pdo->query('SELECT id FROM utest_general_tasks ORDER BY sort_order,id')->fetchAll(PDO::FETCH_COLUMN));
    if(count($ids)!==count($all)||array_diff($all,$ids)) { $pdo->rollBack(); reply(['error'=>'No se pudo guardar el orden de todas las tareas.'],409); }
    $q=$pdo->prepare('UPDATE utest_general_tasks SET sort_order=? WHERE id=?'); foreach($ids as $i=>$id)$q->execute([$i,$id]); $pdo->commit(); reply(['tasks'=>$list()]);
  }
  if($action==='reset') { $pdo->exec('UPDATE utest_general_tasks SET is_completed=0'); reply(['tasks'=>$list()]); }
  reply(['error'=>'Acción desconocida.'],400);
} catch(Throwable $e) {
  if(isset($pdo)&&$pdo instanceof PDO&&$pdo->inTransaction())$pdo->rollBack(); error_log('uTest general tasks DB: '.$e->getMessage());
  reply(['error'=>$e instanceof PDOException?'No se pudo completar la operación en MySQL.':$e->getMessage()],500);
}

