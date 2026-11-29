<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function responderTareas(array $data, int $status = 200): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function validarMateria(array $data): array {
    $institucion = strtoupper(trim((string)($data['institucion'] ?? 'UASD')));
    $nombre = trim((string)($data['nombre'] ?? ''));
    $profesor = trim((string)($data['profesor'] ?? ''));
    $codigo = trim((string)($data['codigo'] ?? ''));
    $clase = trim((string)($data['clase'] ?? ''));
    $aula = trim((string)($data['aula_url'] ?? ''));
    if (!in_array($institucion, ['UASD','ADMINISTRACION'], true) || $nombre === '' || mb_strlen($nombre) > 180 || mb_strlen($profesor) > 180 || mb_strlen($codigo) > 100 || mb_strlen($clase) > 500 || mb_strlen($aula) > 1000) {
        responderTareas(['error' => 'Revisa el nombre y los datos de la materia.'], 400);
    }
    if ($aula !== '' && !filter_var($aula, FILTER_VALIDATE_URL)) responderTareas(['error' => 'El enlace del aula no es válido.'], 400);
    return [$institucion, $nombre, $profesor, $codigo, $clase, $aula];
}

function validarTarea(array $data): array {
    $materia = (int)($data['materia_id'] ?? 0);
    $texto = trim((string)($data['descripcion'] ?? ''));
    if ($materia < 1 || $texto === '' || mb_strlen($texto) > 2000) responderTareas(['error' => 'Selecciona una materia y escribe una tarea válida.'], 400);
    return [$materia, $texto];
}

