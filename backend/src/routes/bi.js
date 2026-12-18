import { Router } from 'express';
import { biOne, biQuery, getBiSqlConfig, isBiSqlConfigured } from '../services/bi-sql.js';

export const biRouter = Router();

function asNumber(value) {
  return Number(value || 0);
}

function money(value) {
  return Math.round(asNumber(value) * 100) / 100;
}

function pct(value) {
  return Math.round(asNumber(value) * 10) / 10;
}

function normalizeRows(rows) {
  return (rows || []).map((row) => Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key, value instanceof Date ? value.toISOString() : value]),
  ));
}

function searchParams(req) {
  const search = String(req.query.search || '').trim().slice(0, 120);
  const limit = Math.min(Math.max(Number(req.query.limit || 50), 1), 100);
  return { search, searchLike: `%${search}%`, limit };
}

function commercialParams(req, filterKeys = []) {
  const search = String(req.query.search || '').trim().slice(0, 120);
  const page = Math.max(0, Math.min(Number(req.query.page || 0) || 0, 100000));
  const pageSize = Math.max(10, Math.min(Number(req.query.pageSize || 50) || 50, 100));
  const params = { search, searchLike: `%${search}%`, page, pageSize, offset: page * pageSize };
  for (const key of filterKeys) {
    const value = normalizeCommercialFilterValue(key, String(req.query[`filter_${key}`] || '').trim().slice(0, 120));
    params[`${key}Filter`] = value;
    params[`${key}Like`] = `%${value}%`;
  }
  return params;
}

function normalizeCommercialFilterValue(key, value) {
  if (!value) return value;
  const dateLikeKey = /date|createdAt/i.test(key);
  const match = dateLikeKey ? value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/) : null;
  if (!match) return value;
  const [, day, month, year] = match;
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

function paginatedRows(rows, page, pageSize) {
  const normalized = normalizeRows(rows);
  const total = asNumber(normalized[0]?.totalRows);
  return {
    data: normalized.map(({ totalRows: _totalRows, ...row }) => row),
    pagination: { page, pageSize, total, pages: total ? Math.ceil(total / pageSize) : 0 },
  };
}

function monthParams(req) {
  const year = Number(req.query.year || req.query.anio || new Date().getFullYear());
  const month = req.query.month || req.query.mes ? Number(req.query.month || req.query.mes) : null;
  const limit = Math.min(Math.max(Number(req.query.limit || req.query.limite || 20), 1), 100);

  return {
    year: Number.isFinite(year) ? year : new Date().getFullYear(),
    previousYear: Number.isFinite(year) ? year - 1 : new Date().getFullYear() - 1,
    month: Number.isFinite(month) && month >= 1 && month <= 12 ? month : null,
    limit,
  };
}

