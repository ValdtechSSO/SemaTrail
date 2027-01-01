# De Studio a una aplicación NetWasm.UI

Abre una ficha en Contactos, cambia la instrucción y coloca el correo antes del nombre desde Studio. Comprueba el cambio con una sesión nueva y recupera la edición anterior. Repite el recorrido con Proyectos. Se usa texto, datos ficticios y un host local. No hacen falta modelos de voz, cuentas externas ni una base de datos para empezar.

## 1. Preparar una sola vez

Usa .NET SDK 11.0.1xx, ASP.NET Core Runtime 10 y 11, Bash, Git y un navegador. Conserva en tres carpetas independientes este ejemplo, el [kit SemaTrail.NetWasm de preview.3](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/tag/v0.1.0-preview.3) y la [edición portable de Studio preview.1](https://github.com/ValdtechSSO/SemaTrail.Studio/releases/tag/v0.1.0-preview.1). Verifica las huellas de las descargas antes de extraerlas. El ejemplo contiene fuentes, sin credenciales ni paquetes de controles.

Desde la carpeta del ejemplo, abre una terminal Bash. Si trabajas con el ZIP, comprueba también su inventario con `shasum -a 256 -c SHA256SUMS`.

```bash
KIT=/ruta/absoluta/al/kit
(cd "$KIT" && shasum -a 256 -c SHA256SUMS && bash get-controls.sh)
bash build-reference.sh "$KIT"
```

El kit obtiene los controles por separado. La compilación utiliza NetWasm.Sdk 0.18.1, NwUi.Browser 0.25.0 y Dnet.NetWasm 0.1.0-preview.1.local.hae34310915. Usa un directorio de salida nuevo si repites la compilación, pasándolo como segundo argumento. Guarda el estado en otro directorio privado, fuera de la raíz web.

## 2. Ejecutar y editar

En la primera terminal, inicia el host. Déjalo abierto durante todas las ediciones.

```bash
export TRAIL_APP=contacts
export TRAIL_STATE="$HOME/.local/share/sematrail-reference"
ASPNETCORE_URLS=http://127.0.0.1:5469 dotnet artifacts/reference/Reference.dll
```

Abre [Contactos](http://127.0.0.1:5469/live/?lang=es). Escribe «cómo creo un contacto». Hasta que pulses «Nuevo contacto», el formulario debe seguir cerrado. Pulsa el botón y comprueba que aparece la ficha y que se señala el nombre. No guardes datos. Deja otra pestaña conectada para comparar las sesiones.

En otra terminal, desde la edición portable, ejecuta `bash start.sh --empty`. Abre la dirección que imprime y entra como `editor` con su contraseña temporal. Usa una carpeta de datos nueva con `STUDIO_DATA` si ya tenías un proyecto con el mismo identificador. Los proyectos precargados de Studio muestran otras superficies.

1. Importa [contacts.json](StudioBridge/projects/contacts.json). En la sección de entrega elige **Solo texto** e identifica el valor que sigue a «Candidato». Será A.
2. En una tercera terminal Bash, desde esta carpeta, prepara A con los comandos siguientes. Introduce la contraseña en el indicador oculto. El host local se ejecuta sin ella.

```bash
export TRAIL_APP=contacts TRAIL_STATE="$HOME/.local/share/sematrail-reference"
export STUDIO_URL=http://127.0.0.1:5278 STUDIO_USER=editor
read -rsp 'Contraseña temporal de Studio ' STUDIO_PASSWORD && echo
export STUDIO_PASSWORD
bridge() { dotnet artifacts/reference/Reference.dll "$@"; }
read -rp 'ID de la edición A ' A
bridge stage "$A" && bridge select "$A"
```

3. En Studio cambia el texto del primer paso en los dos idiomas. Por ejemplo, «Abre la ficha con Nuevo contacto» y «Open the form with New contact». Mueve el correo por encima del nombre. Mantén la apertura al principio y el guardado al final. Elige otra vez **Solo texto**. Copia el identificador de B.

```bash
read -rp 'ID de la edición B ' B
bridge stage "$B" && bridge select "$B"
unset STUDIO_PASSWORD
```

4. Prueba la pregunta en una pestaña nueva. Después de pulsar «Nuevo contacto» debe señalarse el correo. La pestaña que ya estaba conectada conserva A. Comprueba también [la ruta inglesa](http://127.0.0.1:5469/live/?lang=en) con «how do I create a contact». En [modo lector](http://127.0.0.1:5469/live/?role=reader) el permiso sigue siendo obligatorio.
5. Cierra Studio. Reinicia el host con las mismas variables y verifica B. Para volver a A ejecuta `bridge select "$A"` y abre otra sesión. No hace falta recompilar ni reiniciar por cambios editoriales. Una recarga completa abre otro WebSocket. Un cambio de aplicación, configuración o credenciales del host requiere reinicio. Si cambian los controles, la versión o la revisión, actualiza las fuentes y recompila el contrato y el cliente.

Para **Proyectos**, repite el recorrido con `TRAIL_APP=projects` tanto en el host como en la terminal de gestión. Importa [projects.json](StudioBridge/projects/projects.json). Prueba «cómo creo un proyecto» y «how do I create a project». Mueve el código antes del nombre. Cada aplicación tiene su propio estado.

## 3. Activar y revertir en PostgreSQL

Usa el servidor de Studio con la base y los usuarios de prueba descritos en su [guía](https://github.com/ValdtechSSO/SemaTrail.Studio). Arranca `dotnet Studio.Server.dll` desde la carpeta portable con configuración propia, `Samples=false` y `ConnectionStrings__Studio` para una base de pruebas exclusiva. El arranque local `--empty` ignora deliberadamente esa configuración. Este recorrido usa el almacén de proyectos de Studio y su API bilingüe de ejecución. No requiere acceso SQL desde el host ni configurar el catálogo técnico central.

1. Ejecuta `bridge contract` para cada aplicación antes de arrancar Studio. Incorpora las tres entradas que imprime por aplicación al entorno del proceso de Studio. Las claves de idioma llevan guion. Usa el gestor de configuración o `env` para pasarlas. Define la misma organización mediante `TRAIL_TENANT` en la gestión y el host. El ejemplo usa `demo`. En Studio configura un usuario de administración para importar y otro con rol `adapter` limitado a las aplicaciones de prueba. Usa HTTPS fuera del equipo local.
2. Importa las fuentes. Para cada candidata ejecuta `bridge stage "$ID"` con una cuenta que pueda leer y exportar. El comando descarga el ZIP de entrega desde Studio. Comprueba el perfil autenticado, la revisión, las huellas, la superficie, los dos idiomas y la estructura de las tareas. Guarda los mapas aceptados en el directorio privado compartido por los dos procesos del ejemplo.
3. En la instancia de prueba usa `bridge select "$ID"` con `TRAIL_SHARED` sin definir. Abre otra sesión y comprueba la guía en ambos idiomas. Solo después, en la terminal de gestión, cambia `STUDIO_USER` y `STUDIO_PASSWORD` a los de la cuenta adaptadora y ejecuta `bridge verify "$ID"`. Se envían las huellas reales de la edición seleccionada. Actualiza Studio y pulsa **Activar**. La verificación técnica no sustituye la comprobación visual.
4. Inicia el segundo host con las mismas variables de aplicación y estado, la URL de Studio y solo la credencial adaptadora. Usa otro puerto.

```bash
TRAIL_SHARED=1 ASPNETCORE_URLS=http://127.0.0.1:5470 dotnet artifacts/reference/Reference.dll
```

5. Abre [el host compartido](http://127.0.0.1:5470/live/). Con A activa, prepara B en el host de prueba. B queda aislada hasta activarla. Tras la activación abre otra pestaña y compara. Pulsa **Revertir** en Studio y abre una tercera sesión. Debes observar A, B y A respectivamente. Conserva las ediciones probadas para poder revertir y arrancar sin conexión. Cada instancia necesita su copia preparada antes de activar.

## Qué conservar

- **Fuentes editables.** Conserva el paquete de fuentes exportado por Studio con `languages`, `surface` y `guide`. Usa esas fuentes para volver a editar. Los JSON de esta carpeta se integran como recursos del host y definen el contrato inicial de la demo web y de la aplicación de referencia.
- **Entrega.** Los mapas compilados, controles y catálogos sirven para ejecutar y verificar una edición. No reconstruyen el proyecto. El ZIP de entrega carece de organización. Por eso se obtiene desde el perfil autenticado en Studio y se vincula al directorio privado del host. Restringe su escritura a los operadores. Las huellas detectan incompatibilidades y daños accidentales. No autentican a quien pueda escribir directamente en ese directorio.
- **Sesiones.** El host resuelve una edición al abrir el canal. En modo compartido consulta la publicación activa de Studio y comprueba su correspondencia con una edición preparada. Si falla conserva la última válida o, en el primer arranque, la guía integrada. Consulta el motivo y la corrección en la consola del host. Un cambio de política, control u orden no admitido exige corregir la candidata. Las autorizaciones del ejemplo son ficticias. En una aplicación real deriva organización y permisos de la identidad autenticada en el servidor.

## Pruebas automatizadas

Con Node, Playwright y Chromium instalados, ejecuta desde esta carpeta las órdenes siguientes. Si Playwright está en otro directorio indica su ruta con `PLAYWRIGHT_PATH`. La segunda prueba requiere Docker con la imagen local `postgres:17-alpine`. Usa un contenedor temporal en loopback sin montar datos del equipo.

```bash
node tests/bridge.cjs "$PWD/artifacts/reference" /ruta/a/Studio-portable
node tests/bridge.cjs "$PWD/artifacts/reference" /ruta/a/Studio-portable --postgres
```

El ensayo maneja el editor mediante la API de Studio y la aplicación mediante Chromium. Verifica los dos idiomas, los permisos, el orden, la reversión, las sesiones antiguas, las entregas incompatibles y el reinicio sin Studio. No necesita micrófono.