try {
    $db = new PDO('mysql:host=127.0.0.1;dbname=administracion_personal;charset=utf8mb4', 'root', '', [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $db->exec("CREATE TABLE IF NOT EXISTS administracion_materias (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(180) NOT NULL,
        profesor VARCHAR(180) NOT NULL DEFAULT '',
        codigo VARCHAR(100) NOT NULL DEFAULT '',
        clase VARCHAR(500) NOT NULL DEFAULT '',
        aula_url VARCHAR(1000) NOT NULL DEFAULT '',
        orden INT UNSIGNED NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_administracion_materias_orden (orden,id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $db->exec("CREATE TABLE IF NOT EXISTS administracion_materias_tareas (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        materia_id BIGINT UNSIGNED NOT NULL,
        descripcion TEXT NOT NULL,
        completada TINYINT(1) NOT NULL DEFAULT 0,
        orden INT UNSIGNED NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_adm_materia_tareas FOREIGN KEY (materia_id) REFERENCES administracion_materias(id) ON DELETE CASCADE,
        INDEX idx_adm_materia_tareas_orden (materia_id,orden,id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $db->exec("CREATE TABLE IF NOT EXISTS administracion_materias_estado (
        clave VARCHAR(60) NOT NULL PRIMARY KEY,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $hasInstitution = $db->prepare("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='administracion_materias' AND COLUMN_NAME='institucion'");
    $hasInstitution->execute();
    if ((int)$hasInstitution->fetchColumn() === 0) $db->exec("ALTER TABLE administracion_materias ADD COLUMN institucion VARCHAR(40) NOT NULL DEFAULT 'UASD' AFTER nombre");
    // Separa las tareas personales heredadas sin borrar ni mover sus registros.
    $db->exec("UPDATE administracion_materias SET institucion='ADMINISTRACION' WHERE nombre='Tareas ganadoras de tiempo' AND codigo='' AND aula_url='' AND institucion='UASD'");

    $listar = static function () use ($db): array {
        $materias = $db->query('SELECT id,institucion,nombre,profesor,codigo,clase,aula_url,orden FROM administracion_materias ORDER BY orden,id')->fetchAll();
        $tareas = $db->query('SELECT id,materia_id,descripcion,completada,orden FROM administracion_materias_tareas ORDER BY materia_id,orden,id')->fetchAll();
        foreach ($materias as &$materia) { $materia['id']=(int)$materia['id']; $materia['orden']=(int)$materia['orden']; }
        unset($materia);
        foreach ($tareas as &$tarea) { $tarea['id']=(int)$tarea['id']; $tarea['materia_id']=(int)$tarea['materia_id']; $tarea['completada']=(bool)$tarea['completada']; $tarea['orden']=(int)$tarea['orden']; }
        unset($tarea);
        return ['success'=>true,'materias'=>$materias,'tareas'=>$tareas];
    };

    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($method === 'GET') responderTareas($listar());
    if ($method !== 'POST') responderTareas(['error'=>'Método no permitido.'],405);
    $input = json_decode(file_get_contents('php://input') ?: '', true);
    if (!is_array($input)) responderTareas(['error'=>'Datos no válidos.'],400);
    $action = (string)($input['action'] ?? '');

    if ($action === 'initialize') {
        $materias = $input['materias'] ?? null; $tareas = $input['tareas'] ?? null;
        if (!is_array($materias) || !is_array($tareas) || count($materias)>100 || count($tareas)>1000) responderTareas(['error'=>'Los datos iniciales no son válidos.'],400);
        $db->beginTransaction();
        $mark = $db->prepare('INSERT IGNORE INTO administracion_materias_estado(clave) VALUES(?)'); $mark->execute(['migracion_inicial_v1']);
        if ($mark->rowCount() === 1 && (int)$db->query('SELECT COUNT(*) FROM administracion_materias')->fetchColumn() === 0) {
            $insertMateria = $db->prepare('INSERT INTO administracion_materias(nombre,institucion,profesor,codigo,clase,aula_url,orden) VALUES(?,?,?,?,?,?,?)');
            $ids=[];
            foreach ($materias as $item) {
                if (!is_array($item) || !preg_match('/^[a-zA-Z0-9_-]{1,60}$/',(string)($item['key']??''))) continue;
                [$institucion,$nombre,$profesor,$codigo,$clase,$aula]=validarMateria($item);
                $insertMateria->execute([$nombre,$institucion,$profesor,$codigo,$clase,$aula,max(0,(int)($item['orden']??0))]);
                $ids[(string)$item['key']] = (int)$db->lastInsertId();
            }
            $insertTask=$db->prepare('INSERT INTO administracion_materias_tareas(materia_id,descripcion,completada,orden) VALUES(?,?,?,?)');
            $next=[];
            foreach($tareas as $item){if(!is_array($item))continue;$key=(string)($item['materia_key']??'');if(!isset($ids[$key]))continue;$text=trim((string)($item['descripcion']??''));if($text===''||mb_strlen($text)>2000)continue;$order=$next[$key]??0;$insertTask->execute([$ids[$key],$text,!empty($item['completada'])?1:0,$order]);$next[$key]=$order+1;}
        }
        $db->commit(); responderTareas($listar());
    }

    if (in_array($action,['create_subject','update_subject'],true)) {
        [$institucion,$nombre,$profesor,$codigo,$clase,$aula]=validarMateria($input);
        if($action==='create_subject'){$q=$db->prepare('INSERT INTO administracion_materias(nombre,institucion,profesor,codigo,clase,aula_url,orden) VALUES(?,?,?,?,?,?,?)');$q->execute([$nombre,$institucion,$profesor,$codigo,$clase,$aula,(int)$db->query('SELECT COALESCE(MAX(orden),-1)+1 FROM administracion_materias')->fetchColumn()]);}
        else{$id=(int)($input['id']??0);$q=$db->prepare('UPDATE administracion_materias SET nombre=?,institucion=?,profesor=?,codigo=?,clase=?,aula_url=? WHERE id=?');$q->execute([$nombre,$institucion,$profesor,$codigo,$clase,$aula,$id]);$check=$db->prepare('SELECT id FROM administracion_materias WHERE id=?');$check->execute([$id]);if(!$check->fetch())responderTareas(['error'=>'No se encontró la materia.'],404);}
        responderTareas($listar());
    }
    if($action==='delete_subject'){$id=(int)($input['id']??0);$q=$db->prepare('DELETE FROM administracion_materias WHERE id=?');$q->execute([$id]);if(!$q->rowCount())responderTareas(['error'=>'No se encontró la materia.'],404);responderTareas($listar());}
    if(in_array($action,['create_task','update_task'],true)){
        [$subject,$text]=validarTarea($input);
        if($action==='create_task'){$q=$db->prepare('INSERT INTO administracion_materias_tareas(materia_id,descripcion,orden) VALUES(?,?,?)');$next=$db->prepare('SELECT COALESCE(MAX(orden),-1)+1 FROM administracion_materias_tareas WHERE materia_id=?');$next->execute([$subject]);$q->execute([$subject,$text,(int)$next->fetchColumn()]);}
        else{$id=(int)($input['id']??0);$q=$db->prepare('UPDATE administracion_materias_tareas SET materia_id=?,descripcion=? WHERE id=?');$q->execute([$subject,$text,$id]);$check=$db->prepare('SELECT id FROM administracion_materias_tareas WHERE id=?');$check->execute([$id]);if(!$check->fetch())responderTareas(['error'=>'No se encontró la tarea.'],404);}
        responderTareas($listar());
    }
    if($action==='toggle_task'){$id=(int)($input['id']??0);$q=$db->prepare('UPDATE administracion_materias_tareas SET completada=? WHERE id=?');$q->execute([!empty($input['completada'])?1:0,$id]);$check=$db->prepare('SELECT id FROM administracion_materias_tareas WHERE id=?');$check->execute([$id]);if(!$check->fetch())responderTareas(['error'=>'No se encontró la tarea.'],404);responderTareas($listar());}
    if($action==='delete_task'){$id=(int)($input['id']??0);$q=$db->prepare('DELETE FROM administracion_materias_tareas WHERE id=?');$q->execute([$id]);if(!$q->rowCount())responderTareas(['error'=>'No se encontró la tarea.'],404);responderTareas($listar());}
    if($action==='reorder_tasks'){
        $subject=(int)($input['materia_id']??0);$ids=$input['ids']??null;if($subject<1||!is_array($ids)||count($ids)>1000)responderTareas(['error'=>'La lista de posiciones no es válida.'],400);$ids=array_values(array_unique(array_map('intval',$ids)));$db->beginTransaction();$q=$db->prepare('SELECT id FROM administracion_materias_tareas WHERE materia_id=? ORDER BY orden,id FOR UPDATE');$q->execute([$subject]);$actual=array_map('intval',$q->fetchAll(PDO::FETCH_COLUMN));if(count($actual)!==count($ids)||array_diff($actual,$ids)||array_diff($ids,$actual)){$db->rollBack();responderTareas(['error'=>'No se pudo validar el orden de las tareas.'],409);}$upd=$db->prepare('UPDATE administracion_materias_tareas SET orden=? WHERE id=? AND materia_id=?');foreach($ids as $order=>$id)$upd->execute([$order,$id,$subject]);$db->commit();responderTareas($listar());
    }
    responderTareas(['error'=>'Acción desconocida.'],400);
} catch (Throwable $error) {
    if(isset($db)&&$db instanceof PDO&&$db->inTransaction())$db->rollBack();
    error_log('Tareas académicas API: '.$error->getMessage());
    responderTareas(['error'=>'No se pudo guardar en MySQL. Comprueba que el servidor local esté activo.'],500);
}