async function loadOverview({ year, previousYear, month, limit }) {
  const dateFilter = month
    ? 'YEAR(FechaFactura) = @year AND MONTH(FechaFactura) = @month'
    : 'YEAR(FechaFactura) = @year';
  const previousDateFilter = month
    ? 'YEAR(FechaFactura) = @previousYear AND MONTH(FechaFactura) = @month'
    : 'YEAR(FechaFactura) = @previousYear';
  const orderDateFilter = month
    ? 'YEAR(FechaCreacionAudi) = @year AND MONTH(FechaCreacionAudi) = @month'
    : 'YEAR(FechaCreacionAudi) = @year';
  const otDateFilter = month
    ? 'YEAR(FechaSolicitud) = @year AND MONTH(FechaSolicitud) = @month'
    : 'YEAR(FechaSolicitud) = @year';
  const receivablesDateFilter = month
    ? 'YEAR(co.FechaVencimiento) = @year AND MONTH(co.FechaVencimiento) = @month'
    : 'YEAR(co.FechaVencimiento) = @year';

  const params = { year, previousYear, month, limit };

  const [
    connection,
    financial,
    commercial,
    operations,
    installations,
    warehouse,
    monthlyRevenue,
    monthlyQuotes,
    topCustomers,
    pendingReceivables,
    technicians,
    recentWorkOrders,
    stockAlerts,
    topParts,
  ] = await Promise.all([
    biOne(`
      SELECT
        @@SERVERNAME AS serverName,
        DB_NAME() AS databaseName,
        GETDATE() AS serverDate
    `),
    biOne(`
      SELECT
        ISNULL(SUM(CASE WHEN ${dateFilter} THEN BaseImponible ELSE 0 END), 0) AS revenueNet,
        ISNULL(SUM(CASE WHEN ${dateFilter} THEN ImpIva ELSE 0 END), 0) AS revenueVat,
        ISNULL(SUM(CASE WHEN ${dateFilter} THEN ImpTotal ELSE 0 END), 0) AS revenueTotal,
        ISNULL(SUM(CASE WHEN ${previousDateFilter} THEN BaseImponible ELSE 0 END), 0) AS previousRevenueNet,
        ISNULL(SUM(CASE WHEN ${previousDateFilter} THEN ImpIva ELSE 0 END), 0) AS previousRevenueVat,
        ISNULL(SUM(CASE WHEN ${previousDateFilter} THEN ImpTotal ELSE 0 END), 0) AS previousRevenueTotal,
        COUNT(DISTINCT CASE WHEN ${dateFilter} THEN IDFactura END) AS invoices,
        COUNT(DISTINCT CASE WHEN ${dateFilter} THEN IDClienteInicial END) AS customers
      FROM tbFacturaVentaCabecera
      WHERE YEAR(FechaFactura) IN (@year, @previousYear)
    `, params),
    biOne(`
      WITH filtered AS (
        SELECT IDOfertaComercial, FechaCreacionAudi
        FROM tbOfertaComercialCabecera
        WHERE ${orderDateFilter}
      ),
      lineTotals AS (
        SELECT
          d.IDOfertaComercial,
          ISNULL(SUM(d.ImpOfertaVentaA), 0) AS quotedAmount,
          ISNULL(SUM(iva.ImpIVA), 0) AS quotedVat
        FROM tbOfertaComercialDetalle d
        LEFT JOIN vFrmMntoOfertaComercialIVA iva ON d.IDLineaOfertaDetalle = iva.IDLineaOfertaDetalle
        INNER JOIN filtered p ON d.IDOfertaComercial = p.IDOfertaComercial
        GROUP BY d.IDOfertaComercial
      )
      SELECT
        COUNT(*) AS quotes,
        ISNULL(SUM(lineTotals.quotedAmount), 0) AS quotedAmount,
        ISNULL(SUM(lineTotals.quotedVat), 0) AS quotedVat,
        ISNULL(AVG(lineTotals.quotedAmount), 0) AS averageQuote,
        SUM(CASE WHEN DATEDIFF(DAY, filtered.FechaCreacionAudi, GETDATE()) > 30 THEN 1 ELSE 0 END) AS staleQuotes
      FROM filtered
      LEFT JOIN lineTotals ON filtered.IDOfertaComercial = lineTotals.IDOfertaComercial
    `, params),
    biOne(`
      SELECT
        COUNT(*) AS workOrders,
        COUNT(DISTINCT IDOperarioResponsable) AS activeTechnicians,
        COUNT(DISTINCT IDCliente) AS servedCustomers
      FROM tbMntoOT
      WHERE ${otDateFilter}
    `, params),
    biOne(`
      SELECT
        COUNT(*) AS notices,
        COUNT(DISTINCT IDCliente) AS customers,
        COUNT(DISTINCT IDTipoOT) AS types
      FROM tbMntoOT
      WHERE ${otDateFilter}
    `, params),
    biOne(`
      SELECT
        COUNT(DISTINCT ae.IDArticulo) AS stockReferences,
        ISNULL(SUM(ae.StockFisico), 0) AS units,
        SUM(CASE WHEN ISNULL(ae.StockFisico, 0) <= 0 THEN 1 ELSE 0 END) AS outOfStock,
        SUM(CASE WHEN ae.StockFisico > 0 AND ae.PuntoPedido > 0 AND ae.StockFisico < ae.PuntoPedido THEN 1 ELSE 0 END) AS lowStock
      FROM tbMaestroArticuloAlmacen ae
    `),
    biQuery(`
      SELECT
        YEAR(FechaFactura) AS year,
        MONTH(FechaFactura) AS month,
        ISNULL(SUM(BaseImponible), 0) AS taxableRevenue,
        ISNULL(SUM(ImpIva), 0) AS vatRevenue,
        ISNULL(SUM(ImpTotal), 0) AS totalRevenue,
        COUNT(DISTINCT IDFactura) AS invoices,
        COUNT(DISTINCT IDClienteInicial) AS customers
      FROM tbFacturaVentaCabecera
      WHERE YEAR(FechaFactura) IN (@year, @previousYear) AND FechaFactura IS NOT NULL
      GROUP BY YEAR(FechaFactura), MONTH(FechaFactura)
      ORDER BY year, month
    `, params),
    biQuery(`
      SELECT
        MONTH(FechaCreacionAudi) AS month,
        YEAR(FechaCreacionAudi) AS year,
        ISNULL(SUM(ImpOfertaVentaA), 0) AS quotedAmount,
        COUNT(*) AS quotes
      FROM tbOfertaComercialCabecera
      WHERE YEAR(FechaCreacionAudi) = @year AND FechaCreacionAudi IS NOT NULL
      GROUP BY YEAR(FechaCreacionAudi), MONTH(FechaCreacionAudi)
      ORDER BY year, month
    `, params),
    biQuery(`
      SELECT TOP (@limit)
        c.IDCliente AS customerCode,
        c.RazonSocial AS businessName,
        ISNULL(c.DescCliente, c.RazonSocial) AS customerName,
        ISNULL(SUM(f.BaseImponible), 0) AS taxableRevenue,
        ISNULL(SUM(f.ImpIva), 0) AS vatAmount,
        ISNULL(SUM(f.ImpTotal), 0) AS totalRevenue,
        COUNT(DISTINCT f.IDFactura) AS invoices
      FROM tbFacturaVentaCabecera f
      INNER JOIN tbMaestroCliente c ON f.IDClienteInicial = c.IDCliente
      WHERE ${dateFilter}
      GROUP BY c.IDCliente, c.RazonSocial, c.DescCliente
      ORDER BY totalRevenue DESC
    `, params),
    biQuery(`
      SELECT TOP (@limit)
        co.IDFactura AS invoiceId,
        c.RazonSocial AS businessName,
        ISNULL(c.DescCliente, c.RazonSocial) AS customerName,
        co.FechaVencimiento AS dueDate,
        CASE
          WHEN ISNULL(f.ImpTotal, 0) = 0 THEN co.ImpVencimiento
          ELSE co.ImpVencimiento * (f.BaseImponible / f.ImpTotal)
        END AS pendingNet,
        CASE
          WHEN ISNULL(f.ImpTotal, 0) = 0 THEN 0
          ELSE co.ImpVencimiento - (co.ImpVencimiento * (f.BaseImponible / f.ImpTotal))
        END AS pendingVat,
        co.ImpVencimiento AS pendingTotal,
        DATEDIFF(DAY, co.FechaVencimiento, GETDATE()) AS overdueDays
      FROM tbCobro co
      INNER JOIN tbFacturaVentaCabecera f ON co.IDFactura = f.IDFactura
      INNER JOIN tbMaestroCliente c ON f.IDClienteInicial = c.IDCliente
      WHERE co.Liquidado = 0
        AND co.FechaVencimiento IS NOT NULL
        AND ${receivablesDateFilter}
      ORDER BY co.FechaVencimiento ASC
    `, params),
    biQuery(`
      SELECT TOP (@limit)
        t.IDOperario AS technicianCode,
        ISNULL(t.DescOperario, CAST(t.IDOperario AS VARCHAR)) AS technicianName,
        COUNT(pt.IDContador) AS workOrders,
        COUNT(DISTINCT pt.IDCliente) AS customers
      FROM tbMaestroOperario t
      INNER JOIN tbMntoOT pt ON pt.IDOperarioResponsable = t.IDOperario
      WHERE YEAR(pt.FechaSolicitud) = @year
      GROUP BY t.IDOperario, t.DescOperario
      ORDER BY workOrders DESC
    `, params),
    biQuery(`
      SELECT TOP (@limit)
        pt.IDContador AS workOrderId,
        pt.FechaSolicitud AS requestDate,
        c.RazonSocial AS businessName,
        ISNULL(t.DescOperario, CAST(pt.IDOperarioResponsable AS VARCHAR)) AS technicianName,
        ISNULL(CAST(pt.IDTipoOT AS VARCHAR), 'Sin tipo') AS type,
        DATEDIFF(DAY, pt.FechaSolicitud, GETDATE()) AS ageDays
      FROM tbMntoOT pt
      LEFT JOIN tbMaestroCliente c ON pt.IDCliente = c.IDCliente
      LEFT JOIN tbMaestroOperario t ON pt.IDOperarioResponsable = t.IDOperario
      WHERE pt.FechaSolicitud IS NOT NULL
      ORDER BY pt.FechaSolicitud DESC
    `, params),
    biQuery(`
      SELECT TOP (@limit)
        ae.IDArticulo AS itemCode,
        ISNULL(a.DescArticulo, ae.IDArticulo) AS description,
        ae.IDAlmacen AS warehouse,
        ISNULL(ae.StockFisico, 0) AS stock,
        ISNULL(ae.PuntoPedido, 0) AS reorderPoint,
        CASE
          WHEN ISNULL(ae.StockFisico, 0) <= 0 THEN 'Sin stock'
          ELSE 'Bajo mínimo'
        END AS alertType
      FROM tbMaestroArticuloAlmacen ae
      LEFT JOIN tbMaestroArticulo a ON ae.IDArticulo = a.IDArticulo
      WHERE ISNULL(ae.StockFisico, 0) <= 0
        OR (ae.PuntoPedido > 0 AND ae.StockFisico < ae.PuntoPedido)
      ORDER BY ae.StockFisico ASC
    `, params),
    biQuery(`
      SELECT TOP (@limit)
        av.IDArticulo AS itemCode,
        ISNULL(a.DescArticulo, av.IDArticulo) AS description,
        COUNT(*) AS uses,
        ISNULL(SUM(av.QServida), 0) AS quantity,
        ISNULL(SUM(av.Importe), 0) AS amount,
        ISNULL(SUM(av.Importe * ISNULL(ti.Factor, 0) / 100), 0) AS vatAmount,
        ISNULL(SUM(av.Importe + (av.Importe * ISNULL(ti.Factor, 0) / 100)), 0) AS totalAmount
      FROM tbAlbaranVentaLinea av
      INNER JOIN tbAlbaranVentaCabecera ac ON av.IDAlbaran = ac.IDAlbaran
      LEFT JOIN tbMaestroArticulo a ON av.IDArticulo = a.IDArticulo
      LEFT JOIN tbMaestroTipoIva ti ON av.IDTipoIva = ti.IDTipoIva
      WHERE YEAR(ac.FechaAlbaran) = @year
        AND av.IDArticulo IS NOT NULL AND av.IDArticulo != ''
      GROUP BY av.IDArticulo, a.DescArticulo
      ORDER BY amount DESC
    `, params),
  ]);

  const revenue = money(financial.revenueNet);
  const revenueVat = money(financial.revenueVat);
  const previousRevenue = money(financial.previousRevenueNet);
  const previousRevenueVat = money(financial.previousRevenueVat);
  const variation = previousRevenue ? pct(((revenue - previousRevenue) / previousRevenue) * 100) : 0;
  const outOfStock = asNumber(warehouse.outOfStock);
  const lowStock = asNumber(warehouse.lowStock);
  const references = asNumber(warehouse.stockReferences);

  return {
    generatedAt: new Date().toISOString(),
    source: 'expertis-sqlserver',
    year,
    month,
    connection: normalizeRows([connection])[0],
    cards: {
      revenue,
      revenueVat,
      revenueTotal: money(financial.revenueTotal),
      previousRevenue,
      previousRevenueVat,
      previousRevenueTotal: money(financial.previousRevenueTotal),
      variation,
      invoices: asNumber(financial.invoices),
      customers: asNumber(financial.customers),
      quotes: asNumber(commercial.quotes),
      pipeline: money(commercial.quotedAmount),
      pipelineVat: money(commercial.quotedVat),
      workOrders: asNumber(operations.workOrders),
      technicians: asNumber(operations.activeTechnicians),
      stockReferences: references,
      stockAlerts: outOfStock + lowStock,
    },
    modules: [
      {
        id: 'financiero',
        label: 'Financiero',
        status: 'SQL activo',
        detail: `${asNumber(financial.invoices)} facturas, IVA ${money(revenueVat)} EUR.`,
        metrics: [
          { label: 'Facturación s/IVA', value: revenue, format: 'currency' },
          { label: 'IVA', value: revenueVat, format: 'currency' },
          { label: 'Variación anual', value: variation, format: 'percent' },
        ],
      },
      {
        id: 'comercial',
        label: 'Comercial',
        status: 'SQL activo',
        detail: `${asNumber(commercial.quotes)} presupuestos, IVA ${money(commercial.quotedVat)} EUR.`,
        metrics: [
          { label: 'Presupuestos', value: asNumber(commercial.quotes), format: 'number' },
          { label: 'Pipeline s/IVA', value: money(commercial.quotedAmount), format: 'currency' },
          { label: 'IVA', value: money(commercial.quotedVat), format: 'currency' },
        ],
      },
      {
        id: 'operaciones',
        label: 'Operaciones',
        status: 'SQL activo',
        detail: `${asNumber(operations.workOrders)} órdenes y ${asNumber(operations.activeTechnicians)} técnicos activos.`,
        metrics: [
          { label: 'Órdenes', value: asNumber(operations.workOrders), format: 'number' },
          { label: 'Técnicos', value: asNumber(operations.activeTechnicians), format: 'number' },
          { label: 'Clientes', value: asNumber(operations.servedCustomers), format: 'number' },
        ],
      },
      {
        id: 'almacen',
        label: 'Almacén',
        status: 'SQL activo',
        detail: `${references} referencias y ${outOfStock + lowStock} alertas de stock.`,
        metrics: [
          { label: 'Referencias', value: references, format: 'number' },
          { label: 'Sin stock', value: outOfStock, format: 'number' },
          { label: 'Bajo mínimo', value: lowStock, format: 'number' },
        ],
      },
    ],
    charts: {
      monthlyRevenue: normalizeRows(monthlyRevenue),
      monthlyQuotes: normalizeRows(monthlyQuotes),
    },
    tables: {
      topCustomers: normalizeRows(topCustomers),
      pendingReceivables: normalizeRows(pendingReceivables),
      technicians: normalizeRows(technicians),
      recentWorkOrders: normalizeRows(recentWorkOrders),
      stockAlerts: normalizeRows(stockAlerts),
      topParts: normalizeRows(topParts),
    },
  };
}

