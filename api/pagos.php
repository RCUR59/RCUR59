<?php // Indica que el archivo contiene código PHP.
declare(strict_types=1); // Activa la comprobación estricta de tipos.

header('Content-Type: application/json; charset=utf-8'); // Indica que la respuesta será JSON codificado en UTF-8.
header('Cache-Control: no-store'); // Evita que el navegador o intermediarios almacenen la respuesta.

function responder(array $datos, int $estado = 200): never { // Define una función para enviar respuestas JSON y terminar la ejecución.
    http_response_code($estado); // Establece el código HTTP de la respuesta.
    echo json_encode($datos, JSON_UNESCAPED_UNICODE); // Convierte los datos a JSON y los envía sin escapar caracteres Unicode.
    exit; // Finaliza inmediatamente el script.
} // Cierra la función responder.

try { // Inicia un bloque para capturar posibles errores.
    $conexion = new PDO( // Crea una conexión con la base de datos mediante PDO.
        'mysql:host=127.0.0.1;dbname=administracion_personal;charset=utf8mb4', // Define el motor, servidor, base de datos y codificación.
        'root', // Especifica el usuario de MySQL.
        '', // Especifica la contraseña de MySQL, que está vacía.
        [ // Inicia las opciones de configuración de PDO.
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, // Hace que PDO lance excepciones cuando ocurre un error.
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC // Devuelve cada fila como un arreglo asociativo.
        ] // Cierra las opciones de configuración.
    ); // Finaliza la creación de la conexión.

    // Guarda altas, cambios y bajas de pagos programados aparte de los pagos históricos.
    $conexion->exec("CREATE TABLE IF NOT EXISTS pagos_programados (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        payment_key VARCHAR(80) NOT NULL UNIQUE,
        concepto VARCHAR(180) NOT NULL,
        dia TINYINT UNSIGNED NOT NULL,
        monto DECIMAL(12,2) NOT NULL,
        url VARCHAR(2048) NULL,
        personalizado TINYINT(1) NOT NULL DEFAULT 0,
        eliminado TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

    $metodoHttp = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($metodoHttp === 'GET' && ($_GET['accion'] ?? '') === 'programados') {
        $registros = $conexion->query('SELECT payment_key, concepto, dia, monto, url, personalizado, eliminado FROM pagos_programados ORDER BY id')->fetchAll();
        responder(['success' => true, 'pagos' => $registros]);
    }

    if ($metodoHttp === 'POST' || $metodoHttp === 'PUT') {
        $entrada = json_decode(file_get_contents('php://input'), true);
        if (!is_array($entrada)) responder(['error' => 'Datos inválidos.'], 400);

        if (($entrada['accion'] ?? '') === 'guardar_programado') {
            $clave = trim((string)($entrada['payment_key'] ?? ''));
            $concepto = trim((string)($entrada['concepto'] ?? ''));
            $dia = filter_var($entrada['dia'] ?? null, FILTER_VALIDATE_INT);
            $monto = $entrada['monto'] ?? null;
            $url = trim((string)($entrada['url'] ?? ''));
            if (!preg_match('/^(base-\d+|custom-[a-zA-Z0-9-]+)$/', $clave) || $concepto === '' || strlen($concepto) > 180 || !$dia || $dia < 1 || $dia > 31 || !is_numeric($monto) || (float)$monto <= 0) {
                responder(['error' => 'Revisa el concepto, el día y el importe.'], 400);
            }
            if ($url !== '' && (!filter_var($url, FILTER_VALIDATE_URL) || !in_array(strtolower((string)parse_url($url, PHP_URL_SCHEME)), ['http', 'https'], true))) {
                responder(['error' => 'El enlace debe empezar con http:// o https://.'], 400);
            }
            $personalizado = str_starts_with($clave, 'custom-') ? 1 : 0;
            $guardar = $conexion->prepare("INSERT INTO pagos_programados (payment_key, concepto, dia, monto, url, personalizado, eliminado)
                VALUES (:clave, :concepto, :dia, :monto, :url, :personalizado, 0)
                ON DUPLICATE KEY UPDATE concepto=VALUES(concepto), dia=VALUES(dia), monto=VALUES(monto), url=VALUES(url), personalizado=VALUES(personalizado), eliminado=0");
            $guardar->execute(['clave'=>$clave, 'concepto'=>$concepto, 'dia'=>$dia, 'monto'=>$monto, 'url'=>$url ?: null, 'personalizado'=>$personalizado]);
            responder(['success'=>true, 'payment_key'=>$clave]);
        }

        if (($entrada['accion'] ?? '') === 'quitar_programado') {
            $clave = trim((string)($entrada['payment_key'] ?? ''));
            if (!preg_match('/^(base-\d+|custom-[a-zA-Z0-9-]+)$/', $clave)) responder(['error'=>'Pago programado inválido.'], 400);
            $personalizado = str_starts_with($clave, 'custom-') ? 1 : 0;
            // Si se quita un pago base por primera vez, guarda una marca para ocultarlo sin tocar su definición original.
            $quitar = $conexion->prepare("INSERT INTO pagos_programados (payment_key, concepto, dia, monto, personalizado, eliminado)
                VALUES (?, 'Pago base', 1, 0, ?, 1)
                ON DUPLICATE KEY UPDATE eliminado=1");
            $quitar->execute([$clave, $personalizado]);
            responder(['success'=>true, 'payment_key'=>$clave]);
        }

        if ($metodoHttp === 'PUT' && ($entrada['accion'] ?? '') === 'editar_realizado') {
            $idPago=(int)($entrada['id']??0);$concepto=trim((string)($entrada['concepto']??''));$monto=$entrada['monto']??null;$fecha=$entrada['fecha_pago']??'';
            if($idPago<1||$concepto===''||!is_numeric($monto)||(float)$monto<=0) responder(['error'=>'Concepto e importe válido son obligatorios.'],400);
            $fechaObj=DateTime::createFromFormat('!Y-m-d',(string)$fecha);if(!$fechaObj||$fechaObj->format('Y-m-d')!==$fecha)responder(['error'=>'Fecha de pago inválida.'],400);
            $exists=$conexion->prepare('SELECT id FROM pagos_realizados WHERE id=?');$exists->execute([$idPago]);if(!$exists->fetch())responder(['error'=>'No se encontró ese pago.'],404);
            $actualizar=$conexion->prepare('UPDATE pagos_realizados SET concepto=?,monto=?,fecha_pago=?,metodo_pago=?,referencia=?,observacion=? WHERE id=?');
            $actualizar->execute([$concepto,$monto,$fecha,$entrada['metodo_pago']?:null,trim((string)($entrada['referencia']??''))?:null,trim((string)($entrada['observacion']??''))?:null,$idPago]);
            responder(['success'=>true,'id'=>$idPago]);
        }

        if ($metodoHttp === 'PUT') responder(['error'=>'Acción no permitida.'], 400);
    }

    if ($metodoHttp === 'DELETE') {
        $idPago=(int)($_GET['id']??0);
        if($idPago<1)responder(['error'=>'Pago inválido.'],400);
        $quitar=$conexion->prepare('DELETE FROM pagos_realizados WHERE id=?');$quitar->execute([$idPago]);
        if(!$quitar->rowCount())responder(['error'=>'No se encontró ese pago.'],404);
        responder(['success'=>true,'id'=>$idPago]);
    }

    // Consultar los pagos de un mes.
    if ($metodoHttp === 'GET') { // Comprueba si la petición HTTP utiliza el método GET.
        $mes = $_GET['mes'] ?? date('Y-m'); // Obtiene el mes solicitado o utiliza el mes actual por defecto.

        if (!preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $mes)) { // Verifica que el mes tenga el formato YYYY-MM válido.
            responder(['error' => 'Mes inválido.'], 400); // Devuelve un error 400 si el mes no es válido.
        } // Termina la validación del mes.

        $consulta = $conexion->prepare( // Prepara una consulta SQL segura con parámetros.
            "SELECT * FROM pagos_realizados
             WHERE fecha_pago >= :inicio
             AND fecha_pago < DATE_ADD(:inicio, INTERVAL 1 MONTH)
             ORDER BY fecha_pago DESC, id DESC" // Selecciona los pagos del mes y los ordena del más reciente al más antiguo.
        ); // Finaliza la preparación de la consulta.

        $consulta->execute(['inicio' => $mes . '-01']); // Ejecuta la consulta usando el primer día del mes como inicio.

        responder(['success' => true, 'pagos' => $consulta->fetchAll()]); // Devuelve todos los pagos encontrados en formato JSON.
    } // Termina el bloque que atiende peticiones GET.

    // Registrar un nuevo pago.
    if ($metodoHttp === 'POST') { // Comprueba si la petición HTTP utiliza el método POST.
        $datos = $entrada ?? json_decode(file_get_contents('php://input'), true); // Lee el cuerpo de la petición y lo convierte desde JSON a un arreglo.

        if (!is_array($datos)) { // Comprueba que los datos recibidos sean un arreglo válido.
            responder(['error' => 'Datos inválidos.'], 400); // Devuelve un error 400 si el JSON no es válido.
        } // Termina la validación de los datos.

        $concepto = trim($datos['concepto'] ?? ''); // Obtiene el concepto y elimina espacios al principio y al final.
        $monto = $datos['monto'] ?? null; // Obtiene el importe del pago o asigna null si falta.
        $fecha = $datos['fecha_pago'] ?? ''; // Obtiene la fecha del pago o una cadena vacía si falta.
        $metodo = trim($datos['metodo_pago'] ?? ''); // Obtiene el método de pago sin espacios sobrantes.
        $referencia = trim($datos['referencia'] ?? ''); // Obtiene la referencia sin espacios sobrantes.
        $observacion = trim($datos['observacion'] ?? ''); // Obtiene la observación sin espacios sobrantes.

        if ($concepto === '' || !is_numeric($monto) || (float)$monto <= 0) { // Comprueba que exista un concepto y que el importe sea numérico y positivo.
            responder(['error' => 'Concepto e importe válido son obligatorios.'], 400); // Devuelve un error si los datos obligatorios son incorrectos.
        } // Termina la validación del concepto y el importe.

        $fechaObj = DateTime::createFromFormat('!Y-m-d', $fecha); // Intenta convertir la fecha al formato año-mes-día.

        if (!$fechaObj || $fechaObj->format('Y-m-d') !== $fecha) { // Comprueba que la fecha exista y coincida exactamente con el formato esperado.
            responder(['error' => 'Fecha de pago inválida.'], 400); // Devuelve un error si la fecha no es válida.
        } // Termina la validación de la fecha.

        $consulta = $conexion->prepare( // Prepara la sentencia SQL para insertar el pago.
            "INSERT INTO pagos_realizados
            (concepto, monto, fecha_pago, metodo_pago, referencia, observacion)
            VALUES
            (:concepto, :monto, :fecha, :metodo, :referencia, :observacion)" // Define las columnas y los parámetros que se insertarán.
        ); // Finaliza la preparación de la inserción.

        $consulta->execute([ // Ejecuta la inserción con los valores recibidos.
            'concepto' => $concepto, // Asigna el concepto al parámetro correspondiente.
            'monto' => $monto, // Asigna el importe al parámetro correspondiente.
            'fecha' => $fecha, // Asigna la fecha al parámetro correspondiente.
            'metodo' => $metodo ?: null, // Guarda el método o null si está vacío.
            'referencia' => $referencia ?: null, // Guarda la referencia o null si está vacía.
            'observacion' => $observacion ?: null // Guarda la observación o null si está vacía.
        ]); // Finaliza la ejecución de la inserción.

        responder([ // Envía la respuesta de operación exitosa.
            'success' => true, // Indica que el pago se registró correctamente.
            'message' => 'Pago registrado correctamente.', // Incluye un mensaje informativo.
            'id' => $conexion->lastInsertId() // Devuelve el identificador generado para el nuevo pago.
        ], 201); // Responde con el código HTTP 201, que indica creación exitosa.
    } // Termina el bloque que atiende peticiones POST.

    responder(['error' => 'Método no permitido.'], 405); // Devuelve un error si se utiliza otro método HTTP.

} catch (Throwable $e) { // Captura cualquier excepción o error producido durante la ejecución.
    error_log($e->getMessage()); // Escribe el detalle técnico del error en el registro de PHP.
    responder(['error' => 'No se pudo procesar la operación. Revisa el registro de errores de PHP.'], 500); // Devuelve un error interno sin mostrar detalles sensibles.
} // Termina el bloque de manejo de errores.
