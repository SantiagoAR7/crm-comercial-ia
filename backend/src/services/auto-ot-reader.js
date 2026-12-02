// Only confirmed creation evidence is imported; workflow success alone is insufficient.
const rows = (execution, name) => (execution.data?.resultData?.runData?.[name] || [])
  .flatMap(run => run.error ? [] : (run.data?.main?.[0] || []).map(item => item.json || {}));
const field = (value, key) => String(value || '').match(new RegExp('(?:^|\\n)\\s*' + key + '\\s*:\\s*([^\\r\\n]+)', 'i'))?.[1]?.trim() || '';

// Legacy Expertis datetime values contain Madrid wall time; SQL drivers mark them as UTC.
// Reinterpret that calendar value before displaying or comparing it with Outlook timestamps.
export function expertisDateToIso(value) {
  if (!value) return '';
  const raw = value instanceof Date ? value.toISOString() : String(value);
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})/);
  if (!match) return '';
  const parts = match.slice(1).map(Number);
  const wall = Date.UTC(parts[0], parts[1] - 1, parts[2], parts[3], parts[4], parts[5]);
  if (!Number.isFinite(wall)) return '';
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  let utc = wall;
  for (let i = 0; i < 3; i++) {
    const shown = Object.fromEntries(format.formatToParts(new Date(utc)).map(part => [part.type, part.value]));
    const represented = Date.UTC(Number(shown.year), Number(shown.month) - 1, Number(shown.day), Number(shown.hour), Number(shown.minute), Number(shown.second));
    utc += wall - represented;
  }
  return new Date(utc).toISOString();
}

export function recordsFromOtExecution(execution, workflowId) {
  const at = execution.stoppedAt || execution.startedAt;
  const originals = rows(execution, '08 - Reservar idempotencia');
  const normalized = rows(execution, '10 - Normalizar RESULT_CODE');
  const verified = rows(execution, 'SQL - Consultar OT creada');
  const bridges = rows(execution, '09 - Bridge Crear OT (VPN)').flatMap(raw => {
    const data = raw.body && typeof raw.body === 'object' ? raw.body : raw;
    const IDOT = data.IDOT || field(data.output, 'IDOT');
    const NROT = data.NROT || field(data.output, 'NROT');
    const result = String(data.RESULT_CODE || field(data.output, 'RESULT_CODE')).toUpperCase();
    if (!IDOT || !NROT || !['SUCCESS', 'ALREADY_CREATED'].includes(result)) return [];
    return [{ IDOT, NROT, externalRequestId: data.ExternalRequestId || field(data.output, 'ExternalRequestId') }];
  });
  const identities = new Map();
  for (const bridge of bridges) identities.set(String(bridge.IDOT), { ...bridge, verifiedBy: 'bridge' });
  for (const sql of verified) {
    if (sql.IDOT && sql.NROT) identities.set(String(sql.IDOT), {
      ...identities.get(String(sql.IDOT)), ...sql, verifiedBy: 'expertis_sql',
    });
  }
  const sent = rows(execution, 'Send a message').some(item => item.success === true);
  const mailConfig = (execution.workflowData?.nodes || []).find(node => node.name === 'Send a message')?.parameters || {};
  const mailTo = typeof mailConfig.toRecipients === 'string' && !mailConfig.toRecipients.startsWith('=') ? mailConfig.toRecipients : '';
  const subject = typeof mailConfig.subject === 'string' && !mailConfig.subject.startsWith('=')
    ? mailConfig.subject : String(mailConfig.subject || '').match(/^=\{\{\s*'([^']+)'\s*\}\}$/)?.[1] || '';
  const sendError = (execution.data?.resultData?.runData?.['Send a message'] || []).some(run => run.error);
  return [...identities.values()].map(ot => {
    const context = normalized.find(item => String(item.IDOT) === String(ot.IDOT)) || {};
    const external = ot.externalRequestId || context.createOTRequest?.ExternalRequestId || '';
    const original = originals.find(item => external && item.createOTRequest?.ExternalRequestId === external) || {};
    const c = { ...original, ...context }, req = c.createOTRequest || {};
    // A notification is associated only when this execution contains one verified OT.
    const notificationStatus = identities.size === 1 && sent ? 'sent' : identities.size === 1 && sendError ? 'failed' : 'unknown';
    return {
      IDOT: ot.IDOT, NROT: ot.NROT, verifiedBy: ot.verifiedBy, createdAt: expertisDateToIso(ot.FechaCreacionAudi) || at, verifiedAt: at,
      workflowId, executionId: String(execution.id), isTest: c.modoPrueba === true,
      origin: c.origen || req.Origen || '', externalReference: c.referenciaExterna || req.RefPedidoCliente || '',
      externalRequestId: external, description: ot.DescOT || req.DescOT || '', problem: ot.DescProblema || req.DescProblema || '',
      person: {
        name: c.nombreUsuarioFinal || ot.PersonaContacto || '', phone: c.telefono || ot.TelefonoContacto || '',
        email: c.email || '', address: c.direccion || '', city: c.poblacion || '', postalCode: c.codigoPostal || '',
      },
      asset: { id: ot.IDActivo || req.IDActivo || '', description: ot.DescActivo || '', brand: c.marca || '', model: c.modelo || '', serial: c.numeroSerie || ot.NSerieFabricante || ot.NSerie || '' },
      client: { id: ot.IDCliente || '', name: ot.ClienteNombre || '' },
      notification: { status: notificationStatus, to: notificationStatus === 'sent' ? mailTo : '', subject: notificationStatus === 'sent' ? subject : '', sentAt: notificationStatus === 'sent' ? at : '' },
      events: [
        { key: 'verified:' + execution.id + ':' + ot.IDOT, type: 'verified', at, message: 'Creación confirmada por Expertis.' },
        ...(notificationStatus === 'sent' ? [{ key: 'email:' + execution.id + ':' + ot.IDOT, type: 'email', at, message: 'Confirmación aceptada por Outlook.' }] : []),
      ],
    };
  });
}