biRouter.get('/overview', async (req, res) => {
  if (!isBiSqlConfigured()) {
    return res.status(503).json({
      error: 'Conector BI SQL no configurado.',
      detail: 'Faltan BI_SQL_SERVER, BI_SQL_DATABASE, BI_SQL_USER o BI_SQL_PASSWORD en el entorno del backend.',
    });
  }

  try {
    const overview = await loadOverview(monthParams(req));
    return res.json({ data: overview });
  } catch (error) {
    console.error('BI SQL overview error', {
      message: error.message,
      code: error.code,
      number: error.number,
      state: error.state,
    });

    return res.status(500).json({
      error: 'No se pudieron cargar las métricas BI desde SQL Server.',
      detail: error.message,
    });
  }
});

biRouter.get('/connection', async (_req, res) => {
  const config = getBiSqlConfig();
  if (!config) {
    return res.status(503).json({
      error: 'Conector BI SQL no configurado.',
      configured: false,
    });
  }

  try {
    const row = await biOne(`
      SELECT
        @@SERVERNAME AS serverName,
        DB_NAME() AS databaseName,
        GETDATE() AS serverDate
    `);

    return res.json({
      configured: true,
      connected: true,
      data: normalizeRows([row])[0],
    });
  } catch (error) {
    return res.status(500).json({
      configured: true,
      connected: false,
      error: error.message,
    });
  }
});

