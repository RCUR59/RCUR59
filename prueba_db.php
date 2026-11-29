
<!-- Indica que el archivo contiene código PHP y habilita el procesamiento de sus instrucciones. -->
<?php
// Define la dirección del servidor de MySQL que alojará la base de datos.
$host = "127.0.0.1";
// Especifica el nombre de la base de datos a la que se intentará conectar.
$database = "administracion_personal";
// Establece el usuario autorizado para acceder a la base de datos.
$user = "root";
// Guarda la contraseña del usuario; está vacía porque esta configuración no usa contraseña.
$password = "";

// Inicia un bloque protegido para manejar posibles errores durante la conexión o consulta.
try {
    // Crea un objeto PDO con el controlador de MySQL y pasa el host, la base y el conjunto de caracteres.
    $conexion = new PDO(
        // Construye el DSN con la dirección, la base de datos seleccionada y la codificación UTF-8.
        "mysql:host=$host;dbname=$database;charset=utf8mb4",
        // Proporciona el nombre del usuario de MySQL al constructor PDO.
        $user,
        // Proporciona la contraseña del usuario al constructor PDO.
        $password
    );

    // Configura el objeto PDO para informar los problemas mediante excepciones.
    $conexion->setAttribute(
        // Selecciona el atributo que controla el modo de manejo de errores.
        PDO::ATTR_ERRMODE,
        // Indica que cualquier error generará una excepción PDOException.
        PDO::ERRMODE_EXCEPTION
    );

    // Inserta en la respuesta HTML un encabezado que confirma una conexión exitosa.
    echo "<h1>¡Conexión exitosa!</h1>";
    // Inserta un párrafo con el nombre de la base de datos actualmente utilizada.
    echo "<p>Base de datos: " . $database . "</p>";

    // Ejecuta la consulta SQL y conserva el objeto de resultados en la variable consulta.
    $consulta = $conexion->query(
        // Cuenta la cantidad total de registros existentes en la tabla pagos_realizados.
        "SELECT COUNT(*) FROM pagos_realizados"
    );

    // Obtiene el primer valor devuelto por la consulta y lo muestra dentro de un párrafo HTML.
    echo "<p>Registros de pagos: " . $consulta->fetchColumn() . "</p>";

// Si ocurre una excepción en el bloque try, ejecuta este manejador de errores.
} catch (PDOException $e) {
    // Muestra un encabezado HTML indicando que falló la conexión o la consulta.
    echo "<h1>Error de conexión</h1>";
    // Escapa el mensaje técnico para evitar interpretar caracteres HTML y lo muestra al usuario.
    echo "<p>" . htmlspecialchars($e->getMessage()) . "</p>";
}
// Indica el final del bloque de código PHP.
?>
