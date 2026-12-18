# Guía funcional de los módulos

Plataforma modular para centralizar el CRM comercial, la prospección, el control de publicaciones sociales, la revisión de tickets y facturas y el panel de Business Intelligence. La raíz del sitio funciona como portal de acceso y cada módulo conserva su propia autenticación cuando corresponde.

## Funcionalidades

- Portal corporativo autenticado en `/`, con módulos visibles según el perfil.
- CRM operativo y dashboard en `/crm`.
- Gestión y filtrado de instalaciones.
- Creación de campañas con revisión humana obligatoria.
- Selección individual de los contactos incluidos en cada campaña.
- Automatización de llamadas mediante n8n y Retell AI.
- Clasificación de resultados: interesado, no interesado, devolución de llamada, sin respuesta, buzón, fallo y solicitud de no volver a llamar.
- Creación de oportunidades comerciales a partir de resultados positivos.
- IA Comercial para segmentación y recomendaciones explicables.
- Prospección IA con verticales, listas, enriquecimiento, generación de ideas para LinkedIn y seguimiento por correo.
- Panel de Redes con sincronización de evidencias de ejecución de n8n, filtros por cuenta/plataforma/formato y enlaces a publicaciones verificadas.
- Gestión documental de tickets, facturas y albaranes, con aprobación, rechazo, pago, liquidación y evidencias.
- Historial de OT creadas automáticamente, avisos recibidos y estado de las confirmaciones por correo.
- Gestión de estados y servicio técnico con agenda, partes, garantías, vehículos y consulta del Bridge de Expertis.
- Panel BI con métricas financieras, comerciales, operativas y de inventario.
- Autenticación separada para CRM, BI, Prospección, Redes, Gestión documental, OT automáticas y Gestión de estados.

## Módulos y rutas

| Módulo | Ruta | Acceso |
| --- | --- | --- |
| Portal | `/` | Sesión corporativa; presenta únicamente los módulos autorizados |
| CRM | `/crm` | Portal corporativo |
| Prospección IA | `/prospeccion` | Portal corporativo |
| Redes sociales | `/redes` | Portal corporativo |
| Business Intelligence | `/bi` | Portal corporativo |
| Gestión documental | `/facturas` | Portal corporativo |
| OT automáticas | `/ot-auto` | Portal corporativo |
| Servicio técnico | `/servicio-tecnico` | Portal corporativo |
| Gestión de estados | `/gestion-estados` | Portal corporativo |
| Planificación | `/planificacion` | Portal corporativo |
| HEIWA | `/heiwa` | Portal corporativo |

### Seguimiento HEIWA

El panel de consulta separa las asistencias, las puestas en marcha y las solicitudes pendientes. Consulta Expertis cada minuto mientras la pestaña está visible. Si falla la consulta, identifica la copia local. Las referencias con OT o PM desde 2027 tienen prioridad sobre el tipo interno. La numeración corresponde al ERP.

La recepción privada de PDF requiere n8n, una conexión de correo autorizada y el lector externo. El portal comprueba el documento, las series y la ubicación. Registrar una solicitud pendiente no crea un activo ni una orden en Expertis.

Las rutas internas del CRM incluyen instalaciones, contactos, campañas, oportunidades, IA Comercial y configuración.

## Arquitectura

```text
Frontend Next.js
      │
      ▼
API Express ────── Supabase CRM
      │
      ├─────────── SQL Server / ERP
      ├─────────── Supabase Tickets
      ├─────────── Microsoft 365 / Prospeo / OpenAI
      └─────────── n8n ── Retell AI / redes / Telegram
```

El navegador nunca recibe credenciales de Supabase, SQL Server, n8n o Retell. Todas las integraciones sensibles se ejecutan exclusivamente desde el backend.

## Tecnologías

- Frontend: Next.js, React, TypeScript y Tailwind CSS.
- Backend: Node.js y Express.
- Datos operativos: Supabase/PostgreSQL, con proyectos separados para CRM y Tickets.
- Business Intelligence: SQL Server mediante `mssql`.
- Automatización: n8n y Microsoft Graph/SMTP/IMAP para prospección.
- Voz: Retell AI.
- Infraestructura: Docker Compose y proxy inverso.

## Desarrollo local

Requiere Node.js 22.12 o superior. Consulta [SETUP.md](SETUP.md) para los requisitos de esquema y proveedores antes de arrancar la aplicación completa.

