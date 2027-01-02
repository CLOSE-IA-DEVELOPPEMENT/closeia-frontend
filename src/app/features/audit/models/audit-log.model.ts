import { t } from '../../../core/i18n/t';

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

export interface AuditLogFilters {
  search?: string;
  action?: string;
  outcome?: AuditOutcome;
  from?: string;
  to?: string;
  schoolId?: string;
}

export interface AuditLogQuery extends AuditLogFilters {
  page: number;
  limit: number;
}

export interface AuditLogPage {
  items: AuditLogEntry[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

/** Résultat de la vérification des signatures du journal. */
export interface AuditIntegrity {
  status: 'INTACT' | 'ALTERED' | 'DISABLED';
  checked: number;
  unsigned: number;
  brokenAt: { id: string; createdAt: string } | null;
}

/** Actions du catalogue backend (audit.catalog.ts), regroupées pour le filtre. */
export const AUDIT_ACTION_GROUPS: readonly {
  name: string;
  actions: readonly { code: string; label: string }[];
}[] = [
  {
    name: t('Connexions et compte'),
    actions: [
      { code: 'auth.login', label: t('Connexion') },
      { code: 'auth.logout', label: t('Déconnexion') },
      { code: 'auth.logout_all', label: t('Déconnexion de tous les appareils') },
      { code: 'auth.password_reset', label: t('Réinitialisation du mot de passe') },
      { code: 'auth.password_forgot', label: t('Demande « Mot de passe oublié »') },
      { code: 'auth.school_switch', label: t('Changement d’établissement actif') },
      { code: 'auth.password_change', label: t('Changement de mot de passe') },
      { code: 'auth.profile_update', label: t('Modification du profil') },
      { code: 'auth.photo_update', label: t('Changement de la photo de profil') },
      { code: 'auth.photo_delete', label: t('Retrait de la photo de profil') },
    ],
  },
  {
    name: t('Utilisateurs'),
    actions: [
      { code: 'users.create', label: t('Création d’un utilisateur') },
      { code: 'users.import', label: t('Import d’utilisateurs') },
      { code: 'users.update', label: t('Modification d’un utilisateur') },
      { code: 'users.status', label: t('Changement de statut d’un utilisateur') },
      { code: 'users.resend_invitation', label: t('Renvoi d’une invitation') },
      { code: 'users.access_email', label: t('Envoi d’un e-mail d’accès') },
      { code: 'users.delete', label: t('Suppression d’un utilisateur') },
    ],
  },
  {
    name: t('Établissements'),
    actions: [
      { code: 'schools.create', label: t('Création d’un établissement') },
      { code: 'schools.update', label: t('Modification d’un établissement') },
      { code: 'schools.status', label: t('Changement de statut d’un établissement') },
      { code: 'schools.logo_update', label: t('Modification d’un logo') },
      { code: 'schools.logo_delete', label: t('Suppression d’un logo') },
      { code: 'schools.delete', label: t('Suppression d’un établissement') },
    ],
  },
  {
    name: t('Rôles et affectations'),
    actions: [
      { code: 'roles.create', label: t('Création d’un rôle') },
      { code: 'roles.update', label: t('Modification d’un rôle') },
      { code: 'roles.delete', label: t('Suppression d’un rôle') },
      { code: 'assignments.create', label: t('Affectation d’un rôle') },
      { code: 'assignments.delete', label: t('Retrait d’un rôle') },
    ],
  },
  {
    name: t('Groupes'),
    actions: [
      { code: 'groups.create', label: t('Création d’un groupe') },
      { code: 'groups.update', label: t('Modification d’un groupe') },
      { code: 'groups.delete', label: t('Suppression d’un groupe') },
      { code: 'groups.member_add', label: t('Ajout d’un membre à un groupe') },
      { code: 'groups.member_import', label: t('Import de membres dans un groupe') },
      { code: 'groups.user_set', label: t('Modification des groupes d’un utilisateur') },
      { code: 'groups.member_remove', label: t('Retrait d’un membre d’un groupe') },
    ],
  },
  {
    name: t('Espaces et sources'),
    actions: [
      { code: 'spaces.create', label: t('Création d’un espace') },
      { code: 'spaces.update', label: t('Modification d’un espace') },
      { code: 'spaces.delete', label: t('Suppression d’un espace') },
      { code: 'sources.create', label: t('Ajout d’une source') },
      { code: 'sources.replace', label: t('Remplacement d’une source') },
      { code: 'sources.retry', label: t('Relance de l’indexation d’une source') },
      { code: 'sources.update', label: t('Modification d’une source') },
      { code: 'sources.delete', label: t('Suppression d’une source') },
      { code: 'sources.download', label: t('Téléchargement d’une source') },
    ],
  },
  {
    name: t('Sécurité'),
    actions: [{ code: 'files.infected', label: t('Fichier infecté bloqué') }],
  },
  {
    name: t('Assistance AR'),
    actions: [
      { code: 'equipments.create', label: t('Création d’un équipement') },
      { code: 'equipments.update', label: t('Modification d’un équipement') },
      { code: 'equipments.delete', label: t('Suppression d’un équipement') },
      { code: 'interventions.complete', label: t('Intervention terminée') },
      { code: 'ar_places.create', label: t('Création d’un lieu AR') },
      { code: 'ar_places.update', label: t('Modification d’un lieu AR') },
      { code: 'ar_places.delete', label: t('Suppression d’un lieu AR') },
    ],
  },
  {
    name: t('Pilotage'),
    actions: [
      { code: 'reports.handle', label: t('Traitement d’un signalement') },
      { code: 'ai_models.change', label: t('Changement du modèle d’IA') },
      { code: 'reports.dismiss', label: t('Suppression d’un signalement') },
      { code: 'audit.export', label: t('Export du journal d’audit') },
      { code: 'dashboard.export', label: t('Export du tableau de bord') },
    ],
  },
];

export const AUDIT_ACTION_LABELS: ReadonlyMap<string, string> = new Map(
  AUDIT_ACTION_GROUPS.flatMap((group) =>
    group.actions.map(({ code, label }) => [code, label] as const),
  ),
);
