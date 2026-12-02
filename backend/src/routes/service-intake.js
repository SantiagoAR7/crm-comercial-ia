import { createHash } from 'node:crypto';
import { Router } from 'express';
import { supabase } from '../services/supabase.js';
import { biQuery } from '../services/bi-sql.js';
import { requireN8nWebhookAuth } from '../services/webhook-auth.js';

export const serviceIntakeRouter = Router();
serviceIntakeRouter.use(requireN8nWebhookAuth);
const stages = { new: 0 };
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function field(value, max) {
  return typeof value === 'string' && value.length <= max ? value.trim() : '';
}

function noticeKey(source, identifier) {
  const hex = createHash('sha256').update('davofrio:sat-intake:' + source + ':' + identifier).digest('hex');
  return [hex.slice(0,8),hex.slice(8,12),'8'+hex.slice(13,16),'8'+hex.slice(17,20),hex.slice(20,32)].join('-');
}

serviceIntakeRouter.post('/avisos', async (req,res) => {
  const { source, sourceId, customer, phone, issue, orderNumber, test } = req.body || {};
  const key = field(sourceId, 180);
  const name = field(customer, 120);
  const telephone = field(phone, 40);
  const issueText = field(issue, 1800);
  if (test !== true || !['centralita','expertis'].includes(source) || !key || !name || !issueText
    || (source === 'centralita' && !telephone)) return res.status(400).json({error:'Modo prueba y datos válidos requeridos.'});
  const id = noticeKey(source,key);
  const record = {
    customer: '[PRUEBA] ' + name, phone: telephone, issue: issueText,
    equipment: '', serial: '', origin: source === 'centralita' ? 'Centralita' : 'Expertis',
    coverage: 'Pendiente de verificar', reference: '', material: null, labor: null, travel: null,
    part: '', stock: 'Por comprobar', technician: '', appointment: '', report: '', minutes: null, usedParts: '',
    worksheetRequired: true, intake: { source, sourceId: key, orderNumber: field(orderNumber,40), test: true },
  };
  const { data, error } = await supabase.from('service_notices')
    .upsert({ id, stage: stages.new, record }, { onConflict: 'id', ignoreDuplicates: true }).select('id');
  if (error) return res.status(503).json({error:'Registro no disponible.'});
  return res.status(data?.length ? 201 : 200).json({noticeId:id,duplicate:!data?.length});
});

serviceIntakeRouter.post('/ot-creada', async (req,res) => {
  const { noticeId, expertisId, test } = req.body || {};
  if (test !== true || typeof noticeId !== 'string' || !uuid.test(noticeId)
    || !Number.isSafeInteger(expertisId) || expertisId <= 0) return res.status(400).json({error:'Identificadores o modo prueba inválidos.'});
  const notice = await supabase.from('service_notices').select('record').eq('id',noticeId).maybeSingle();
  if (notice.error) return res.status(503).json({error:'No se pudo consultar el aviso.'});
  if (notice.data?.record?.intake?.test !== true) return res.status(404).json({error:'Aviso de integración de prueba no encontrado.'});
  try {
    const [order] = await biQuery('SELECT IDOT AS id, NROT AS number FROM xDavofrio.dbo.tbMntoOT WHERE IDOT=@expertisId',{expertisId});
    if (!order?.number) return res.status(404).json({error:'OT no encontrada en Expertis.'});
    const row = { notice_id: noticeId, expertis_id: order.id, order_number: order.number };
    const linked = await supabase.from('service_expertis_links').upsert(row,{onConflict:'notice_id',ignoreDuplicates:true}).select('expertis_id');
    if (linked.error?.code === '23505') return res.status(409).json({error:'La OT ya está vinculada a otro aviso.'});
    if (linked.error) return res.status(503).json({error:'No se pudo guardar el vínculo.'});
    if (!linked.data?.length) {
      const existing = await supabase.from('service_expertis_links').select('expertis_id').eq('notice_id',noticeId).maybeSingle();
      if (existing.error) return res.status(503).json({error:'No se pudo comprobar el vínculo.'});
      if (Number(existing.data?.expertis_id) !== expertisId) return res.status(409).json({error:'El aviso ya tiene otra OT vinculada.'});
    }
    return res.status(linked.data?.length ? 201 : 200).json({noticeId,expertisId,orderNumber:order.number,duplicate:!linked.data?.length});
  } catch {
    return res.status(503).json({error:'Expertis no disponible. Mantén el aviso pendiente.'});
  }
});
