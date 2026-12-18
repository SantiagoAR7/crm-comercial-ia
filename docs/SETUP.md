# Instalación y configuración

## Requisitos

- Node.js 22.12+ y npm; CI utiliza Node 22.
- Git para el detector de archivos versionados.
- Para usar los módulos: Supabase con los esquemas y credenciales correspondientes.
- Para BI: acceso autorizado al SQL Server/ERP.
- Para integraciones: n8n, Retell o Microsoft 365 según el módulo.

## Verificación sin servicios externos

```bash
npm ci --prefix backend
npm ci --prefix frontend
npm test
npm run check:secrets
npm run build
```

No hacen falta archivos `.env` reales para esas comprobaciones. Las pruebas no arrancan el servidor principal ni ejecutan campañas.

## Configuración de desarrollo

```bash
cp backend/.env.example backend/.env
cp frontend/.env.local.example frontend/.env.local
npm run hash-password --prefix backend
```

El generador solicita una contraseña y devuelve su hash. No introduzcas contraseñas como argumentos del shell ni guardes secretos en commits. La entrada interactiva actual muestra los caracteres en pantalla: úsala en una terminal privada.

| Grupo | Variables / preparación |
| --- | --- |
| API | `PORT`, `FRONTEND_URL` |
| CRM | `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `CRM_ADMIN_EMAIL`, `CRM_ADMIN_PASSWORD_HASH`, `CRM_SESSION_SECRET` |
| BI | `BI_ACCESS_*`, `BI_SQL_*`; secreto de sesión CRM |
| Prospección | `PROSPECTING_ACCESS_*`; proveedores utilizados |
| Redes | `SOCIAL_ACCESS_*`, `SOCIAL_SESSION_SECRET`, `SOCIAL_N8N_API_*` |
| Tickets | `TICKETS_ACCESS_*`, `TICKETS_SESSION_SECRET`, `TICKETS_SUPABASE_*`, `TICKETS_INGEST_SECRET`, `TICKETS_REVIEWER_EMAILS` |
| Campañas | `N8N_CAMPAIGN_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET`, `RETELL_API_KEY`, `RETELL_CAMPAIGN_AGENT_ID`, `RETELL_FROM_NUMBER` |

Supabase CRM se crea al importar la aplicación: el servidor completo requiere su URL y clave incluso para abrir otros módulos. Las variables de acceso vacías no crean un usuario de demostración.

Mantén `PROSPECTING_EMAIL_ENABLED=false` y `PROSPECTING_EMAIL_POLL_ENABLED=false` en revisión. No copies credenciales ni destinos de producción para una demo. Los workers de redes también pueden consultar proveedores al arrancar.

## Base de datos: requisito pendiente

Consulta [la guía de Supabase](../supabase/README.md). Las migraciones iniciales `001-004` no están incluidas; `005-010` requieren estructura previa. No ejecutes la secuencia sobre una base vacía esperando obtener un CRM funcional.

Un despliegue nuevo requiere un baseline revisado de estructura, sin datos ni secretos, seguido de migraciones y datos ficticios compatibles. No se genera un esquema aproximado a partir del frontend porque podría alterar restricciones y relaciones reales.

## Arranque con servicios preparados

En dos terminales, desde la raíz:

```bash
npm run dev --prefix backend
```

```bash
npm run dev --prefix frontend
```

Web: `http://localhost:3000`. API: `http://localhost:4000`. `/api/health` indica que la API responde; no prueba la disponibilidad de todas las integraciones.

## Producción

`docker-compose.production.yml` es específico del entorno actual: hosts DAVOFRIO, red externa `dokploy-network`, Traefik y `backend/.env.production`. No es un despliegue portátil ni debe ejecutarse como demo sin adaptar esos requisitos.

Organizar el repositorio no despliega cambios. Antes de actualizar producción, valida en un entorno aislado las credenciales, el secreto del webhook y los flujos de n8n correspondientes.

## Gestión de estados y Servicio técnico

El módulo usa su propio inicio de sesión. Configura `WORKFLOW_SESSION_SECRET`
con un secreto de al menos 32 caracteres en el entorno de Compose. El backend
lee `WORKFLOW_ACCESS_USERNAME`, `WORKFLOW_ACCESS_PASSWORD_HASH` y, si se
habilita la recuperación, `WORKFLOW_ACCESS_RECOVERY_EMAIL` desde su archivo de
entorno. El hash se genera con `hashPassword` en `backend/src/services/account-store.js`.
La recuperación por correo usa las variables de Microsoft Graph del backend.

Para Servicio técnico, configura `SERVICE_SUPABASE_URL` y
`SERVICE_SUPABASE_SECRET_KEY` con la URL y la clave privada del proyecto CRM.
El servidor de Next.js usa ambas variables. Configura
`SERVICE_TECHNICIAN_ACCOUNTS` como un arreglo JSON de cuentas con `username`,
`role`, `salt` y `hash`. Las cuentas con rol `technician` requieren también
`technicianId`, el identificador estable del puesto. Los nombres de jornada se
guardan como datos operativos y nunca forman parte de las credenciales.

Aplica las migraciones de avisos y jornadas al proyecto CRM según el estado del
esquema. Las tablas operativas de equipos, contratos, certificados y entregas
ya existen en producción. Consulta el [estado de las migraciones](../supabase/README.md)
antes de preparar otro entorno.

Configura el mismo `SERVICE_DELIVERY_SECRET` de al menos 32 caracteres en
Next.js y Express. El backend usa las variables de Microsoft Graph para enviar
desde el buzón corporativo. El endpoint interno predeterminado es
`http://crm-api:4000/api/service-delivery` y se puede configurar mediante
`SERVICE_DELIVERY_ENDPOINT`.

## Configuración privada del portal

El repositorio público usa identificadores genéricos en los tableros de planificación. Antes de desplegar sobre una instalación existente hay que conservar la correspondencia con los identificadores locales.

- En la API, configurar `PORTAL_GLOBAL_USERNAME` junto al hash existente, `HEIWA_CLIENT_ID` para limitar la consulta del ERP y, si se usan presupuestos, `QUOTE_EXCLUDED_CLIENT`, `QUOTE_LEGACY_IDS` (separados por comas) y `QUOTE_WORKFLOW_ID`.
- En el servidor web, definir `HEIWA_USERNAME` y las excepciones históricas `HEIWA_LEGACY_PM_REFS` separadas por comas. Conservar en el volumen privado `HR_PRIVATE_DIR/heiwa` los archivos de acceso, la base local y `mail.key`. Esta última clave debe coincidir con la credencial de cabecera de n8n.
- La variable de servidor `SERVICE_FIELD_ROSTER_JSON` contiene una lista de objetos con `id`, `name` y `shortName` para identificar técnicos. El nombre corto debe ser único. Ejemplo ficticio: `[{"id":"E:TEST","name":"Técnico Ejemplo","shortName":"Técnico Ejemplo"}]`.
- Los secretos, los PDF y los flujos con credenciales se mantienen fuera de Git. El despliegue del código por sí solo no activa la recepción de correo.
