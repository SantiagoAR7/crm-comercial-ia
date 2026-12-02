'use server';

import { workflowRpc, type Department } from './expediente-store';
import type { BoardSettings, StageSettings } from './board-settings';

export async function swapBoardStages(department: Department, from: string, to: string, expected: string[]) {
  try {
    return await workflowRpc<boolean>('board_swap', { p_department: department, p_from: from, p_to: to, p_expected: expected });
  } catch {
    return false;
  }
}

export async function saveBoardRule(department: Department, stage: string, value: StageSettings, expected: StageSettings | null) {
  try {
    if (typeof value.note !== 'string' || value.note.length > 200 || !Array.isArray(value.draft)) return false;
    const current = await workflowRpc<BoardSettings>('board_load', { p_department: department });
    const templates = current.defaults[stage] ?? [];
    if (!current.order.includes(stage) || templates.length !== value.draft.length ||
        value.draft.some((item, index) => item.template !== templates[index].template ||
          !Number.isInteger(item.days) || item.days < 0 || item.days > 365 ||
          !Number.isInteger(item.months) || item.months < 0 || item.months > 24 ||
          (item.time !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time)) ||
          (item.repeat !== null && (!Number.isInteger(item.repeat) || item.repeat < 1 || item.repeat > 365)) ||
          typeof item.enabled !== 'boolean')) return false;
    return await workflowRpc<boolean>('board_save', {
      p_department: department, p_stage: stage, p_note: value.note.trim(), p_draft: value.draft, p_expected: expected,
    });
  } catch {
    return false;
  }
}

export async function runDraftPreview(department: Department, stage: string, entry: string, expected?: string) {
  if ((department !== 'comercial' && department !== 'mantenimiento') ||
      !/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(entry)) return null;
  try {
    if (expected !== undefined) {
      if (department !== 'comercial' || stage !== 'accepted') return null;
      return await workflowRpc<boolean>('queue_acceptance_draft', { p_entry: entry, p_expected: expected });
    }
    return await workflowRpc<{ template: string; scheduledAt: string; repeatDays: number | null }[]>('preview_draft', {
      p_department: department, p_stage: stage, p_entry: entry,
    });
  } catch {
    return null;
  }
}

export async function publishBoardRule(department: Department, stage: string, expected: StageSettings) {
  if ((department !== 'comercial' && department !== 'mantenimiento') || !expected || typeof stage !== 'string') return null;
  try {
    return await workflowRpc<import('./board-settings').PublishedRule | null>('publish_board_rule', {
      p_department: department, p_stage: stage, p_expected: expected,
    });
  } catch {
    return null;
  }
}

export async function setBoardActivation(department: Department, stage: string, version: number, active: boolean) {
  if ((department !== 'comercial' && department !== 'mantenimiento') || typeof stage !== 'string' ||
      !Number.isSafeInteger(version) || version <= 0 || typeof active !== 'boolean') return null;
  try {
    return await workflowRpc<import('./board-settings').StageActivation | null>('set_activation', {
      p_department: department, p_stage: stage, p_version: version, p_active: active,
    });
  } catch {
    return null;
  }
}
