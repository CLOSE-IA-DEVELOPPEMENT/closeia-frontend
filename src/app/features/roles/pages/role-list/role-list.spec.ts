import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { provideI18n } from '../../../../core/i18n/provide-i18n';
import { Auth } from '../../../../core/auth/auth';
import { RolesService } from '../../services/roles.service';
import { ManagedRole } from '../../models/role.model';
import { RoleList } from './role-list';

describe('RoleList', () => {
  let component: RoleList;
  let fixture: ComponentFixture<RoleList>;
  const remove = vi.fn(() => of({ id: 'role-1', name: 'Bibliothécaire' }));

  beforeEach(async () => {
    const rolesApi = {
      list: () => of({ data: [], permissions: [], documentScopes: [] }),
      create: () => of({}),
      update: () => of({}),
      remove,
    };

    await TestBed.configureTestingModule({
      imports: [RoleList],
      providers: [
        provideI18n(),
        { provide: RolesService, useValue: rolesApi },
        { provide: Auth, useValue: { hasPermission: () => true } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RoleList);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('deletes a custom role only after confirmation, never a system role', () => {
    const role = { id: 'role-1', name: 'Bibliothécaire', isSystem: false } as ManagedRole;
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    component.remove(role);
    component.remove({ ...role, isSystem: true });
    expect(remove).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    component.remove(role);
    expect(remove).toHaveBeenCalledWith('role-1');
    confirm.mockRestore();
  });
});
