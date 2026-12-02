const aliases = {
  INTERESTED: 'INTERESADO',
  NOT_INTERESTED: 'NO_INTERESADO',
  DO_NOT_CALL: 'NO_LLAMAR',
  DNC: 'NO_LLAMAR',
  CALLBACK: 'VOLVER_A_LLAMAR',
  NO_ANSWER: 'SIN_RESPUESTA',
  VOICEMAIL: 'BUZON_DE_VOZ',
  FAILED: 'FALLIDA',
};

export function normalizeCampaignOutcome(value, structuredData = {}) {
  const raw = String(value || 'FALLIDA')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  const normalized = aliases[raw] || raw;

  if (normalized !== 'INTERESADO') return normalized;

  const validation = structuredData.validation || {};
  return validation.explicitInterest === true
    && validation.pricesCommunicated === true
    && validation.offerCompleted === true
    ? 'INTERESADO'
    : 'NO_INTERESADO';
}
