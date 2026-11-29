<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function respond(array $data, int $status = 200): never {
  http_response_code($status);
  echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}

function unpackProjectNotes(?string $value): array {
  $marker = '@@UTEST_PROJECT_META_V1@@';
  if (is_string($value) && str_starts_with($value, $marker)) {
    $meta = json_decode(substr($value, strlen($marker)), true);
    if (is_array($meta)) {
      return [
        'notes' => (string)($meta['notes'] ?? ''),
        'links' => is_array($meta['links'] ?? null) ? $meta['links'] : [],
      ];
    }
  }
  return ['notes' => $value ?? '', 'links' => []];
}

function packProjectNotes(string $notes, array $links): string {
  if (!$links) return $notes;
  return '@@UTEST_PROJECT_META_V1@@' . json_encode(
    ['notes' => $notes, 'links' => array_values($links)],
    JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
  );
}

$pdo = null;

try {
  $file = 'C:/xampp/private/administracion-db.php';
  if (!is_file($file)) {
    throw new RuntimeException('Falta C:/xampp/private/administracion-db.php.');
  }

  $cfg = require $file;
  if (!is_array($cfg) || empty($cfg['password']) || $cfg['password'] === 'PON_AQUI_TU_CONTRASENA') {
    throw new RuntimeException('Completa la contraseña en C:/xampp/private/administracion-db.php.');
  }

  $pdo = new PDO(
    'mysql:host=' . ($cfg['host'] ?? '127.0.0.1') . ';dbname=' . ($cfg['database'] ?? 'administracion_personal') . ';charset=utf8mb4',
    $cfg['username'] ?? 'administracion_app',
    $cfg['password'],
    [
      PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
      PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]
  );

  $pdo->exec("UPDATE utest_tasks SET task_type = 'recurring' WHERE task_type IN ('common', 'fixed')");

  function projectData(PDO $pdo, int $id): ?array {
    $q = $pdo->prepare('SELECT * FROM utest_projects WHERE id = ?');
    $q->execute([$id]);
    $p = $q->fetch();
    if (!$p) return null;

    $qt = $pdo->prepare('SELECT id, task_type, task_description, is_completed FROM utest_tasks WHERE project_id = ? ORDER BY task_type, sort_order, id');
    $qt->execute([$id]);

    $p['commonTasks'] = [];
    $p['uniqueTasks'] = [];

    foreach ($qt->fetchAll() as $t) {
      $item = [
        'id'   => (int)$t['id'],
        'text' => (string)$t['task_description'],
        'done' => (bool)$t['is_completed'],
        'recurrence' => in_array($t['task_type'], ['common', 'fixed', 'recurring'], true) ? 'cyclic' : 'once',
      ];
      if (in_array($t['task_type'], ['common', 'fixed', 'recurring'], true)) {
        $p['commonTasks'][] = $item;
      } else {
        $p['uniqueTasks'][] = $item;
      }
    }

    $meta = unpackProjectNotes($p['notes'] ?? '');
    $p['notes']  = $meta['notes'];
    $p['links']  = $meta['links'];
    $p['id']     = (int)$p['id'];
    $p['name']   = (string)$p['project_name'];
    $p['cycle']  = (string)($p['cycle_name'] ?? '');
    $p['url']    = (string)($p['project_url'] ?? '');
    $p['device'] = (string)($p['device'] ?? '');
    $p['locale'] = (string)($p['language_locale'] ?? '');
    $p['deadline'] = (string)($p['deadline'] ?? '');

    return $p;
  }

  function listProjects(PDO $pdo): array {
    $ids = $pdo->query('SELECT id FROM utest_projects ORDER BY id')->fetchAll(PDO::FETCH_COLUMN);
    $out = [];
    foreach ($ids as $i) {
      $p = projectData($pdo, (int)$i);
      if ($p) $out[] = $p;
    }
    return $out;
  }

  $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

  if ($method === 'GET') {
    $id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);
    if ($id) {
      $p = projectData($pdo, (int)$id);
      if (!$p) respond(['error' => 'Proyecto no encontrado.'], 404);
      respond(['project' => $p]);
    }
    respond(['projects' => listProjects($pdo)]);
  }

  if ($method !== 'POST') {
    respond(['error' => 'Método no permitido.'], 405);
  }

  $rawBody = file_get_contents('php://input');
  $b = json_decode($rawBody ?: '', true);
  if (!is_array($b)) {
    respond(['error' => 'JSON no válido.'], 400);
  }

  $action = (string)($b['action'] ?? '');

  if ($action === 'sync') {
    $syncFlag = 'C:/xampp/private/utest-sync-complete.flag';
    if (!is_file($syncFlag)) {
      $pdo->beginTransaction();

      $fp = $pdo->prepare('SELECT * FROM utest_projects WHERE LOWER(project_name) = LOWER(?) LIMIT 1');
      $ip = $pdo->prepare('INSERT INTO utest_projects(project_name, cycle_name, project_url, device, language_locale, deadline, notes) VALUES(?,?,?,?,?,?,?)');
      $ft = $pdo->prepare('SELECT id, is_completed FROM utest_tasks WHERE project_id = ? AND task_type = ? AND task_description = ? LIMIT 1');
      $it = $pdo->prepare('INSERT INTO utest_tasks(project_id, task_type, task_description, is_completed, sort_order) VALUES(?,?,?,?,?)');
      $markDone = $pdo->prepare('UPDATE utest_tasks SET is_completed = 1 WHERE id = ?');

      foreach (($b['projects'] ?? []) as $s) {
        if (!is_array($s)) continue;
        $pname = trim((string)($s['name'] ?? ''));
        if ($pname === '') continue;

        $fp->execute([$pname]);
        $old = $fp->fetch();
        $date = (($s['deadline'] ?? '') !== '') ? (string)$s['deadline'] : null;

        if (!$old) {
          $ip->execute([
            $pname,
            ($s['cycle'] ?? '') !== '' ? (string)$s['cycle'] : null,
            ($s['url'] ?? '') !== '' ? (string)$s['url'] : null,
            ($s['device'] ?? '') !== '' ? (string)$s['device'] : null,
            ($s['locale'] ?? '') !== '' ? (string)$s['locale'] : null,
            $date,
            ($s['notes'] ?? '') !== '' ? (string)$s['notes'] : null,
          ]);
          $pid = (int)$pdo->lastInsertId();
        } else {
          $pid = (int)$old['id'];
          $v = [
            'cycle_name'      => (string)($s['cycle'] ?? ''),
            'project_url'     => (string)($s['url'] ?? ''),
            'device'          => (string)($s['device'] ?? ''),
            'language_locale' => (string)($s['locale'] ?? ''),
            'deadline'        => $date ?? '',
            'notes'           => (string)($s['notes'] ?? ''),
          ];
          $sets = [];
          $params = [];
          foreach ($v as $k => $value) {
            if (($old[$k] ?? '') === '' && $value !== '') {
              $sets[] = "$k = ?";
              $params[] = $value;
            }
          }
          if ($sets) {
            $q = $pdo->prepare('UPDATE utest_projects SET ' . implode(', ', $sets) . ' WHERE id = ?');
            $q->execute([...$params, $pid]);
          }
        }

        foreach (['commonTasks' => 'recurring', 'uniqueTasks' => 'specific'] as $key => $type) {
          foreach (($s[$key] ?? []) as $n => $t) {
            if (!is_array($t)) continue;
            $txt = trim((string)($t['text'] ?? ''));
            if ($txt === '') continue;
            $ft->execute([$pid, $type, $txt]);
            $known = $ft->fetch();
            if (!$known) {
              $it->execute([$pid, $type, $txt, !empty($t['done']) ? 1 : 0, (int)$n]);
            } elseif (!empty($t['done']) && !(int)$known['is_completed']) {
              $markDone->execute([(int)$known['id']]);
            }
          }
        }
      }

      $pdo->commit();
      if (file_put_contents($syncFlag, 'Imported once on ' . date(DATE_ATOM)) === false) {
        throw new RuntimeException('No se pudo marcar la importación inicial como completada.');
      }
    }

    respond(['projects' => listProjects($pdo), 'synced' => true]);
  }

  if ($action === 'saveProject') {
    $id = (int)($b['id'] ?? 0);
    $name = trim((string)($b['name'] ?? ''));
    if ($name === '') {
      respond(['error' => 'El nombre es obligatorio.'], 422);
    }

    $links = is_array($b['links'] ?? null) ? $b['links'] : [];
    $existingNotes = '';

    if ($id > 0) {
      $q = $pdo->prepare('SELECT notes FROM utest_projects WHERE id = ?');
      $q->execute([$id]);
      $row = $q->fetch();
      if (!$row) {
        respond(['error' => 'Proyecto no encontrado.'], 404);
      }
      $unpacked = unpackProjectNotes($row['notes'] ?? '');
      if (!array_key_exists('links', $b)) {
        $links = $unpacked['links'];
      }
      $existingNotes = $unpacked['notes'];
    }

    $notesInput = array_key_exists('notes', $b) ? (string)$b['notes'] : $existingNotes;
    $notesPacked = packProjectNotes($notesInput, $links);

    $params = [
      $name,
      (($b['cycle'] ?? '') !== '') ? (string)$b['cycle'] : null,
      (($b['url'] ?? '') !== '') ? (string)$b['url'] : null,
      (($b['device'] ?? '') !== '') ? (string)$b['device'] : null,
      (($b['locale'] ?? '') !== '') ? (string)$b['locale'] : null,
      (($b['deadline'] ?? '') !== '') ? (string)$b['deadline'] : null,
      $notesPacked,
    ];

    if ($id > 0) {
      $q = $pdo->prepare('UPDATE utest_projects SET project_name = ?, cycle_name = ?, project_url = ?, device = ?, language_locale = ?, deadline = ?, notes = ? WHERE id = ?');
      $q->execute([...$params, $id]);
    } else {
      $q = $pdo->prepare('INSERT INTO utest_projects(project_name, cycle_name, project_url, device, language_locale, deadline, notes) VALUES(?,?,?,?,?,?,?)');
      $q->execute($params);
      $id = (int)$pdo->lastInsertId();

      // Crear tareas comunes por defecto si se envían o usar las estándar
      $defaultCommon = is_array($b['commonTasks'] ?? null) && $b['commonTasks']
        ? $b['commonTasks']
        : [
            'Revisar instrucciones y criterios de aceptación',
            'Confirmar el alcance y la fecha límite',
            'Preparar dispositivo y entorno de prueba',
            'Registrar resultados y evidencias solicitadas',
          ];

      $it = $pdo->prepare('INSERT INTO utest_tasks(project_id, task_type, task_description, is_completed, sort_order) VALUES(?,?,?,?,?)');
      foreach ($defaultCommon as $idx => $item) {
        $txt = is_array($item) ? trim((string)($item['text'] ?? '')) : trim((string)$item);
        if ($txt !== '') {
          $it->execute([$id, 'recurring', $txt, 0, (int)$idx]);
        }
      }
    }

    respond(['project' => projectData($pdo, $id)]);
  }

  if ($action === 'saveLinks') {
    $id = (int)($b['id'] ?? 0);
    $incoming = $b['links'] ?? null;
    if ($id <= 0 || !is_array($incoming) || count($incoming) > 100) {
      respond(['error' => 'La lista de enlaces no es válida.'], 422);
    }

    $q = $pdo->prepare('SELECT notes FROM utest_projects WHERE id = ?');
    $q->execute([$id]);
    $raw = $q->fetchColumn();
    if ($raw === false) {
      respond(['error' => 'Proyecto no encontrado.'], 404);
    }

    $meta = unpackProjectNotes((string)$raw);
    $links = [];

    foreach ($incoming as $link) {
      if (!is_array($link)) continue;
      $title = trim((string)($link['title'] ?? ''));
      $href = trim((string)($link['url'] ?? ''));
      $type = (($link['type'] ?? 'web') === 'file') ? 'file' : 'web';

      if ($title === '' || $href === '' || strlen($title) > 160 || strlen($href) > 4096) {
        respond(['error' => 'Cada enlace necesita un título y una dirección válidos.'], 422);
      }

      $scheme = strtolower((string)parse_url($href, PHP_URL_SCHEME));
      if ($type === 'web' && !in_array($scheme, ['http', 'https'], true)) {
        respond(['error' => 'Los enlaces web deben empezar con http:// o https://.'], 422);
      }
      if ($type === 'file' && $scheme !== 'file') {
        respond(['error' => 'Las rutas locales deben usar una dirección file:/// válida.'], 422);
      }

      $links[] = [
        'id'    => trim((string)($link['id'] ?? '')) ?: bin2hex(random_bytes(8)),
        'title' => $title,
        'url'   => $href,
        'type'  => $type,
      ];
    }

    $q = $pdo->prepare('UPDATE utest_projects SET notes = ? WHERE id = ?');
    $q->execute([packProjectNotes($meta['notes'], $links), $id]);

    respond(['project' => projectData($pdo, $id)]);
  }

  if ($action === 'resetRecurringTasks') {
    $pid = (int)($b['projectId'] ?? 0);
    if ($pid <= 0) respond(['error' => 'Proyecto inválido.'], 422);
    $check = $pdo->prepare('SELECT id FROM utest_projects WHERE id = ?');
    $check->execute([$pid]);
    if (!$check->fetch()) respond(['error' => 'Proyecto no encontrado.'], 404);
    $reset = $pdo->prepare("UPDATE utest_tasks SET is_completed = 0 WHERE project_id = ? AND task_type = 'recurring'");
    $reset->execute([$pid]);
    respond(['ok' => true, 'reset' => $reset->rowCount()]);
  }

  if ($action === 'saveTask') {
    $pid = (int)($b['projectId'] ?? 0);
    $txt = trim((string)($b['text'] ?? ''));
    if ($pid <= 0 || $txt === '') {
      respond(['error' => 'Faltan datos de la tarea.'], 422);
    }

    $doneInt = !empty($b['done']) ? 1 : 0;
    $tid = (int)($b['id'] ?? 0);

    if ($tid > 0) {
      $q = $pdo->prepare('UPDATE utest_tasks SET task_description = ?, is_completed = ? WHERE id = ? AND project_id = ?');
      $q->execute([$txt, $doneInt, $tid, $pid]);
      if ($q->rowCount() === 0) {
        // Puede ser que no haya cambiado nada o que no exista; comprobamos existencia
        $chk = $pdo->prepare('SELECT id FROM utest_tasks WHERE id = ? AND project_id = ?');
        $chk->execute([$tid, $pid]);
        if (!$chk->fetch()) {
          respond(['error' => 'Tarea no encontrada.'], 404);
        }
      }
    } else {
      $type = in_array(($b['type'] ?? 'specific'), ['common', 'fixed', 'recurring'], true) ? 'recurring' : 'specific';
      $q = $pdo->prepare('INSERT INTO utest_tasks(project_id, task_type, task_description, is_completed, sort_order) VALUES(?,?,?,?,?)');
      $q->execute([$pid, $type, $txt, $doneInt, (int)($b['sortOrder'] ?? 0)]);
      $tid = (int)$pdo->lastInsertId();
    }

    respond(['task' => ['id' => $tid, 'text' => $txt, 'done' => (bool)$doneInt]]);
  }

  if ($action === 'deleteTask') {
    $q = $pdo->prepare('DELETE FROM utest_tasks WHERE id = ? AND project_id = ?');
    $q->execute([(int)($b['id'] ?? 0), (int)($b['projectId'] ?? 0)]);
    respond(['ok' => true]);
  }

  if ($action === 'deleteProject') {
    $q = $pdo->prepare('DELETE FROM utest_projects WHERE id = ?');
    $q->execute([(int)($b['id'] ?? 0)]);
    respond(['ok' => true]);
  }

  respond(['error' => 'Acción desconocida.'], 400);

} catch (Throwable $e) {
  if ($pdo instanceof PDO && $pdo->inTransaction()) {
    $pdo->rollBack();
  }
  error_log('uTest DB: ' . $e->getMessage());

  if ($e instanceof PDOException) {
    $msg = $pdo === null
      ? 'No se pudo conectar con MySQL. Revisa que MySQL esté iniciado, la base de datos exista y la contraseña privada sea correcta.'
      : 'Error en la consulta a la base de datos: ' . $e->getMessage();
    respond(['error' => $msg], 500);
  }

  respond(['error' => $e->getMessage()], 500);
}