import { t } from '../i18n/t';
import type { IconName } from '../../shared/ui/icon/icon';

export interface NavItem {
  path: string;
  labelKey: string;
  icon: IconName;
  permission: string;
  soon?: boolean;
  separatorBefore?: boolean;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { path: '/dashboard', labelKey: t('Vue d’ensemble'), icon: 'home', permission: 'dashboard.read' },
  { path: '/etablissements', labelKey: t('Établissements'), icon: 'school', permission: 'schools.read' },
  { path: '/users', labelKey: t('Utilisateurs'), icon: 'users', permission: 'users.read' },
  { path: '/roles', labelKey: t('Rôles'), icon: 'shield', permission: 'roles.read' },
  { path: '/assignments', labelKey: t('Affectations'), icon: 'userCheck', permission: 'assignments.read' },
  { path: '/spaces', labelKey: t('Espaces'), icon: 'folder', permission: 'spaces.read' },
  { path: '/equipments', labelKey: t('Équipements AR'), icon: 'scan', permission: 'spaces.write' },
  { path: '/places', labelKey: t('Lieux AR'), icon: 'mapPin', permission: 'spaces.write' },
  { path: '/documents', labelKey: t('Documents'), icon: 'file', permission: 'documents.read', soon: true },
  { path: '/conversations', labelKey: t('Conversations'), icon: 'message', permission: 'conversations.read' },
  { path: '/processing', labelKey: t('Traitement'), icon: 'activity', permission: 'documents.read', soon: true },
  { path: '/audit', labelKey: t('Journal d’audit'), icon: 'clipboard', permission: 'audit.read' },
  {
    path: '/settings',
    labelKey: t('Paramètres'),
    icon: 'settings',
    permission: 'dashboard.read',
    separatorBefore: true,
  },
];