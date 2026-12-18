import { sendGraphMail } from './graph-mail.js';

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function bool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function number(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function plannerConfig() {
  return {
    enabled: bool(process.env.PROSPECTING_PLANNER_ENABLED, true),
    planId: clean(process.env.PROSPECTING_PLANNER_PLAN_ID || ''),
    planUrl: clean(process.env.PROSPECTING_PLANNER_URL || ''),
    staleDays: Math.max(1, number(process.env.PROSPECTING_PLANNER_STALE_DAYS, 3)),
    notifyMailbox: clean(process.env.PROSPECTING_PLANNER_NOTIFY_MAILBOX || process.env.MICROSOFT_MAILBOX || process.env.EMAIL_FROM_ADDRESS || ''),
    tenantId: clean(process.env.MICROSOFT_TENANT_ID || ''),
  };
}

async function graphToken() {
  const { MICROSOFT_TENANT_ID: tenant, MICROSOFT_CLIENT_ID: client, MICROSOFT_CLIENT_SECRET: secret } = process.env;
  if (!tenant || !client || !secret) throw new Error('Microsoft Graph no está configurado.');
  const response = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`, {
    method: 'POST',
    body: new URLSearchParams({
      client_id: client,
      client_secret: secret,
      scope: 'https://graph.microsoft.com/.default',
      grant_type: 'client_credentials',
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`No se pudo autenticar Microsoft Graph (${response.status}).`);
  const body = await response.json();
  if (!body.access_token) throw new Error('Microsoft Graph no devolvió token.');
  return body.access_token;
}

async function graphJson(path, token, options = {}) {
  const response = await fetch(`https://graph.microsoft.com/v1.0${path}`, {
    ...options,
    headers: {
      authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    let detail = '';
    try { detail = (await response.json())?.error?.message || ''; } catch { /* ignore */ }
    throw new Error(`Microsoft Graph rechazó la consulta (${response.status})${detail ? `: ${detail}` : ''}`);
  }
  if (response.status === 204) return null;
  return response.json();
}

function assignmentIds(task) {
  return Object.keys(task?.assignments || {}).filter(Boolean);
}

async function resolveUsers(userIds, token) {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  const entries = await Promise.all(uniqueIds.map(async (id) => {
    try {
      const user = await graphJson(`/users/${encodeURIComponent(id)}?$select=id,displayName,mail,userPrincipalName`, token);
      return [id, {
        id,
        name: user.displayName || user.mail || user.userPrincipalName || id,
        email: user.mail || user.userPrincipalName || '',
      }];
    } catch {
      return [id, { id, name: id, email: '' }];
    }
  }));
  return new Map(entries);
}

function normalizeTask(task, users, config, buckets = new Map()) {
  const assignedTo = assignmentIds(task).map((id) => users.get(id) || { id, name: id, email: '' });
  const created = task.createdDateTime ? new Date(task.createdDateTime).getTime() : Date.now();
  const ageDays = Math.max(0, Math.floor((Date.now() - created) / 86400000));
  const percentComplete = Number(task.percentComplete || 0);
  const completed = percentComplete >= 100 || Boolean(task.completedDateTime);
  const bucket = task.bucketId ? buckets.get(task.bucketId) : null;
  return {
    id: task.id,
    title: task.title || 'Tarea sin título',
    bucketId: task.bucketId || '',
    bucketName: bucket?.name || 'Sin columna',
    percentComplete,
    completed,
    createdAt: task.createdDateTime || '',
    assignedAt: task.createdDateTime || '',
    completedAt: task.completedDateTime || '',
    dueAt: task.dueDateTime || '',
    startAt: task.startDateTime || '',
    assignedTo,
    createdBy: task.createdBy?.user?.id ? users.get(task.createdBy.user.id) || { id: task.createdBy.user.id, name: task.createdBy.user.id, email: '' } : null,
    priority: task.priority || null,
    stale: !completed && percentComplete === 0 && ageDays >= config.staleDays,
    ageDays,
    plannerUrl: config.planUrl || '',
  };
}

function normalizeTaskDetails(details = {}) {
  const checklist = Object.entries(details.checklist || {}).map(([id, item]) => ({
    id,
    title: item?.title || 'Paso sin título',
    checked: Boolean(item?.isChecked),
    orderHint: item?.orderHint || '',
  })).sort((a, b) => a.orderHint.localeCompare(b.orderHint) || a.title.localeCompare(b.title));
  const references = Object.entries(details.references || {}).map(([url, item]) => ({
    url,
    alias: item?.alias || url,
    type: item?.type || '',
    previewPriority: item?.previewPriority || '',
  })).sort((a, b) => a.alias.localeCompare(b.alias));
  return {
    description: details.description || '',
    checklist,
    references,
  };
}

export async function listPlannerTasks() {
  const config = plannerConfig();
  if (!config.enabled) return { config, tasks: [], summary: emptySummary(), configured: false };
  if (!config.planId) return { config, tasks: [], summary: emptySummary(), configured: false };
  const token = await graphToken();
  const [body, bucketBody] = await Promise.all([
    graphJson(`/planner/plans/${encodeURIComponent(config.planId)}/tasks`, token),
    graphJson(`/planner/plans/${encodeURIComponent(config.planId)}/buckets`, token),
  ]);
  const rawTasks = Array.isArray(body?.value) ? body.value : [];
  const buckets = (Array.isArray(bucketBody?.value) ? bucketBody.value : [])
    .map((bucket) => ({
      id: bucket.id,
      name: bucket.name || 'Sin nombre',
      orderHint: bucket.orderHint || '',
    }))
    .sort((a, b) => a.orderHint.localeCompare(b.orderHint) || a.name.localeCompare(b.name));
  const bucketMap = new Map(buckets.map((bucket) => [bucket.id, bucket]));
  const userIds = rawTasks.flatMap((task) => [...assignmentIds(task), task.createdBy?.user?.id].filter(Boolean));
  const users = await resolveUsers(userIds, token);
  const assignableUsers = await plannerAssignableUsers(token, users);
  const tasks = rawTasks
    .map((task) => normalizeTask(task, users, config, bucketMap))
    .sort((a, b) => Number(a.completed) - Number(b.completed) || new Date(b.assignedAt || b.createdAt).getTime() - new Date(a.assignedAt || a.createdAt).getTime());
  return {
    config,
    configured: true,
    buckets,
    assignableUsers,
    tasks,
    summary: summarize(tasks),
  };
}

export async function getPlannerTask(taskId) {
  const config = plannerConfig();
  if (!config.planId) throw new Error('No hay plan de Planner configurado.');
  if (!taskId) throw new Error('Falta la tarea.');
  const token = await graphToken();
  const [task, bucketBody, details] = await Promise.all([
    graphJson(`/planner/tasks/${encodeURIComponent(taskId)}`, token),
    graphJson(`/planner/plans/${encodeURIComponent(config.planId)}/buckets`, token),
    graphJson(`/planner/tasks/${encodeURIComponent(taskId)}/details`, token),
  ]);
  const buckets = (Array.isArray(bucketBody?.value) ? bucketBody.value : [])
    .map((bucket) => ({
      id: bucket.id,
      name: bucket.name || 'Sin nombre',
      orderHint: bucket.orderHint || '',
    }))
    .sort((a, b) => a.orderHint.localeCompare(b.orderHint) || a.name.localeCompare(b.name));
  const bucketMap = new Map(buckets.map((bucket) => [bucket.id, bucket]));
  const users = await resolveUsers([...assignmentIds(task), task.createdBy?.user?.id].filter(Boolean), token);
  return {
    config,
    buckets,
    task: normalizeTask(task, users, config, bucketMap),
    details: normalizeTaskDetails(details),
  };
}

async function plannerAssignableUsers(token, knownUsers = new Map()) {
  const users = new Map(knownUsers);
  try {
    const body = await graphJson('/users?$select=id,displayName,mail,userPrincipalName,accountEnabled&$top=999', token);
    for (const user of Array.isArray(body?.value) ? body.value : []) {
      if (user.accountEnabled === false) continue;
      const email = user.mail || user.userPrincipalName || '';
      const name = user.displayName || email || user.id;
      if (!user.id || !name) continue;
      users.set(user.id, { id: user.id, name, email });
    }
  } catch {
    // Si Graph no permite listar usuarios, al menos ofrecemos los responsables ya vistos en tareas.
  }
  return [...users.values()]
    .filter((user) => user.id && user.name)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export async function movePlannerTask(taskId, bucketId) {
  const config = plannerConfig();
  if (!config.planId) throw new Error('No hay plan de Planner configurado.');
  if (!taskId || !bucketId) throw new Error('Falta la tarea o la columna destino.');
  const token = await graphToken();
  const [task, bucketBody] = await Promise.all([
    graphJson(`/planner/tasks/${encodeURIComponent(taskId)}`, token),
    graphJson(`/planner/plans/${encodeURIComponent(config.planId)}/buckets`, token),
  ]);
  const validBucket = (Array.isArray(bucketBody?.value) ? bucketBody.value : []).some((bucket) => bucket.id === bucketId);
  if (!validBucket) throw new Error('La columna destino no pertenece a este Planner.');
  try {
    await graphJson(`/planner/tasks/${encodeURIComponent(taskId)}`, token, {
      method: 'PATCH',
      headers: { 'If-Match': task['@odata.etag'] || '*' },
      body: JSON.stringify({ bucketId }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('(403)')) {
      throw new Error('Microsoft Graph no permite mover tareas todavía. En Entra ID falta el permiso de aplicación Tasks.ReadWrite.All con consentimiento de administrador.');
    }
    throw error;
  }
  return { ok: true, taskId, bucketId };
}

export async function assignPlannerTask(taskId, userId) {
  const config = plannerConfig();
  if (!config.planId) throw new Error('No hay plan de Planner configurado.');
  if (!taskId || !userId) throw new Error('Falta la tarea o el responsable.');
  const token = await graphToken();
  const task = await graphJson(`/planner/tasks/${encodeURIComponent(taskId)}`, token);
  await graphJson(`/planner/tasks/${encodeURIComponent(taskId)}`, token, {
    method: 'PATCH',
    headers: { 'If-Match': task['@odata.etag'] || '*' },
    body: JSON.stringify({
      assignments: {
        [userId]: {
          '@odata.type': '#microsoft.graph.plannerAssignment',
          orderHint: ' !',
        },
      },
    }),
  });
  return { ok: true, taskId, userId };
}

export async function unassignPlannerTask(taskId, userId) {
  const config = plannerConfig();
  if (!config.planId) throw new Error('No hay plan de Planner configurado.');
  if (!taskId || !userId) throw new Error('Falta la tarea o el responsable.');
  const token = await graphToken();
  const task = await graphJson(`/planner/tasks/${encodeURIComponent(taskId)}`, token);
  await graphJson(`/planner/tasks/${encodeURIComponent(taskId)}`, token, {
    method: 'PATCH',
    headers: { 'If-Match': task['@odata.etag'] || '*' },
    body: JSON.stringify({
      assignments: {
        [userId]: null,
      },
    }),
  });
  return { ok: true, taskId, userId };
}

export async function notifyPlannerTask(taskId, kind = 'reminder') {
  const config = plannerConfig();
  if (!config.planId) throw new Error('No hay plan de Planner configurado.');
  if (!config.notifyMailbox) throw new Error('No hay buzón configurado para enviar notificaciones.');
  const token = await graphToken();
  const task = await graphJson(`/planner/tasks/${encodeURIComponent(taskId)}`, token);
  const users = await resolveUsers([...assignmentIds(task), task.createdBy?.user?.id].filter(Boolean), token);
  const normalized = normalizeTask(task, users, config);
  const recipients = normalized.assignedTo.filter((user) => user.email);
  if (!recipients.length) throw new Error('La tarea no tiene asignados con email disponible.');
  const isReminder = kind === 'reminder';
  const subject = isReminder ? `Recordatorio Planner: ${normalized.title}` : `Tarea asignada en Planner: ${normalized.title}`;
  const body = [
    `Hola,`,
    ``,
    isReminder
      ? `Te recordamos que esta tarea sigue pendiente y no registra avance en Planner.`
      : `Se te ha asignado una tarea en Planner.`,
    ``,
    `Tarea: ${normalized.title}`,
    `Asignada: ${formatDate(normalized.assignedAt)}`,
    normalized.dueAt ? `Vencimiento: ${formatDate(normalized.dueAt)}` : '',
    `Avance: ${normalized.percentComplete}%`,
    config.planUrl ? `Planner: ${config.planUrl}` : '',
    ``,
    `Davofrío - Prospección`,
  ].filter(Boolean).join('\n');
  const sent = [];
  for (const recipient of recipients) {
    const requestId = await sendGraphMail({
      mailbox: config.notifyMailbox,
      to: recipient.email,
      subject,
      text: body,
      reference: `prospecting-planner-${kind}-${normalized.id}-${Date.now()}`,
    });
    sent.push({ ...recipient, requestId });
  }
  return { task: normalized, sent };
}

function emptySummary() {
  return { total: 0, open: 0, completed: 0, stale: 0, assigned: 0 };
}

function summarize(tasks) {
  return {
    total: tasks.length,
    open: tasks.filter((task) => !task.completed).length,
    completed: tasks.filter((task) => task.completed).length,
    stale: tasks.filter((task) => task.stale).length,
    assigned: tasks.filter((task) => task.assignedTo.length).length,
  };
}

function formatDate(value) {
  if (!value) return 'Sin fecha';
  return new Date(value).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