biRouter.use('/commercial', (_req, res, next) => {
  // Fail closed: Comercial solo se expone cuando el desarrollador lo habilita expresamente.
  const commercialLocked = process.env.BI_COMMERCIAL_ENABLED !== 'true';
  if (commercialLocked) {
    return res.status(404).json({ error: 'Módulo comercial no disponible.' });
  }
  return next();
});

biRouter.get('/commercial/accounts', async (req, res) => {
  try {
    const params = commercialParams(req, ['businessName', 'customerCode', 'city', 'createdAt', 'activity']);
    const rows = await biQuery(`
      WITH activityCounts AS (
        SELECT IDEmpresa, COUNT(*) AS activities
        FROM tbEmpresaActividad
        GROUP BY IDEmpresa
      ),
      opportunityCounts AS (
        SELECT IDEmpresa, COUNT(*) AS opportunities
        FROM tbEmpresaOportunidad
        GROUP BY IDEmpresa
      ),
      firstCustomer AS (
        SELECT IDEmpresa, MIN(IDCliente) AS customerCode
        FROM tbMaestroCliente
        WHERE IDEmpresa IS NOT NULL
        GROUP BY IDEmpresa
      ),
      accounts AS (
        SELECT
          e.IDEmpresa AS companyId,
          e.RazonSocial AS businessName,
          e.Poblacion AS city,
          e.FechaAlta AS createdAt,
          customer.customerCode,
          ISNULL(activityCounts.activities, 0) AS activities,
          ISNULL(opportunityCounts.opportunities, 0) AS opportunities
        FROM tbMaestroEmpresa e
        LEFT JOIN firstCustomer customer ON customer.IDEmpresa = e.IDEmpresa
        LEFT JOIN activityCounts ON activityCounts.IDEmpresa = e.IDEmpresa
        LEFT JOIN opportunityCounts ON opportunityCounts.IDEmpresa = e.IDEmpresa
        WHERE (@search = '' OR e.IDEmpresa LIKE @searchLike OR e.RazonSocial LIKE @searchLike OR e.Poblacion LIKE @searchLike OR customer.customerCode LIKE @searchLike)
      )
      SELECT *, COUNT(*) OVER() AS totalRows
      FROM accounts
      WHERE (@businessNameFilter = '' OR businessName LIKE @businessNameLike OR companyId LIKE @businessNameLike)
        AND (@customerCodeFilter = '' OR customerCode LIKE @customerCodeLike)
        AND (@cityFilter = '' OR city LIKE @cityLike)
        AND (@createdAtFilter = '' OR CONVERT(varchar(30), createdAt, 126) LIKE @createdAtLike)
        AND (@activityFilter = '' OR CAST(activities AS varchar(20)) LIKE @activityLike OR CAST(opportunities AS varchar(20)) LIKE @activityLike)
      ORDER BY createdAt DESC, companyId DESC
      OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
    `, params);

    return res.json(paginatedRows(rows, params.page, params.pageSize));
  } catch (error) {
    console.error('BI commercial accounts error', { message: error.message });
    return res.status(500).json({ error: 'No se pudieron consultar las cuentas.', detail: error.message });
  }
});

