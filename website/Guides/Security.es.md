# Seguridad y consentimiento

La aplicación controla la identidad, los permisos y los resultados de negocio. Vincula cada autorización a una sola superficie, limita su duración y permite detener la guía en todo momento.

## Quién puede enviar cada mensaje

En SemaTrail 0.7.0, el canal autenticado fija el rol del emisor antes de validar el mensaje. El consumidor externo puede proponer un paso. El controlador verifica los permisos y la revisión antes de enviar una orden. Solo la interfaz vinculada puede informar de la acción de la persona.

Los estados incluidos en una pregunta o en el resultado de una espera pertenecen al [canal de aplicación](/es/runtime). El consumidor externo solo recibe la vista que autoriza el host. Tras una pausa o una pérdida de contexto, vuelve a observar la interfaz sin repetir la acción completada.

## Antes del despliegue

Trata las respuestas del modelo y las etiquetas de la interfaz como datos no fiables. Excluye del catálogo las credenciales del navegador, mensajes privados y valores de campos. Vuelve a comprobar el objetivo y la revisión antes de cada efecto.

- [Modelo de amenazas](/es/threats)
- [Lista de comprobaciones para producción](/es/deployment)

## Comunica una vulnerabilidad

[Envía un informe privado](https://github.com/ValdtechSSO/SemaTrail/security/advisories/new) con la versión y un ejemplo sintético mínimo. Elimina tokens, cookies y datos personales. La [política de seguridad](https://github.com/ValdtechSSO/SemaTrail/blob/main/SECURITY.md) detalla el soporte y los plazos previstos.
