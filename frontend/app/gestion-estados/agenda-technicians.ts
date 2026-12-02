export function agendaTechnicians() {
  const configured = Number(process.env.WORKFLOW_AGENDA_TECHNICIAN_COUNT || '1');
  const count = Number.isSafeInteger(configured) && configured >= 1 && configured <= 100 ? configured : 1;
  return Array.from({ length: count }, (_, index) => `Técnico ${index + 1}`);
}

export function normalizeAgendaTechnician(value: string) {
  const match = /^t[eé]cnico\s*0*([1-9]\d*)$/i.exec(value.trim());
  return match ? `Técnico ${match[1]}` : value.trim();
}
