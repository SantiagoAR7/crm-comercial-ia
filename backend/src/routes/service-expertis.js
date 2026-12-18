import { createHmac, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { biQuery } from '../services/bi-sql.js';

export const serviceExpertisRouter = Router();
const orders = 'xDavofrio.dbo';

serviceExpertisRouter.get('/parte', async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const time = req.get('x-service-time') || '';
  const digest = req.get('x-service-signature') || '';
  const number = req.query.ot;
  const secret = process.env.SERVICE_DELIVERY_SECRET;
  if (!secret || secret.length < 32 || !/^\d{13}$/.test(time) || Math.abs(Date.now() - Number(time)) > 60000
    || !/^[a-f0-9]{64}$/.test(digest) || typeof number !== 'string' || !/^[A-Z0-9][A-Z0-9 /._-]{0,39}$/i.test(number)) {
    return res.status(401).json({ error: 'Solicitud no autorizada.' });
  }
  const expected = createHmac('sha256', secret).update('davofrio:expertis-work:' + time + ':' + number).digest();
  if (!timingSafeEqual(expected, Buffer.from(digest, 'hex'))) return res.status(401).json({ error: 'Solicitud no autorizada.' });

  try {
    const matches = await biQuery(`SELECT TOP (2) IDOT AS id, NROT AS number, IDEstadoOT AS status,
      CONVERT(char(10), FechaCierre, 23) AS closedOn FROM ${orders}.tbMntoOT WHERE NROT = @number`, { number });
    if (!matches.length) return res.status(404).json({ error: 'No se encontró esa OT.' });
    if (matches.length > 1) return res.status(409).json({ error: 'El número corresponde a más de una OT.' });
    const order = matches[0];
    const key = { id: order.id };
    const [labor, materials, expenses, internal] = await Promise.all([
      biQuery(`SELECT TOP (101) IDOperario AS operator, CONVERT(char(10), Fecha, 23) AS date,
        CONVERT(char(5), HoraInicio, 108) AS [start], CONVERT(char(5), HoraFin, 108) AS [end],
        TiempoOperario AS time, UdTiempo AS unit, LEFT(CONVERT(nvarchar(max), Texto), 2000) AS note
        FROM ${orders}.vFrmMntoOTPartesTrabajoMOD WHERE IDOT = @id ORDER BY Fecha DESC, IDMntoOTControl DESC`, key),
      biQuery(`SELECT TOP (101) IDArticulo AS article, DescArticulo AS description, QConsumida AS quantity,
        DescAlmacen AS warehouse, Lote AS lot FROM ${orders}.vFrmMntoOTPartesTrabajoMateriales
        WHERE IDOT = @id ORDER BY Fecha DESC, IDMntoOTControl DESC`, key),
      biQuery(`SELECT TOP (101) DescGasto AS description, CONVERT(char(10), Fecha, 23) AS date, ImporteA AS amount
        FROM ${orders}.vFrmMntoOTPartesTrabajoGastos WHERE IDOT = @id ORDER BY Fecha DESC, IDMntoOTControl DESC`, key),
      biQuery(`SELECT TOP (1) LEFT(CONVERT(nvarchar(max), ObsInternas), 4000) AS note
        FROM ${orders}.CBT_OTMOV WHERE IDOT = @id AND ObsInternas IS NOT NULL`, key),
    ]);
    return res.json({ order, internalNote: internal[0]?.note, labor: labor.slice(0, 100), materials: materials.slice(0, 100), expenses: expenses.slice(0, 100),
      limited: [labor, materials, expenses].some(rows => rows.length > 100) });
  } catch (error) {
    console.error('Consulta de partes de Expertis', error.code || error.name);
    return res.status(503).json({ error: 'Expertis no disponible.' });
  }
});

import { billing } from './service-billing.js';
serviceExpertisRouter.get('/facturacion', billing);

import { quotes } from './service-quotes.js';
serviceExpertisRouter.get('/presupuestos', quotes);

import { maintenance } from './service-maintenance.js';
serviceExpertisRouter.get('/mantenimiento', maintenance);

import { daily } from './service-daily.js';
serviceExpertisRouter.get('/diaria', daily);

import { executive } from './service-executive.js';
serviceExpertisRouter.get('/direccion', executive);

import {heiwa} from './heiwa.js';
serviceExpertisRouter.get('/heiwa',heiwa);
