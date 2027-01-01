import { Routes } from '@angular/router';
import { authGuard, guestGuard, permissionGuard } from './core/auth/auth-guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./core/auth/pages/login/login').then((m) => m.Login),
  },
  {
    path: 'reset-password',
    loadComponent: () =>
      import('./core/auth/pages/reset-password/reset-password').then((m) => m.ResetPassword),
  },
  {
    path: 'auth/google-error',
    loadComponent: () =>
      import('./core/auth/pages/google-error/google-error').then((m) => m.GoogleError),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./core/layout/shell/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/pages/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/settings/pages/account-settings/account-settings').then(
            (m) => m.AccountSettings,
          ),
      },
      {
        path: 'etablissements',
        loadChildren: () =>
          import('./features/etablissements/etablissements.routes').then(
            (m) => m.ETABLISSEMENTS_ROUTES,
          ),
      },
      { path: 'schools', pathMatch: 'full', redirectTo: 'etablissements' },
      {
        path: 'schools/new',
        redirectTo: 'etablissements',
      },
      {
        path: 'schools/:id/edit',
        redirectTo: 'etablissements',
      },
      {
        path: 'users',
        loadComponent: () =>
          import('./features/users/pages/user-list/user-list').then((m) => m.UserList),
      },
      {
        path: 'roles',
        loadComponent: () =>
          import('./features/roles/pages/role-list/role-list').then((m) => m.RoleList),
      },
      {
        path: 'assignments',
        loadComponent: () =>
          import('./features/assignments/pages/assignment-list/assignment-list').then(
            (m) => m.AssignmentList,
          ),
      },
      {
        path: 'documents',
        loadComponent: () =>
          import('./features/documents/pages/document-list/document-list').then(
            (m) => m.DocumentList,
          ),
      },
      {
        path: 'spaces',
        loadComponent: () =>
          import('./features/spaces/pages/space-management/space-management').then(
            (m) => m.SpaceManagement,
          ),
      },
      {
        path: 'equipments',
        canActivate: [permissionGuard('spaces.write')],
        loadComponent: () =>
          import('./features/equipments/pages/equipment-management/equipment-management').then(
            (m) => m.EquipmentManagement,
          ),
      },
      {
        path: 'places',
        canActivate: [permissionGuard('spaces.write')],
        loadComponent: () =>
          import('./features/equipments/pages/place-management/place-management').then(
            (m) => m.PlaceManagement,
          ),
      },
      {
        path: 'documents/upload',
        loadComponent: () =>
          import('./features/documents/pages/document-upload/document-upload').then(
            (m) => m.DocumentUpload,
          ),
      },
      {
        path: 'conversations',
        loadComponent: () =>
          import('./features/conversations/pages/conversation-list/conversation-list').then(
            (m) => m.ConversationList,
          ),
      },
      {
        path: 'conversations/ai-model',
        canActivate: [permissionGuard('conversations.write')],
        loadComponent: () =>
          import('./features/ai-models/pages/ai-model-list/ai-model-list').then(
            (m) => m.AiModelList,
          ),
      },
      {
        path: 'audit',
        canActivate: [permissionGuard('audit.read')],
        loadComponent: () =>
          import('./features/audit/pages/audit-log/audit-log').then((m) => m.AuditLog),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