biRouter.get('/commercial/activities', async (req, res) => {
  try {
    const params = commercialParams(req, ['activityDate', 'createdAt', 'companyId', 'accountDescription', 'accountSummary', 'operatorDescription', 'productDescription', 'campaignDescription', 'activityTypeDescription', 'activityStatusDescription', 'activityTime', 'description', 'businessName', 'city', 'observations']);
    const rows = await biQuery(`
      WITH activityCounts AS (
        SELECT IDEmpresa, COUNT(*) AS activities
        FROM tbEmpresaActividad
        GROUP BY IDEmpresa
      ),
      opportunityCounts AS (
        SELECT IDEmpresa, COUNT(*) AS opportunities
        FROM tbEmpresaOportunidad
        GROUP BY IDEmpresa
      ),
      activities AS (
        SELECT
          a.IDActividad AS activityId,
          a.IDEmpresa AS companyId,
          a.DescEmpresa AS accountDescription,
          ISNULL(activityCounts.activities, 0) AS accountActivities,
          ISNULL(opportunityCounts.opportunities, 0) AS accountOpportunities,
          CONCAT(CAST(ISNULL(activityCounts.activities, 0) AS varchar(20)), ' actividades · ', CAST(ISNULL(opportunityCounts.opportunities, 0) AS varchar(20)), ' oportunidades') AS accountSummary,
          a.Fecha AS activityDate,
          a.FechaAlta AS createdAt,
          a.DescOperario AS operatorDescription,
          a.DescProducto AS productDescription,
          a.DescCampaña AS campaignDescription,
          a.DescTipoActividad AS activityTypeDescription,
          a.DescSituacionActividad AS activityStatusDescription,
          a.Hora AS activityTime,
          a.Texto AS description,
          a.RazonSocial AS businessName,
          a.Poblacion AS city,
          CAST(e.Texto AS nvarchar(max)) AS observations
        FROM vCIActividadesAvanzadas a
        LEFT JOIN tbMaestroEmpresa e ON e.IDEmpresa = a.IDEmpresa
        LEFT JOIN activityCounts ON activityCounts.IDEmpresa = a.IDEmpresa
        LEFT JOIN opportunityCounts ON opportunityCounts.IDEmpresa = a.IDEmpresa
        WHERE (@search = '' OR CAST(a.IDActividad AS varchar(50)) LIKE @searchLike OR a.IDEmpresa LIKE @searchLike OR a.DescEmpresa LIKE @searchLike OR a.DescOperario LIKE @searchLike OR a.DescProducto LIKE @searchLike OR a.DescCampaña LIKE @searchLike OR a.DescTipoActividad LIKE @searchLike OR a.DescSituacionActividad LIKE @searchLike OR a.Texto LIKE @searchLike OR a.RazonSocial LIKE @searchLike OR a.Poblacion LIKE @searchLike OR CAST(e.Texto AS nvarchar(max)) LIKE @searchLike)
      )
      SELECT *, COUNT(*) OVER() AS totalRows
      FROM activities
      WHERE (@activityDateFilter = '' OR CONVERT(varchar(30), activityDate, 126) LIKE @activityDateLike)
        AND (@createdAtFilter = '' OR CONVERT(varchar(30), createdAt, 126) LIKE @createdAtLike)
        AND (@companyIdFilter = '' OR companyId LIKE @companyIdLike)
        AND (@accountDescriptionFilter = '' OR accountDescription LIKE @accountDescriptionLike)
        AND (@accountSummaryFilter = '' OR accountSummary LIKE @accountSummaryLike)
        AND (@operatorDescriptionFilter = '' OR operatorDescription LIKE @operatorDescriptionLike)
        AND (@productDescriptionFilter = '' OR productDescription LIKE @productDescriptionLike)
        AND (@campaignDescriptionFilter = '' OR campaignDescription LIKE @campaignDescriptionLike)
        AND (@activityTypeDescriptionFilter = '' OR activityTypeDescription LIKE @activityTypeDescriptionLike)
        AND (@activityStatusDescriptionFilter = '' OR activityStatusDescription LIKE @activityStatusDescriptionLike)
        AND (@activityTimeFilter = '' OR CONVERT(varchar(30), activityTime, 126) LIKE @activityTimeLike)
        AND (@descriptionFilter = '' OR description LIKE @descriptionLike)
        AND (@businessNameFilter = '' OR businessName LIKE @businessNameLike)
        AND (@cityFilter = '' OR city LIKE @cityLike)
        AND (@observationsFilter = '' OR observations LIKE @observationsLike)
      ORDER BY CASE WHEN CONVERT(date, createdAt) = CONVERT(date, GETDATE()) THEN 0 ELSE 1 END,
        COALESCE(createdAt, activityDate) DESC,
        activityDate DESC,
        activityId DESC
      OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
    `, params);

    return res.json(paginatedRows(rows, params.page, params.pageSize));
  } catch (error) {
    console.error('BI commercial activities error', { message: error.message });
    return res.status(500).json({ error: 'No se pudieron consultar las actividades.', detail: error.message });
  }
});

