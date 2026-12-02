export const servicePriorities = ['Normal', 'Baja', 'Alta', 'Urgente'] as const;
export type ServicePriority = typeof servicePriorities[number];
