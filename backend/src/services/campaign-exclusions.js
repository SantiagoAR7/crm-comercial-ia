function normalizeClientName(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/&/g, ' Y ')
    .replace(/[^A-Z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function readExcludedPatterns() {
  const encoded = process.env.CAMPAIGN_EXCLUDED_CLIENT_PATTERNS_B64;
  if (!encoded) return [];

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'));
    return Array.isArray(parsed) ? parsed.map(normalizeClientName).filter(Boolean) : [];
  } catch {
    console.error('CAMPAIGN_EXCLUDED_CLIENT_PATTERNS_B64 no contiene una lista válida.');
    return [];
  }
}

const excludedPatterns = readExcludedPatterns();

const directManufacturerWarrantyBrands = new Set([
  'PANASONIC',
  'MIDEA',
  'IDEA',
  'HITACHI',
  'HVSA',
]);

function tokens(value) {
  return normalizeClientName(value).split(' ').filter(Boolean);
}

export function campaignWarrantyState(record = {}) {
  const snapshot = record.source_snapshot || {};
  const category = String(record.IDCategoriaActivo || snapshot.IDCategoriaActivo || '')
    .trim()
    .replace(/^0+/, '');
  const storedStatus = String(snapshot.warranty_status || '').trim().toUpperCase();
  const inWarranty = category === '3' || storedStatus === 'EN_GARANTIA';
  const outOfWarranty = category === '1' || storedStatus === 'FUERA_DE_GARANTIA';
  return {
    category: category ? category.padStart(2, '0') : null,
    status: inWarranty ? 'EN_GARANTIA' : outOfWarranty ? 'FUERA_DE_GARANTIA' : 'NO_IDENTIFICADA',
  };
}

export function isExactOutOfWarrantyCategory(record = {}) {
  const snapshot = record.source_snapshot || {};
  const rawCategory = record.IDCategoriaActivo ?? snapshot.IDCategoriaActivo;
  const category = String(rawCategory ?? '').trim().replace(/^0+/, '');
  return category === '1';
}

export function isDirectManufacturerWarranty(record = {}) {
  const snapshot = record.source_snapshot || {};
  const isDirectBrand = [record.brand, snapshot.IDMarca, snapshot.Marca, snapshot.DescMarca]
    .some((value) => tokens(value).some((token) => directManufacturerWarrantyBrands.has(token)));
  if (!isDirectBrand) return false;

  return campaignWarrantyState(record).status === 'EN_GARANTIA';
}

function containsPattern(value, pattern) {
  const normalized = normalizeClientName(value);
  return normalized === pattern ||
    normalized.startsWith(`${pattern} `) ||
    normalized.endsWith(` ${pattern}`) ||
    normalized.includes(` ${pattern} `);
}

export function isCampaignClientExcluded(record = {}) {
  if (isDirectManufacturerWarranty(record)) return true;
  if (!excludedPatterns.length) return false;
  const values = [record.customer_name, record.contact_name];
  return excludedPatterns.some((pattern) => values.some((value) => containsPattern(value, pattern)));
}