```bash
cp backend/.env.example backend/.env
cp frontend/.env.local.example frontend/.env.local

npm ci --prefix backend
npm ci --prefix frontend

npm run dev --prefix backend
npm run dev --prefix frontend
```

La aplicación web queda disponible normalmente en `http://localhost:3000` y la API en `http://localhost:4000`.

## Flujo de campaña

1. Crear una campaña y definir sus filtros.
2. Generar la lista de candidatos.
3. Aprobar o excluir cada candidato.
4. Aprobar la campaña.
5. Enviar la ejecución a n8n.
6. Realizar las llamadas mediante Retell AI.
7. Recibir resultados y actualizar oportunidades en el CRM.

Ninguna llamada se realiza sin aprobación humana previa.

## Business Intelligence

El BI utiliza una sesión independiente del CRM:

- Entrada desde el portal corporativo en `/`
- Panel: `/bi`
- Cookie segura: `bi_session`

El backend consulta el ERP mediante variables de entorno. Los nombres se documentan en `backend/.env.example`; sus valores reales nunca se versionan.

## Prospección IA

Prospección utiliza una sesión independiente y permite organizar búsquedas por vertical, guardar listas, enriquecer contactos y preparar acciones comerciales. Las integraciones con OpenAI, Prospeo y Microsoft 365 se ejecutan en el backend. El envío de correos y el procesamiento del buzón se controlan mediante variables de activación y límites diarios.

## Redes sociales

El módulo `/redes` consulta las ejecuciones guardadas de los cuatro flujos de n8n:

- Alicante y Turismo.
- Psicología Sanitaria.
- El Mundo del Autismo.
- Jessica.

La sincronización es observacional: lee evidencias conservadas por n8n y no ejecuta nodos de generación ni publicación. El panel solo muestra como publicadas las respuestas que contienen identificador y URL verificables de Facebook, Instagram, TikTok o YouTube. Las imágenes y vídeos se referencian mediante URL segura; los binarios no se almacenan en el repositorio.

## Gestión documental

El módulo `/facturas` recibe los registros procesados por las automatizaciones de Telegram y los documentos de compra. Permite revisar evidencias, aprobar o rechazar, marcar pagos y liquidaciones y conservar el historial operativo. Sus credenciales, sesión y proyecto de Supabase son independientes de los del CRM para evitar cruces de datos.

## OT creadas automáticamente

El módulo `/ot-auto` conserva los avisos recibidos, las OT verificadas y el estado de la notificación al cliente. El backend sincroniza evidencias desde n8n, valida el webhook firmado y guarda el historial en el volumen persistente de producción.

## Autenticación

Cada área protegida utiliza una cookie y un perfil de acceso independiente:

- CRM: `crm_session`.
- BI: `bi_session`.
- Prospección: `prospecting_session`.
- Redes: `social_session`.
- Facturas: `tickets_session`.
- OT automáticas: `auto_ot_session`.

Redes y Facturas disponen, además, de secretos de firma propios mediante `SOCIAL_SESSION_SECRET` y `TICKETS_SESSION_SECRET`.

## Seguridad

- Los secretos deben mantenerse fuera de Git; el detector incluido es una comprobación parcial, no una garantía sobre todo el historial.
- Las contraseñas se almacenan mediante hashes.
- Las cookies de autenticación son `httpOnly`.
- Los datos temporales y archivos de sesión están excluidos de Git.
- GitHub Actions revisa secretos, dependencias y compilación en cada envío.

Ejecuta las verificaciones locales con:

```bash
npm run check:secrets
npm run audit
npm run build
```

Consulta [SECURITY.md](../SECURITY.md) para las reglas de gestión de secretos y datos.

## Estructura

```text
.
├── backend/      # API, autenticación e integraciones
├── frontend/     # CRM y panel BI
├── supabase/     # Migraciones de base de datos
├── docs/         # Documentación funcional
└── scripts/      # Controles de seguridad del repositorio
```

## Despliegue

El proyecto incluye Dockerfiles y `docker-compose.production.yml`. La configuración real se inyecta desde el servidor mediante `backend/.env.production`, que no forma parte del repositorio.

Los servicios de producción son:

- `crm-web`: aplicación Next.js.
- `crm-api`: API Express y procesos de sincronización en segundo plano.
- Red externa: `dokploy-network`, utilizada por el proxy Traefik existente.

El volumen `./data:/app/data` conserva estados operativos que no deben versionarse, incluidos los registros de sincronización de Redes. El despliegue actual admite los hosts configurados en el archivo de producción y enruta `/api` al backend.
