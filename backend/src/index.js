import {socialMediaRouter} from "./routes/social-media.js";
import { serviceIntakeRouter } from './routes/service-intake.js';
import { portalLoginRouter } from './routes/portal-login.js';
import { serviceExpertisRouter } from './routes/service-expertis.js';
import { serviceDeliveryRouter } from './routes/service-delivery.js';
import { makeRecoveryRouter } from './routes/account-recovery.js';
import 'dotenv/config';
import { autoOtAuthRouter, autoOtRouter, autoOtIntegrationRouter } from './routes/auto-ot.js';
import { startAutoOtSync } from './services/auto-ot-sync.js';
import { warrantiesRouter, warrantyIntegrationRouter } from './routes/warranties.js';
import { startWarrantySync } from './services/warranty-sync.js';
import {startSocialSync} from './services/social-sync.js';
import cors from 'cors';
import express from 'express';
import { contactsRouter } from './routes/contacts.js';
import { dashboardRouter } from './routes/dashboard.js';
import { campaignsRouter } from './routes/campaigns.js';
import { installationsRouter } from './routes/installations.js';
import { commercialAiRouter } from './routes/commercial-ai.js';
import { prospectingRouter } from './routes/prospecting.js';
import { settingsRouter } from './routes/settings.js';
import { purchaseDocumentsRouter } from './routes/purchase-documents.js';
import { ticketsAuthRouter } from './routes/tickets-auth.js';
import { authRouter } from './routes/auth.js';
import { biAuthRouter } from './routes/bi-auth.js';
import { biRouter } from './routes/bi.js';
import { prospectingAuthRouter } from './routes/prospecting-auth.js';
import { socialAuthRouter } from './routes/social-auth.js';
import { socialPublicationsRouter } from './routes/social-publications.js';
import { requireSocialAuth, requireAuth, requireBiAuth, requireProspectingAuth, requireTicketsAuth } from './services/auth.js';
import { ticketsRouter, ticketIntegrationRouter } from './routes/tickets.js';
import { startProspectingEmailWorker } from './services/prospecting-email.js';

const app = express();
app.set('trust proxy', 1);
const port = Number(process.env.PORT || 4000);

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  credentials: true,
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origen no permitido por CORS.'));
  },
}));

app.use('/api/ticket-integration', express.json({ limit: '12mb' }), ticketIntegrationRouter);
app.use('/api/service-delivery', serviceDeliveryRouter);
app.use('/api/service-expertis', serviceExpertisRouter);
app.use('/api/portal-login', portalLoginRouter);
app.use('/api/tickets/auth', express.json(), ticketsAuthRouter);
app.use('/api/tickets', express.json({ limit: '12mb' }), requireTicketsAuth, ticketsRouter);
app.use(express.json());
app.use('/api/service-intake', serviceIntakeRouter);
app.use('/api/account-recovery', makeRecoveryRouter());
app.use('/api/auto-ot-integration', autoOtIntegrationRouter);
app.use('/api/warranty-integration', warrantyIntegrationRouter);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'cliente-crm-backend' });
});

app.use('/api/auto-ot/auth', autoOtAuthRouter);
app.use('/api/auto-ot', autoOtRouter);
app.use('/api/purchase-documents', requireTicketsAuth, purchaseDocumentsRouter);
app.use("/api/social-media", socialMediaRouter);
app.use('/api/social/auth', socialAuthRouter);
app.use('/api/social-publications', (req, res, next) => req.path === '/webhook/n8n' ? next() : requireSocialAuth(req, res, next), socialPublicationsRouter);
app.use('/api/auth', authRouter);
app.use('/api/bi/auth', biAuthRouter);
app.use('/api/bi', requireBiAuth, biRouter);
app.use('/api/prospecting/auth', prospectingAuthRouter);
app.use('/api/prospecting', requireProspectingAuth, prospectingRouter);
app.use('/api', (req, res, next) => {
  if (req.path.startsWith('/campaigns/webhooks/')) return next();
  if (req.path === '/social-publications/webhook/n8n') return next();
  return requireAuth(req, res, next);
});

app.use('/api/contacts', contactsRouter);
app.use('/api/garantias', warrantiesRouter);
app.use('/api/installations', installationsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/campaigns', campaignsRouter);
app.use('/api/commercial-ai', commercialAiRouter);
app.use('/api/settings', settingsRouter);


app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

app.listen(port, () => {
  console.log(`cliente CRM backend disponible en http://localhost:${port}`);
  startProspectingEmailWorker();
  startSocialSync();
  startWarrantySync();
  startAutoOtSync();
});
