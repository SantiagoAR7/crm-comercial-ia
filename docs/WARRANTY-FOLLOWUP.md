# Seguimiento de emails y WhatsApp

Acceso: **Campañas → Seguimiento de emails y WhatsApp**, en `/campanas/seguimiento`. Comparte la sesión y los permisos del CRM; no tiene acceso público.

La bandeja reúne comunicaciones de Garantías Oficial y WA - Garantías por la combinación exacta de OT, cliente y activo. Permite buscar destinatarios, consultar el texto enviado y abrir la ejecución original. Es un historial de solo lectura: no hay revisiones, responsables, notas, fechas de tareas, aprobaciones ni cierres manuales.

## Integración

- `POST /api/warranty-integration/events`: autenticación de servidor mediante el secreto existente `N8N_WEBHOOK_SECRET` y cabecera `x-cliente-secret`. Falla cerrado si falta la configuración.
- `GET /api/garantias`: requieren la sesión del CRM.
- Eventos permitidos: `accepted`, `blocked`, `duplicate`, `failed`, `pending`, de los dos workflows autorizados. Los campos se limitan a una lista explícita; no se guardan credenciales ni HTML ejecutable.
- El identificador de evento es idempotente: un reintento de registro no crea otro envío ni otro evento. Un identificador reutilizado para un cliente diferente se rechaza.
- El vínculo de los emails comprueba cliente de la OT, cliente del activo y cliente/activo del contacto. Los datos incompletos se señalan para revisión; nunca se asignan por nombre, posición o dominio del email.

Los nodos de registro se sitúan **después del control existente de Supabase**. Sus reintentos solo registran evidencia en el CRM. No hay botón de reenvío, llamadas al ERP ni ejecución de campañas desde esta bandeja. Un error al registrar un envío confirmado deja una ejecución fallida en n8n; el lector de errores la muestra para revisión, sin reintentar el envío.

## Persistencia y operación

Los eventos se guardan en el volumen persistente del backend, `/app/data/warranty-followup.json`, con escrituras serializadas y sustitución atómica. `WARRANTY_STORE_FILE` permite otra ubicación. Es una implementación para **una instancia escritora de la API**; antes de escalar a varias réplicas, migrar a una base transaccional.

La comprobación de errores usa `SOCIAL_N8N_API_KEY` y `SOCIAL_N8N_API_URL`, ya configuradas para la integración de n8n. Consulta únicamente metadatos de ejecuciones. No descarga repetidamente los historiales completos, que pueden contener logos grandes por cada fila. `WARRANTY_SYNC_FILE` cambia la ubicación del estado de comprobación.

El importador `eventsFromWarrantyExecution` permite recuperar evidencia retenida: respeta `pairedItem` y el nodo de origen; si falta un vínculo inequívoco, el envío se conserva como incidencia sin adjudicarlo a otro cliente. No ejecuta nodos ni envíos. Los eventos de duplicados y bloqueos se condensan por clave y día.

## Alcance

`accepted` indica aceptación por el proveedor, no entrega ni lectura. Esta versión muestra comunicaciones salientes y controles; no incluye todavía lectura de respuestas del buzón ni webhooks de entrega/respuestas de Meta. Las fechas de la pantalla se presentan en Europe/Madrid. No se han cambiado las reglas de selección de clientes ni el contenido de sus mensajes.

Las notificaciones de seguimiento internas del subflujo WA se sustituyen por registros del CRM. El nodo de correo interno se conserva deshabilitado para reversión, fuera de la cadena activa. Los emails y WhatsApp de clientes mantienen sus destinatarios y controles de Supabase.

## Verificación

`node --test backend/test/warranty.test.js` desde la raíz (o `npm test` en backend) verifica autenticación, separación de clientes/activos, asociación por `pairedItem`, idempotencia, ausencia de gestión manual. La compilación del frontend valida la ruta nueva. El despliegue requiere comprobar una ejecución programada posterior; no usar un envío de cliente como prueba manual.