biRouter.get('/commercial/accounts/:companyId/activities', async (req, res) => {
  try {
    const companyId = String(req.params.companyId || '').trim();
    const params = {
      companyId,
      focusOfferId: String(req.query.focusOfferId || '').trim().slice(0, 80),
      ...commercialParams(req, ['activityDate', 'createdAt', 'companyId', 'accountDescription', 'operatorDescription', 'productDescription', 'campaignDescription', 'activityTypeDescription', 'activityStatusDescription', 'activityTime', 'description', 'businessName', 'city', 'mentionedOfferNumber']),
    };
    const [account, activities, responsibles, opportunities] = await Promise.all([
      biOne(`
        SELECT TOP (1)
          e.IDEmpresa AS companyId,
          e.RazonSocial AS businessName,
          e.Poblacion AS city,
          e.FechaAlta AS createdAt,
          CAST(e.Texto AS nvarchar(max)) AS observations,
          customer.IDCliente AS customerCode,
          (SELECT COUNT(*) FROM tbEmpresaActividad activity WHERE activity.IDEmpresa = e.IDEmpresa) AS activities,
          (SELECT COUNT(*) FROM tbEmpresaActividad activity WHERE activity.IDEmpresa = e.IDEmpresa AND activity.IDOperario IS NOT NULL) AS commercialActivities,
          (SELECT COUNT(*) FROM tbEmpresaOportunidad opportunity WHERE opportunity.IDEmpresa = e.IDEmpresa) AS opportunities
        FROM tbMaestroEmpresa e
        OUTER APPLY (
          SELECT TOP (1) c.IDCliente
          FROM tbMaestroCliente c
          WHERE c.IDEmpresa = e.IDEmpresa
          ORDER BY c.IDCliente
        ) customer
        WHERE e.IDEmpresa = @companyId
      `, params),
      biQuery(`
        WITH activities AS (
          SELECT
            a.IDActividad AS activityId,
            a.IDEmpresa AS companyId, a.DescEmpresa AS accountDescription,
            a.Fecha AS activityDate, a.FechaAlta AS createdAt, a.DescOperario AS operatorDescription,
            a.DescProducto AS productDescription, a.DescCampaña AS campaignDescription,
            a.DescTipoActividad AS activityTypeDescription, a.DescSituacionActividad AS activityStatusDescription,
            a.Hora AS activityTime, a.Texto AS description, a.RazonSocial AS businessName, a.Poblacion AS city,
            activityOffer.IDOfertaComercial AS mentionedOfferId, activityOffer.NumOferta AS mentionedOfferNumber
          FROM vCIActividadesAvanzadas a
          LEFT JOIN tbEmpresaActividad rawActivity ON rawActivity.IDActividad = a.IDActividad
          OUTER APPLY (
            SELECT TOP (1) offer.IDOfertaComercial, offer.NumOferta
            FROM tbOfertaComercialCabecera offer
            WHERE offer.IDOfertaComercial = rawActivity.IDOfertaComercial
              OR (rawActivity.IDOfertaComercial IS NULL AND offer.IDEmpresa = a.IDEmpresa AND offer.NumOferta IS NOT NULL AND a.Texto LIKE '%' + offer.NumOferta + '%')
            ORDER BY CASE WHEN offer.IDOfertaComercial = rawActivity.IDOfertaComercial THEN 0 ELSE 1 END, offer.FechaOferta DESC
          ) activityOffer
          WHERE a.IDEmpresa = @companyId
        )
        SELECT *, COUNT(*) OVER() AS totalRows FROM activities
        WHERE (@search = '' OR CAST(activityId AS varchar(50)) LIKE @searchLike OR companyId LIKE @searchLike OR accountDescription LIKE @searchLike OR operatorDescription LIKE @searchLike OR productDescription LIKE @searchLike OR campaignDescription LIKE @searchLike OR activityTypeDescription LIKE @searchLike OR activityStatusDescription LIKE @searchLike OR description LIKE @searchLike OR businessName LIKE @searchLike OR city LIKE @searchLike OR mentionedOfferNumber LIKE @searchLike)
          AND (@activityDateFilter = '' OR CONVERT(varchar(30), activityDate, 126) LIKE @activityDateLike)
          AND (@createdAtFilter = '' OR CONVERT(varchar(30), createdAt, 126) LIKE @createdAtLike)
          AND (@companyIdFilter = '' OR companyId LIKE @companyIdLike)
          AND (@accountDescriptionFilter = '' OR accountDescription LIKE @accountDescriptionLike)
          AND (@operatorDescriptionFilter = '' OR operatorDescription LIKE @operatorDescriptionLike)
          AND (@productDescriptionFilter = '' OR productDescription LIKE @productDescriptionLike)
          AND (@campaignDescriptionFilter = '' OR campaignDescription LIKE @campaignDescriptionLike)
          AND (@activityTypeDescriptionFilter = '' OR activityTypeDescription LIKE @activityTypeDescriptionLike)
          AND (@activityStatusDescriptionFilter = '' OR activityStatusDescription LIKE @activityStatusDescriptionLike)
          AND (@activityTimeFilter = '' OR CONVERT(varchar(30), activityTime, 126) LIKE @activityTimeLike)
          AND (@descriptionFilter = '' OR description LIKE @descriptionLike)
          AND (@businessNameFilter = '' OR businessName LIKE @businessNameLike)
          AND (@cityFilter = '' OR city LIKE @cityLike)
          AND (@mentionedOfferNumberFilter = '' OR mentionedOfferNumber LIKE @mentionedOfferNumberLike)
        ORDER BY CASE WHEN @focusOfferId != '' AND CAST(mentionedOfferId AS varchar(80)) = @focusOfferId THEN 0 WHEN mentionedOfferId IS NOT NULL THEN 1 ELSE 2 END, COALESCE(createdAt, activityDate) DESC, activityId DESC
        OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
      `, params),
      biQuery(`
        SELECT IDOperario AS operatorId, DescOperario AS operatorName, JefeEquipo AS teamLead
        FROM vMntoEmpresaResponsable
        WHERE IDEmpresa = @companyId
        ORDER BY JefeEquipo DESC, DescOperario
      `, params),
      biQuery(`
        SELECT TOP (100)
          IDOportunidad AS opportunityId,
          FechaEstadoVenta AS opportunityDate,
          IDOperario AS operatorId,
          DescOperario AS operatorName,
          DescProducto AS product,
          IDEstadoVenta AS statusId,
          DescEstadoVenta AS statusDescription,
          Importe AS amount,
          IDOfertaComercial AS offerId,
          NumOferta AS offerNumber,
          CAST(Texto AS nvarchar(max)) AS description
        FROM vMntoEmpresaOportunidades
        WHERE IDEmpresa = @companyId
        ORDER BY FechaEstadoVenta DESC, IDOportunidad DESC
      `, params),
    ]);

    if (!account.companyId) return res.status(404).json({ error: 'Cuenta no encontrada.' });
    const page = paginatedRows(activities, params.page, params.pageSize);
    return res.json({
      data: {
        account: normalizeRows([account])[0],
        activities: page.data,
        responsibles: normalizeRows(responsibles),
        opportunities: normalizeRows(opportunities),
      },
      pagination: page.pagination,
    });
  } catch (error) {
    console.error('BI account activities error', { message: error.message });
    return res.status(500).json({ error: 'No se pudieron consultar las actividades.', detail: error.message });
  }
});

