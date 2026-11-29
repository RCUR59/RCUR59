<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function responderIngresos(array $datos, int $estado = 200): never {
    http_response_code($estado);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE);
    exit;
}

function validarTareaIngresos(array $tarea): array {
    $panelesPermitidos = ['fuentes','freelancer','sin-intereses','con-intereses','por-hacer','estrategias','nuevas-formas'];
    $panel = (string)($tarea['panel'] ?? '');
    $clave = trim((string)($tarea['task_key'] ?? ''));
    $descripcion = trim((string)($tarea['descripcion'] ?? ''));
    if (!in_array($panel, $panelesPermitidos, true) || !preg_match('/^[a-zA-Z0-9_-]{1,120}$/', $clave) || $descripcion === '' || mb_strlen($descripcion) > 1200) {
        responderIngresos(['error'=>'Revisa la sección y la descripción de la tarea.'], 400);
    }
    return [$panel, $clave, $descripcion, !empty($tarea['completada']) ? 1 : 0, max(0, (int)($tarea['orden'] ?? 0))];
}

try {
    $conexion = new PDO(
        'mysql:host=127.0.0.1;dbname=administracion_personal;charset=utf8mb4',
        'root',
        '',
        [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]
    );

    $conexion->exec("CREATE TABLE IF NOT EXISTS ingresos_tareas (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        task_key VARCHAR(120) NOT NULL UNIQUE,
        panel_key VARCHAR(40) NOT NULL,
        descripcion TEXT NOT NULL,
        completada TINYINT(1) NOT NULL DEFAULT 0,
        orden INT UNSIGNED NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_ingresos_panel_orden (panel_key, orden, id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $conexion->exec("CREATE TABLE IF NOT EXISTS ingresos_tareas_estado (
        clave VARCHAR(40) NOT NULL PRIMARY KEY,
        inicializada TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

    $metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($metodo === 'GET') {
        $tareas = $conexion->query('SELECT task_key,panel_key,descripcion,completada,orden FROM ingresos_tareas ORDER BY panel_key,orden,id')->fetchAll();
        responderIngresos(['success'=>true,'tareas'=>$tareas]);
    }

    if ($metodo === 'POST' || $metodo === 'PUT') {
        $entrada = json_decode(file_get_contents('php://input'), true);
        if (!is_array($entrada)) responderIngresos(['error'=>'Datos inválidos.'],400);

        if ($metodo === 'POST' && ($entrada['accion'] ?? '') === 'inicializar') {
            $tareas = $entrada['tareas'] ?? null;
            if (!is_array($tareas) || count($tareas) > 1000) responderIngresos(['error'=>'No se recibió una lista inicial válida.'],400);
            $conexion->beginTransaction();
            try {
                $registrarInicio = $conexion->prepare("INSERT IGNORE INTO ingresos_tareas_estado (clave,inicializada) VALUES ('principal',1)");
                $registrarInicio->execute();
                if ($registrarInicio->rowCount() === 0) {
                    $conexion->commit();
                    responderIngresos(['success'=>true,'importadas'=>false]);
                }
                $cantidad = (int)$conexion->query('SELECT COUNT(*) FROM ingresos_tareas')->fetchColumn();
                if ($cantidad === 0) {
                    $insertar = $conexion->prepare('INSERT INTO ingresos_tareas (task_key,panel_key,descripcion,completada,orden) VALUES (?,?,?,?,?)');
                    foreach ($tareas as $tarea) {
                        if (!is_array($tarea)) continue;
                        [$panel,$clave,$descripcion,$completada,$orden] = validarTareaIngresos($tarea);
                        $insertar->execute([$clave,$panel,$descripcion,$completada,$orden]);
                    }
                }
                $conexion->commit();
            } catch (Throwable $error) {
                if ($conexion->inTransaction()) $conexion->rollBack();
                throw $error;
            }
            responderIngresos(['success'=>true,'importadas'=>true]);
        }

        if ($metodo === 'POST' && ($entrada['accion'] ?? '') === 'reordenar') {
            $panel = (string)($entrada['panel'] ?? '');
            $claves = $entrada['task_keys'] ?? null;
            if (!in_array($panel, ['fuentes','freelancer','sin-intereses','con-intereses','por-hacer','estrategias','nuevas-formas'], true) || !is_array($claves) || count($claves) > 1000) {
                responderIngresos(['error'=>'Panel u orden de tareas no válido.'], 400);
            }
            $claves = array_values($claves);
            foreach ($claves as $clave) {
                if (!is_string($clave) || !preg_match('/^[a-zA-Z0-9_-]{1,120}$/', $clave)) responderIngresos(['error'=>'La lista contiene una tarea no válida.'], 400);
            }
            if (count(array_unique($claves)) !== count($claves)) responderIngresos(['error'=>'La lista de tareas está duplicada.'], 400);
            $conexion->beginTransaction();
            try {
                $consulta = $conexion->prepare('SELECT task_key FROM ingresos_tareas WHERE panel_key=? ORDER BY orden,id FOR UPDATE');
                $consulta->execute([$panel]);
                $existentes = array_map('strval', $consulta->fetchAll(PDO::FETCH_COLUMN));
                if (count($existentes) !== count($claves) || array_diff($existentes, $claves) || array_diff($claves, $existentes)) {
                    $conexion->rollBack();
                    responderIngresos(['error'=>'No se pudo validar el orden del panel.'], 409);
                }
                $actualizarOrden = $conexion->prepare('UPDATE ingresos_tareas SET orden=? WHERE task_key=? AND panel_key=?');
                foreach ($claves as $orden=>$clave) $actualizarOrden->execute([$orden,$clave,$panel]);
                $conexion->commit();
            } catch (Throwable $error) {
                if ($conexion->inTransaction()) $conexion->rollBack();
                throw $error;
            }
            responderIngresos(['success'=>true,'panel'=>$panel]);
        }
        if ($metodo === 'POST') {
            [$panel,$clave,$descripcion,$completada,$orden] = validarTareaIngresos($entrada);
            $insertar = $conexion->prepare('INSERT INTO ingresos_tareas (task_key,panel_key,descripcion,completada,orden) VALUES (?,?,?,?,?)');
            $insertar->execute([$clave,$panel,$descripcion,$completada,$orden]);
            responderIngresos(['success'=>true,'task_key'=>$clave],201);
        }

        if ($metodo === 'PUT') {
            [$panel,$clave,$descripcion,$completada,$orden] = validarTareaIngresos($entrada);
            $actualizar = $conexion->prepare('UPDATE ingresos_tareas SET panel_key=?,descripcion=?,completada=?,orden=? WHERE task_key=?');
            $actualizar->execute([$panel,$descripcion,$completada,$orden,$clave]);
            $buscar = $conexion->prepare('SELECT task_key FROM ingresos_tareas WHERE task_key=?');
            $buscar->execute([$clave]);
            if (!$buscar->fetch()) responderIngresos(['error'=>'No se encontró la tarea.'],404);
            responderIngresos(['success'=>true,'task_key'=>$clave]);
        }
    }

    if ($metodo === 'DELETE') {
        $clave = trim((string)($_GET['task_key'] ?? ''));
        if (!preg_match('/^[a-zA-Z0-9_-]{1,120}$/', $clave)) responderIngresos(['error'=>'Tarea inválida.'],400);
        $eliminar = $conexion->prepare('DELETE FROM ingresos_tareas WHERE task_key=?');
        $eliminar->execute([$clave]);
        if (!$eliminar->rowCount()) responderIngresos(['error'=>'No se encontró la tarea.'],404);
        responderIngresos(['success'=>true,'task_key'=>$clave]);
    }

    responderIngresos(['error'=>'Método no permitido.'],405);
} catch (Throwable $error) {
    error_log($error->getMessage());
    responderIngresos(['error'=>'No se pudo guardar en la base de datos. Revisa la conexión MySQL y el registro de PHP.'],500);
}

