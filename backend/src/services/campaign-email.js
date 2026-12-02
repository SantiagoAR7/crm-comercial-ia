const blockedExactEmails = new Set([
  'ap.invoice.pme@eu.panasonic.com',
  'contacto.proveedores.espana@eu.panasonic.com',
  'corp-bbc-ptp-be-scanning-es-770@bosch-hcgroup.com',
  'facturaic@atlanticaagricola.com',
]);

// Registros maestros de fabricantes/proveedores cuyo correo no pertenece al
// cliente final descrito en el activo. Nunca deben alimentar una campaña.
const blockedProviderClientIds = new Set([
  '4300000004', // Daikin
  '4300000016', // Panasonic
  '4300000114', // Bosch / Hitachi
  '4300001368', // Terclivan
  '4300004996', // Würth
  '4300005589', // Siber
  '4300006357', // Midea / Kaysun
  '4300010824', // Sonepar
]);

const validEmail = /^[a-z0-9!#$%&'*+\/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+\/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/i;
const administrativeMailbox = /(^|[^a-z0-9])(invoices?|facturas?|facturacion|efactura|facturae|billing|accounts?[-_. ]?payable|accounts?[-_. ]?receivable|proveedores?|suppliers?|vendors?|payments?|pagos?|contabilidad|accounting|tesoreria|cobros|compras|purchasing|procurement|scanning|scanner|no[-_.]?reply|do[-_.]?not[-_.]?reply)[a-z0-9]*(?=[^a-z0-9]|$)/i;

function campaignClientId(record = {}) {
  return String(record.id_cliente || record.IDCliente || record.source_snapshot?.IDCliente || '').trim();
}

export function sanitizeCampaignEmail(value, record = {}) {
  if (blockedProviderClientIds.has(campaignClientId(record))) return '';

  const candidates = [...new Set(
    String(value || '')
      .split(/[\/;,]+/)
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  )];

  return candidates.filter((email) => {
    const [local = ''] = email.split('@');
    const normalizedLocal = local.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return validEmail.test(email) &&
      email.length <= 254 &&
      local.length <= 64 &&
      !blockedExactEmails.has(email) &&
      !administrativeMailbox.test(normalizedLocal);
  }).join(', ');
}

export function campaignEmailState(value, record = {}) {
  const original = String(value || '').trim();
  const usable = sanitizeCampaignEmail(original, record);
  return { usable, blocked: Boolean(original && !usable) };
}