biRouter.get('/commercial/vendor-calendar', async (req, res) => {
  try {
    const start = String(req.query.start || '').trim().slice(0, 10);
    const end = String(req.query.end || '').trim().slice(0, 10);
    const params = { start, end };
    const rows = await biQuery(`
      SELECT TOP (2000)
        a.IDActividad AS activityId,
        a.IDEmpresa AS companyId,
        a.DescEmpresa AS accountDescription,
        a.Fecha AS activityDate,
        a.Hora AS activityTime,
        a.IDOperario AS operatorId,
        a.DescOperario AS operatorDescription,
        a.DescProducto AS productDescription,
        a.DescTipoActividad AS activityTypeDescription,
        a.DescSituacionActividad AS activityStatusDescription,
        a.Texto AS description,
        a.RazonSocial AS businessName,
        a.Poblacion AS city
      FROM vCIActividadesAvanzadas a
      WHERE a.Fecha IS NOT NULL
        AND (@start = '' OR CONVERT(date, a.Fecha) >= CONVERT(date, @start))
        AND (@end = '' OR CONVERT(date, a.Fecha) <= CONVERT(date, @end))
      ORDER BY a.Fecha, a.Hora, a.DescOperario, a.IDActividad
    `, params);

    return res.json({ data: normalizeRows(rows) });
  } catch (error) {
    console.error('BI vendor calendar error', { message: error.message });
    return res.status(500).json({ error: 'No se pudo consultar el calendario de vendedores.', detail: error.message });
  }
});

