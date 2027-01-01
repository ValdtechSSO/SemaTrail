# Contactos · SemaTrail 0.7.0 · NetWasm.UI

[Probar en vivo](https://sematrail.com/live/?lang=es) · [Integrar en mi app](https://sematrail.com/es/implementations) · [Editar con Studio](https://sematrail.com/es/implementations#studio) · [Contribuir](https://sematrail.com/es/community)

[Código de Contactos](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/README.es.md) · [Kit NetWasm 0.1.0-preview.4](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/download/v0.1.0-preview.4/SemaTrail.NetWasm-0.1.0-preview.4.zip) · [Studio 0.1.0-preview.1](https://github.com/ValdtechSSO/SemaTrail.Studio/releases/download/v0.1.0-preview.1/SemaTrail.Studio-portable-0.1.0-preview.1.zip)

[English](README.md)

Usa un directorio nuevo, Bash, Git, curl, unzip, shasum, .NET SDK 11.0.1xx y ASP.NET Core Runtime 10. Ejecuta estos comandos desde el ejemplo descomprimido. La primera compilación descarga dependencias públicas desde GitHub y NuGet.org. Los controles Dnet se compilan por separado bajo su propia licencia. Para el ZIP de fuentes ejecuta `shasum -a 256 -c SHA256SUMS`.

```bash
curl -fL 'https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/download/v0.1.0-preview.4/SemaTrail.NetWasm-0.1.0-preview.4.zip' -o kit.zip
echo '721f7fee4889cace69ac16944f5695537c12ae41eff04888b6133446e3e1f289  kit.zip' | shasum -a 256 -c -
unzip -q kit.zip -d kit
(cd kit && shasum -a 256 -c SHA256SUMS && bash get-controls.sh)
bash build-reference.sh "$PWD/kit"
ASPNETCORE_URLS=http://127.0.0.1:5469 dotnet artifacts/reference/Reference.dll
```

Abre `http://127.0.0.1:5469/live/?lang=es`. Abre la ayuda y pregunta «¿Cómo creo un contacto?». Debería señalarse el botón. Púlsalo, escribe un nombre y un correo ficticios, pulsa Tab tras cada campo y guarda. Añade `&role=reader` a la URL y comprueba que ya no puedes crear contactos. El ejemplo local usa solo texto. Al recargar se restablecen los contactos.

[Conectar](Client/Program.cs) · [WebSocket y permisos](Public/LiveDemo.cs) · [Selección de la guía](StudioBridge/StudioBridge.cs) · [Nuevo contacto](Client/App.nwui#L58) · [Nombre](Client/App.nwui#L172) · [Correo](Client/App.nwui#L173) · [Guardar](Client/App.cs#L193) · [Búsqueda y filtros](Client/App.nwui#L64) · [Favoritos](Client/App.nwui#L76)

La demo abre Contactos con el widget oficial. Pulsa el icono naranja de ayuda y pregunta «¿Cómo creo un empleado?». La guía te mostrará el menú y los campos de la ficha. También puedes crear clientes y artículos, ordenar columnas, buscar y editar. Usa datos ficticios. Al recargar se recuperan los registros originales.

Elige **Usar panel personalizado** para cambiar la presentación sin perder los registros de la pestaña. **Usar widget oficial** vuelve a la vista inicial. En la web, la voz empieza apagada. El altavoz usa una voz local disponible. El widget oficial usa los controles de voz y dictado del SDK. [Un adaptador](Client/BrowserVoice.cs) los conecta con las voces del dispositivo. Para dictar, pulsa el micrófono y confirma la descarga de TinyASR. Revisa el borrador antes de enviarlo. La guía recibe la pregunta enviada y el audio permanece en el dispositivo.

La aplicación usa el tema Modern de DnetNetWasmUI con los colores de SemaTrail. [El grid y el panel lateral](Client/DirectoryGrid.cs) usan `BlgGrid` y `DnetFloatingPanel` dentro de `DesktopLayout`. La descarga independiente funciona en modo texto y obtiene el tema durante la compilación.

## Studio

Descomprime el editor portable, ejecuta `bash start.sh --empty` desde esa carpeta con ASP.NET Core 11 y entra como `editor` con la contraseña temporal de la terminal. Importa `contacts.json`, edita la primera instrucción en ambos idiomas y mueve el correo antes del nombre. Valida, simula y elige solo texto. Para probar el cambio en tu propio host sigue los pasos de selección y recuperación del ejemplo. [contacts.json](StudioBridge/projects/contacts.json)

Comprueba el ZIP de Studio con SHA-256 `cf51d5b0e17e702436f3fc69ad3d9bedcc944b4da61f93dfe83bb836c32b27a4`. Sigue [la guía de selección y recuperación](STUDIO.md) desde el apartado 2. Usa la misma carpeta privada de estado en el host y en la terminal de gestión.

[Licencias](THIRD_PARTY.md) · [Código y documentación](LICENSING.md)
