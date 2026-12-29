export type AuditPeriod = 'ALL' | 'WEEK' | 'MONTH' | 'CUSTOM';
export type AuditOutcome = 'SUCCESS' | 'FAILURE';

export interface AuditLogEntry {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  resourceLabel: string | null;
  outcome: AuditOutcome;
  statusCode: number;
  fields: string[];
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  actor: { id: string | null; email: string | null; fullName: string | null } | null;
  school: { id: string; name: string | null } | null;
}

export interface AuditLogQuery {
  page: number;
  limit: number;
  search?: string;
  action?: string;
  outcome?: AuditOutcome;
  from?: string;
  to?: string;
  schoolId?: string;
}

export interface AuditLogPage {
  items: AuditLogEntry[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

/** Actions du catalogue backend (audit.catalog.ts), regroupées pour le filtre. */
export const AUDIT_ACTION_GROUPS: readonly {
  name: string;
  actions: readonly { code: string; label: string }[];
}[] = [
  {
    name: 'Connexions et compte',
    actions: [
      { code: 'auth.login', label: 'Connexion' },
      { code: 'auth.logout', label: 'Déconnexion' },
      { code: 'auth.logout_all', label: 'Déconnexion de tous les appareils' },
      { code: 'auth.password_reset', label: 'Réinitialisation du mot de passe' },
      { code: 'auth.password_change', label: 'Changement de mot de passe' },
      { code: 'auth.profile_update', label: 'Modification du profil' },
    ],
  },
  {
    name: 'Utilisateurs',
    actions: [
      { code: 'users.create', label: 'Création d’un utilisateur' },
      { code: 'users.import', label: 'Import d’utilisateurs' },
      { code: 'users.update', label: 'Modification d’un utilisateur' },
      { code: 'users.status', label: 'Changement de statut d’un utilisateur' },
      { code: 'users.resend_invitation', label: 'Renvoi d’une invitation' },
      { code: 'users.access_email', label: 'Envoi d’un e-mail d’accès' },
      { code: 'users.delete', label: 'Suppression d’un utilisateur' },
    ],
  },
  {
    name: 'Établissements',
    actions: [
      { code: 'schools.create', label: 'Création d’un établissement' },
      { code: 'schools.update', label: 'Modification d’un établissement' },
      { code: 'schools.status', label: 'Changement de statut d’un établissement' },
      { code: 'schools.logo_update', label: 'Modification d’un logo' },
      { code: 'schools.logo_delete', label: 'Suppression d’un logo' },
      { code: 'schools.delete', label: 'Suppression d’un établissement' },
    ],
  },
  {
    name: 'Rôles et affectations',
    actions: [
      { code: 'roles.create', label: 'Création d’un rôle' },
      { code: 'roles.update', label: 'Modification d’un rôle' },
      { code: 'assignments.create', label: 'Affectation d’un rôle' },
      { code: 'assignments.delete', label: 'Retrait d’un rôle' },
    ],
  },
  {
    name: 'Groupes',
    actions: [
      { code: 'groups.create', label: 'Création d’un groupe' },
      { code: 'groups.update', label: 'Modification d’un groupe' },
      { code: 'groups.delete', label: 'Suppression d’un groupe' },
      { code: 'groups.member_add', label: 'Ajout d’un membre à un groupe' },
      { code: 'groups.member_import', label: 'Import de membres dans un groupe' },
      { code: 'groups.member_remove', label: 'Retrait d’un membre d’un groupe' },
    ],
  },
  {
    name: 'Espaces et sources',
    actions: [
      { code: 'spaces.create', label: 'Création d’un espace' },
      { code: 'spaces.update', label: 'Modification d’un espace' },
      { code: 'spaces.delete', label: 'Suppression d’un espace' },
      { code: 'sources.create', label: 'Ajout d’une source' },
      { code: 'sources.replace', label: 'Remplacement d’une source' },
      { code: 'sources.update', label: 'Modification d’une source' },
      { code: 'sources.delete', label: 'Suppression d’une source' },
      { code: 'sources.download', label: 'Téléchargement d’une source' },
    ],
  },
  {
    name: 'Pilotage',
    actions: [
      { code: 'reports.dismiss', label: 'Suppression d’un signalement' },
      { code: 'dashboard.export', label: 'Export du tableau de bord' },
    ],
  },
];

export const AUDIT_ACTION_LABELS: ReadonlyMap<string, string> = new Map(
  AUDIT_ACTION_GROUPS.flatMap((group) =>
    group.actions.map(({ code, label }) => [code, label] as const),
  ),
);