biRouter.get('/commercial/opportunities', async (req, res) => {
  try {
    const params = commercialParams(req, ['companyId', 'opportunityDate', 'account', 'product', 'seller', 'opportunityStatus', 'opportunityStatusDescription', 'amount', 'probability', 'advanceAmount', 'lossReason', 'offerNumber']);
    const rows = await biQuery(`
      WITH opportunities AS (SELECT
        o.IDOportunidad AS opportunityId,
        o.IDEmpresa AS companyId,
        e.RazonSocial AS account,
        e.RazonSocial AS businessName,
        e.Poblacion AS city,
        o.FechaEstadoVenta AS opportunityDate,
        o.DescProducto AS product,
        o.DescOperario AS seller,
        o.IDEstadoVenta AS opportunityStatus,
        o.DescEstadoVenta AS opportunityStatusDescription,
        o.Importe AS amount,
        state.GradoAvance AS probability,
        ISNULL(o.Importe, 0) * ISNULL(state.GradoAvance, 0) / 100 AS advanceAmount,
        o.DescMotivoPerdida AS lossReason,
        o.IDOfertaComercial AS offerId,
        o.NumOferta AS offerNumber,
        o.RevOferta AS offerRevision,
        oc.FechaOferta AS offerDate,
        oc.IDCliente AS customerCode,
        oc.DescOfertaComercial AS offerDescription,
        oc.IDEstadoOferta AS offerStatus,
        oc.FechaEstado AS offerStatusDate,
        oc.FechaValidez AS validUntil,
        oc.Texto AS offerObservations,
        oc.ObservacionesInternas AS internalObservations,
        o.FechaEstadoVenta AS statusDate,
        raw.FechaCreacionAudi AS createdAt,
        o.DescMotivo AS reason,
        raw.Texto AS opportunityText,
        (SELECT COUNT(*) FROM tbEmpresaActividad a WHERE a.IDEmpresa = o.IDEmpresa) AS accountActivities
      FROM vMntoEmpresaOportunidades o
      INNER JOIN tbEmpresaOportunidad raw ON raw.IDOportunidad = o.IDOportunidad
      LEFT JOIN tbMaestroEmpresa e ON e.IDEmpresa = o.IDEmpresa
      LEFT JOIN tbCRMEstadoVenta state ON state.IDEstadoVenta = o.IDEstadoVenta
      LEFT JOIN tbOfertaComercialCabecera oc ON oc.IDOfertaComercial = o.IDOfertaComercial
      WHERE (@search = '' OR CAST(o.IDOportunidad AS varchar(50)) LIKE @searchLike OR o.IDEmpresa LIKE @searchLike OR e.RazonSocial LIKE @searchLike OR o.NumOferta LIKE @searchLike OR oc.IDCliente LIKE @searchLike OR o.DescProducto LIKE @searchLike OR o.DescOperario LIKE @searchLike OR oc.DescOfertaComercial LIKE @searchLike)
      )
      SELECT *, COUNT(*) OVER() AS totalRows FROM opportunities
      WHERE (@companyIdFilter = '' OR companyId LIKE @companyIdLike)
        AND (@opportunityDateFilter = '' OR CONVERT(varchar(30), opportunityDate, 126) LIKE @opportunityDateLike)
        AND (@accountFilter = '' OR account LIKE @accountLike OR offerNumber LIKE @accountLike)
        AND (@productFilter = '' OR product LIKE @productLike)
        AND (@sellerFilter = '' OR seller LIKE @sellerLike)
        AND (@opportunityStatusFilter = '' OR CAST(opportunityStatus AS varchar(50)) LIKE @opportunityStatusLike)
        AND (@opportunityStatusDescriptionFilter = '' OR opportunityStatusDescription LIKE @opportunityStatusDescriptionLike)
        AND (@amountFilter = '' OR CAST(amount AS varchar(50)) LIKE @amountLike)
        AND (@probabilityFilter = '' OR CAST(probability AS varchar(50)) LIKE @probabilityLike)
        AND (@advanceAmountFilter = '' OR CAST(advanceAmount AS varchar(50)) LIKE @advanceAmountLike)
        AND (@lossReasonFilter = '' OR lossReason LIKE @lossReasonLike)
        AND (@offerNumberFilter = '' OR offerNumber LIKE @offerNumberLike)
      ORDER BY CASE WHEN CONVERT(date, opportunityDate) = CONVERT(date, GETDATE()) THEN 0 ELSE 1 END,
        opportunityDate DESC,
        createdAt DESC,
        opportunityId DESC
      OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
    `, params);

    return res.json(paginatedRows(rows, params.page, params.pageSize));
  } catch (error) {
    console.error('BI commercial opportunities error', { message: error.message });
    return res.status(500).json({ error: 'No se pudieron consultar las oportunidades.', detail: error.message });
  }
});

biRouter.get('/commercial/offers/:offerId/detail', async (req, res) => {
  try {
    const offerId = Number(req.params.offerId);
    if (!Number.isFinite(offerId)) return res.status(400).json({ error: 'Oferta no válida.' });
    const params = { offerId };
    const [summary, lines] = await Promise.all([
      biOne(`
        SELECT
          oc.IDOfertaComercial AS offerId,
          oc.NumOferta AS offerNumber,
          oc.RevOferta AS offerRevision,
          oc.FechaOferta AS offerDate,
          oc.FechaValidez AS validUntil,
          oc.IDCliente AS customerCode,
          oc.DescOfertaComercial AS offerDescription,
          oc.IDEstadoOferta AS offerStatus,
          oc.ImpOfertaVentaA AS amount,
          totals.vatAmount,
          totals.totalWithVat,
          oc.Texto AS offerObservations,
          oc.ObservacionesInternas AS internalObservations
        FROM tbOfertaComercialCabecera oc
        OUTER APPLY (
          SELECT
            ISNULL(SUM(iva.ImpIVA), 0) AS vatAmount,
            ISNULL(SUM(iva.ImpOfertaVentaIVA), 0) AS totalWithVat
          FROM tbOfertaComercialDetalle d
          LEFT JOIN vFrmMntoOfertaComercialIVA iva ON iva.IDLineaOfertaDetalle = d.IDLineaOfertaDetalle
          WHERE d.IDOfertaComercial = oc.IDOfertaComercial
        ) totals
        WHERE oc.IDOfertaComercial = @offerId
      `, params),
      biQuery(`
        SELECT
          d.IDLineaOfertaDetalle AS lineId,
          d.OrdenManual AS manualOrder,
          d.IDArticulo AS articleId,
          d.DescDetalle AS description,
          d.RefCliente AS customerReference,
          d.QEstimadaConsumo AS quantity,
          d.IDUdVenta AS unit,
          d.Precio AS price,
          d.PrecioVentaA AS salePrice,
          d.Dto1 AS discount1,
          d.Dto2 AS discount2,
          d.Dto3 AS discount3,
          d.ImpOfertaVentaA AS amount,
          iva.ImpIVA AS vatAmount,
          iva.ImpOfertaVentaIVA AS totalWithVat,
          d.Observaciones AS observations
        FROM tbOfertaComercialDetalle d
        LEFT JOIN vFrmMntoOfertaComercialIVA iva ON iva.IDLineaOfertaDetalle = d.IDLineaOfertaDetalle
        WHERE d.IDOfertaComercial = @offerId
        ORDER BY d.OrdenManual, d.IDLineaOfertaDetalle
      `, params),
    ]);

    if (!summary.offerId) return res.status(404).json({ error: 'Oferta no encontrada.' });
    return res.json({ data: { summary: normalizeRows([summary])[0], lines: normalizeRows(lines) } });
  } catch (error) {
    console.error('BI offer detail error', { message: error.message });
    return res.status(500).json({ error: 'No se pudo consultar el detalle de la oferta.', detail: error.message });
  }
});
