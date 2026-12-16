import React, { createContext, useContext, useState, useMemo, useEffect } from 'react';
import { useOptionalAuth } from '../../auth/context/AuthContext';
import { vendorApi } from '../../vendor/services/vendorApi';
import { vendorFloorApi, FloorLeaveView, LeaveCategory } from '../services/vendorFloorApi';

export type EmployeeRole = 'MANAGER' | 'BILLER' | 'ORDERS' | 'INVENTORY' | 'CUSTOM';

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeRole: string;
  type: string; // 'Casual Leave' | 'Sick Leave' | 'Emergency' | 'Shift Swap'
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  appliedOn: string;
  rejectionReason?: string;
  reviewedBy?: 'Manager' | 'Vendor';
  reviewedAt?: string;
}

export const isLeaveReasonRequired = (leaveType: string): boolean => {
  if (!leaveType) return true;
  const normalized = leaveType.toLowerCase().trim();
  if (normalized.includes('sick') || normalized.includes('emergency')) {
    return false;
  }
  return true;
};

export const INITIAL_LEAVE_REQUESTS: LeaveRequest[] = [
  {
    id: 'leave-1',
    employeeId: 'emp-2',
    employeeName: 'Priya Patel',
    employeeRole: 'Offline Cashier & Biller',
    type: 'Casual Leave',
    startDate: 'Thu, 29 Oct 2026',
    endDate: 'Fri, 30 Oct 2026',
    days: 2,
    reason: 'Family wedding out of town',
    status: 'Pending',
    appliedOn: 'Today',
  },
  {
    id: 'leave-2',
    employeeId: 'emp-3',
    employeeName: 'Amit Kumar',
    employeeRole: 'Online Orders Specialist',
    type: 'Sick Leave',
    startDate: 'Mon, 12 Oct 2026',
    endDate: 'Mon, 12 Oct 2026',
    days: 1,
    reason: '',
    status: 'Approved',
    appliedOn: '12 Oct 2026',
    reviewedBy: 'Manager',
    reviewedAt: '12 Oct 2026',
  },
  {
    id: 'leave-3',
    employeeId: 'emp-4',
    employeeName: 'Vikram Singh',
    employeeRole: 'Inventory & Stock Manager',
    type: 'Emergency',
    startDate: 'Wed, 21 Oct 2026',
    endDate: 'Wed, 21 Oct 2026',
    days: 1,
    reason: '',
    status: 'Approved',
    appliedOn: '21 Oct 2026',
    reviewedBy: 'Vendor',
    reviewedAt: '21 Oct 2026',
  },
  {
    id: 'leave-4',
    employeeId: 'emp-5',
    employeeName: 'Sneha Roy',
    employeeRole: 'Floor Supervisor',
    type: 'Casual Leave',
    startDate: 'Sat, 17 Oct 2026',
    endDate: 'Sat, 17 Oct 2026',
    days: 1,
    reason: 'Personal leisure trip',
    status: 'Rejected',
    rejectionReason: 'Saturday evening peak hours — mandatory floor supervision required.',
    appliedOn: '15 Oct 2026',
    reviewedBy: 'Manager',
    reviewedAt: '16 Oct 2026',
  },
];

export interface CrudProductsPermissions {
  view: boolean;   // View product catalog, prices & aisle locations
  create: boolean; // Add new product SKU to store catalog
  update: boolean; // Adjust shelf stock & edit price tags
  delete: boolean; // Delete or archive product SKU
}

export interface CrudBillingPermissions {
  view: boolean;   // View POS counter billing register & receipts
  create: boolean; // Create new walk-in bills & collect payment
  update: boolean; // Edit cart quantities & apply discounts
  delete: boolean; // Void or cancel bill transaction
}

export interface CrudOrdersPermissions {
  view: boolean;   // View online customer orders queue
  create: boolean; // Process / pick & pack order items
  update: boolean; // Dispatch / hand over to delivery boys
  delete: boolean; // Reject or cancel order items
}

export interface CrudStaffPermissions {
  view: boolean;   // View store staff list & shift schedule
  manage: boolean; // Add, configure permissions, or remove staff members
}

export interface EmployeePermissions {
  products: CrudProductsPermissions;
  billing: CrudBillingPermissions;
  orders: CrudOrdersPermissions;
  staff: CrudStaffPermissions;
  earningsView?: boolean;
  ridersManage?: boolean;
  storeManage?: boolean;
  rawPermissions?: string[];

  // Backwards-compatible convenience helpers
  canManageOrders: boolean;
  canCreateBills: boolean;
  canManageInventory: boolean;
  canManageStaff: boolean;
}

export function permissionsArrayToCrud(perms: string[]): EmployeePermissions {
  const set = new Set(perms);
  return createPermissions({
    products: {
      view: set.has('products.view'),
      create: set.has('products.manage'),
      update: set.has('products.manage') || set.has('inventory.adjust'),
      delete: set.has('products.manage'),
    },
    billing: {
      view: set.has('billing.view'),
      create: set.has('billing.create'),
      update: set.has('billing.create'),
      delete: set.has('billing.void'),
    },
    orders: {
      view: set.has('orders.view'),
      create: set.has('orders.update'),
      update: set.has('orders.update'),
      delete: set.has('orders.update'),
    },
    staff: {
      view: set.has('staff.manage'),
      manage: set.has('staff.manage'),
    },
    earningsView: set.has('earnings.view'),
    ridersManage: set.has('riders.manage'),
    storeManage: set.has('store.manage'),
    rawPermissions: Array.from(set),
  });
}

export function crudToPermissionsArray(crud: EmployeePermissions): string[] {
  const out = new Set<string>(crud.rawPermissions || []);
  const toggle = (perm: string, on: boolean) => {
    if (on) out.add(perm);
    else out.delete(perm);
  };
  toggle('products.view', crud.products.view);
  toggle('products.manage', crud.products.create || crud.products.delete);
  toggle('inventory.adjust', crud.products.update);
  toggle('billing.view', crud.billing.view);
  toggle('billing.create', crud.billing.create || crud.billing.update);
  toggle('billing.void', crud.billing.delete);
  toggle('orders.view', crud.orders.view);
  toggle('orders.update', crud.orders.create || crud.orders.update || crud.orders.delete);
  toggle('staff.manage', crud.staff.manage);
  if (crud.earningsView !== undefined) toggle('earnings.view', crud.earningsView);
  if (crud.ridersManage !== undefined) toggle('riders.manage', crud.ridersManage);
  if (crud.storeManage !== undefined) toggle('store.manage', crud.storeManage);
  return Array.from(out);
}

export function createPermissions(crud: {
  products?: Partial<CrudProductsPermissions>;
  billing?: Partial<CrudBillingPermissions>;
  orders?: Partial<CrudOrdersPermissions>;
  staff?: Partial<CrudStaffPermissions>;
  earningsView?: boolean;
  ridersManage?: boolean;
  storeManage?: boolean;
  rawPermissions?: string[];
}): EmployeePermissions {
  const products: CrudProductsPermissions = {
    view: !!crud.products?.view,
    create: !!crud.products?.create,
    update: !!crud.products?.update,
    delete: !!crud.products?.delete,
  };
  const billing: CrudBillingPermissions = {
    view: !!crud.billing?.view,
    create: !!crud.billing?.create,
    update: !!crud.billing?.update,
    delete: !!crud.billing?.delete,
  };
  const orders: CrudOrdersPermissions = {
    view: !!crud.orders?.view,
    create: !!crud.orders?.create,
    update: !!crud.orders?.update,
    delete: !!crud.orders?.delete,
  };
  const staff: CrudStaffPermissions = {
    view: !!crud.staff?.view,
    manage: !!crud.staff?.manage,
  };

  return {
    products,
    billing,
    orders,
    staff,
    earningsView: crud.earningsView,
    ridersManage: crud.ridersManage,
    storeManage: crud.storeManage,
    rawPermissions: crud.rawPermissions,
    canManageOrders: orders.view || orders.create || orders.update,
    canCreateBills: billing.view || billing.create,
    canManageInventory: products.view || products.create || products.update,
    canManageStaff: staff.manage,
  };
}

export interface StoreEmployee {
  id: string;
  name: string;
  phone: string;
  role: EmployeeRole;
  roleTitle: string;
  avatarText: string;
  avatarUrl?: string;
  status: 'Active' | 'On Break' | 'Offline';
  shift: string;
  permissions: EmployeePermissions;
  isCustomRole?: boolean;
}

export const ROLE_PERMISSIONS: Record<EmployeeRole, EmployeePermissions> = {
  MANAGER: createPermissions({
    products: { view: true, create: true, update: true, delete: true },
    billing: { view: true, create: true, update: true, delete: true },
    orders: { view: true, create: true, update: true, delete: true },
    staff: { view: true, manage: true },
  }),
  BILLER: createPermissions({
    products: { view: false, create: false, update: false, delete: false },
    billing: { view: true, create: true, update: true, delete: false },
    orders: { view: false, create: false, update: false, delete: false },
    staff: { view: false, manage: false },
  }),
  ORDERS: createPermissions({
    products: { view: false, create: false, update: false, delete: false },
    billing: { view: false, create: false, update: false, delete: false },
    orders: { view: true, create: true, update: true, delete: false },
    staff: { view: false, manage: false },
  }),
  INVENTORY: createPermissions({
    products: { view: true, create: true, update: true, delete: true },
    billing: { view: false, create: false, update: false, delete: false },
    orders: { view: false, create: false, update: false, delete: false },
    staff: { view: false, manage: false },
  }),
  CUSTOM: createPermissions({
    products: { view: false, create: false, update: false, delete: false },
    billing: { view: false, create: false, update: false, delete: false },
    orders: { view: false, create: false, update: false, delete: false },
    staff: { view: false, manage: false },
  }),
};

export const INITIAL_STAFF_MEMBERS: StoreEmployee[] = [
  {
    id: 'emp-1',
    name: 'Rahul Sharma',
    phone: '+91 98765 43210',
    role: 'MANAGER',
    roleTitle: 'Store Manager',
    avatarText: 'RS',
    status: 'Active',
    shift: 'Full Day (09:00 AM – 08:00 PM)',
    permissions: ROLE_PERMISSIONS.MANAGER,
  },
  {
    id: 'emp-2',
    name: 'Priya Patel',
    phone: '+91 87654 32109',
    role: 'BILLER',
    roleTitle: 'Offline Cashier & Biller',
    avatarText: 'PP',
    status: 'Active',
    shift: 'Morning Shift (10:00 AM – 06:00 PM)',
    permissions: ROLE_PERMISSIONS.BILLER,
  },
  {
    id: 'emp-3',
    name: 'Amit Kumar',
    phone: '+91 76543 21098',
    role: 'ORDERS',
    roleTitle: 'Online Orders Specialist',
    avatarText: 'AK',
    status: 'Active',
    shift: 'Fulfillment Shift (08:00 AM – 04:00 PM)',
    permissions: ROLE_PERMISSIONS.ORDERS,
  },
  {
    id: 'emp-4',
    name: 'Vikram Singh',
    phone: '+91 54321 09876',
    role: 'INVENTORY',
    roleTitle: 'Inventory & Stock Manager',
    avatarText: 'VS',
    status: 'Active',
    shift: 'Floor Shift (11:00 AM – 07:00 PM)',
    permissions: ROLE_PERMISSIONS.INVENTORY,
  },
  {
    id: 'emp-5',
    name: 'Sneha Roy',
    phone: '+91 65432 10987',
    role: 'CUSTOM',
    roleTitle: 'Floor Supervisor',
    avatarText: 'SR',
    status: 'Active',
    shift: 'Evening Shift (02:00 PM – 10:00 PM)',
    permissions: createPermissions({
      products: { view: true, create: true, update: true, delete: false },
      billing: { view: true, create: false, update: false, delete: false },
      orders: { view: true, create: true, update: false, delete: false },
      staff: { view: true, manage: false },
    }),
    isCustomRole: true,
  },
];

interface StaffRoleContextType {
  currentEmployee: StoreEmployee;
  allStaff: StoreEmployee[];
  switchEmployee: (employeeId: string) => void;
  updateEmployeePermissions: (
    employeeId: string,
    permissions: Partial<EmployeePermissions>,
    role?: EmployeeRole,
    customRoleTitle?: string
  ) => void;
  addStaffMember: (
    newStaff: Omit<StoreEmployee, 'id' | 'permissions' | 'avatarText'> & {
      permissions?: EmployeePermissions;
      password?: string;
      email?: string;
    }
  ) => Promise<void> | void;
  removeStaffMember: (employeeId: string) => Promise<void> | void;
  leaveRequests: LeaveRequest[];
  pendingLeaveCount: number;
  applyLeaveRequest: (
    request: Omit<LeaveRequest, 'id' | 'status' | 'appliedOn'>
  ) => Promise<void> | void;
  approveLeaveRequest: (requestId: string, reviewer?: 'Manager' | 'Vendor') => Promise<void> | void;
  rejectLeaveRequest: (
    requestId: string,
    rejectionReason: string,
    reviewer?: 'Manager' | 'Vendor'
  ) => Promise<void> | void;
  refreshTeam: () => Promise<void>;
}

const StaffRoleContext = createContext<StaffRoleContextType>({
  currentEmployee: INITIAL_STAFF_MEMBERS[0],
  allStaff: INITIAL_STAFF_MEMBERS,
  switchEmployee: () => {},
  updateEmployeePermissions: () => {},
  addStaffMember: () => {},
  removeStaffMember: () => {},
  leaveRequests: INITIAL_LEAVE_REQUESTS,
  pendingLeaveCount: 1,
  applyLeaveRequest: () => {},
  approveLeaveRequest: () => {},
  rejectLeaveRequest: () => {},
  refreshTeam: async () => {},
});

function mapLeaveViewToUi(l: FloorLeaveView): LeaveRequest {
  const statusMap: Record<string, LeaveRequest['status']> = {
    pending: 'Pending',
    approved: 'Approved',
    rejected: 'Rejected',
  };
  return {
    id: l.id,
    employeeId: l.staff?.id || '',
    employeeName: l.staff?.name || 'Employee',
    employeeRole: 'Store Staff',
    type: l.category.charAt(0).toUpperCase() + l.category.slice(1) + ' Leave',
    startDate: l.from,
    endDate: l.to,
    days: l.days,
    reason: l.reason,
    status: statusMap[l.status] || 'Pending',
    appliedOn: l.createdAt ? new Date(l.createdAt).toLocaleDateString() : 'Recently',
    rejectionReason: l.decisionNote || undefined,
    reviewedAt: l.decidedAt ? new Date(l.decidedAt).toLocaleDateString() : undefined,
  };
}

function mapStaffRolePreset(raw?: string | null): EmployeeRole {
  const upper = (raw || '').toUpperCase();
  if (upper === 'MANAGER' || upper === 'BILLER' || upper === 'ORDERS' || upper === 'INVENTORY' || upper === 'CUSTOM') {
    return upper;
  }
  return 'CUSTOM';
}

export const StaffRoleProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const auth = useOptionalAuth();
  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const authUser = auth?.user || null;

  const [allStaff, setAllStaff] =
    useState<StoreEmployee[]>(INITIAL_STAFF_MEMBERS);
  const [currentEmployeeId, setCurrentEmployeeId] = useState<string>('emp-1');
  const [leaveRequests, setLeaveRequests] =
    useState<LeaveRequest[]>(INITIAL_LEAVE_REQUESTS);

  const refreshTeam = React.useCallback(async () => {
    if (!isAuthenticated) {
      setAllStaff(INITIAL_STAFF_MEMBERS);
      setLeaveRequests(INITIAL_LEAVE_REQUESTS);
      setCurrentEmployeeId('emp-1');
      return;
    }
    try {
      const [identity, directory] = await Promise.all([
        vendorApi.getMyVendorIdentity(),
        vendorFloorApi.getTeamDirectory().catch(() => []),
      ]);
      const isOwnerOrManager =
        identity.role === 'vendor' || (identity.permissions || []).includes('staff.manage');
      const [staffRows, leavesPage] = await Promise.all([
        isOwnerOrManager ? vendorApi.listStaff().catch(() => []) : Promise.resolve([]),
        vendorFloorApi
          .listLeaves({ scope: isOwnerOrManager ? 'all' : 'mine', limit: 50 })
          .catch(() => ({ data: [] as FloorLeaveView[] })),
      ]);

      const staffById = new Map(staffRows.map((s) => [s.id, s]));
      const mappedEmployees: StoreEmployee[] = [];

      if (directory.length > 0) {
        for (const member of directory) {
          const staffDetail = staffById.get(member.id);
          const role = member.isOwner
            ? 'MANAGER'
            : mapStaffRolePreset(staffDetail?.staffRole || member.staffRole);
          const perms = member.isOwner
            ? ROLE_PERMISSIONS.MANAGER
            : staffDetail?.permissions
              ? permissionsArrayToCrud(staffDetail.permissions)
              : member.id === identity.userId
                ? permissionsArrayToCrud(identity.permissions || [])
                : ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS.CUSTOM;
          const initials = member.name
            .split(' ')
            .map((p) => p[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
          mappedEmployees.push({
            id: member.id,
            name: member.name,
            phone: member.phone || '',
            role,
            roleTitle: member.isOwner
              ? 'Store Owner'
              : member.staffRole || role,
            avatarText: initials || 'ST',
            status: member.onShift ? 'Active' : 'Offline',
            shift: member.shiftLabel || 'Standard Shift',
            permissions: perms,
            isCustomRole: role === 'CUSTOM',
          });
        }
      } else {
        for (const s of staffRows) {
          const role = mapStaffRolePreset(s.staffRole);
          const initials = s.name
            .split(' ')
            .map((p) => p[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
          mappedEmployees.push({
            id: s.id,
            name: s.name,
            phone: s.phone,
            role,
            roleTitle: s.staffRole,
            avatarText: initials || 'ST',
            status: s.status === 'active' ? 'Active' : 'Offline',
            shift: s.shiftLabel || 'Standard Shift',
            permissions: permissionsArrayToCrud(s.permissions || []),
            isCustomRole: role === 'CUSTOM',
          });
        }
      }

      if (!mappedEmployees.some((e) => e.id === identity.userId) && authUser) {
        const role = identity.role === 'vendor' ? 'MANAGER' : mapStaffRolePreset(identity.staffRole);
        const initials = (authUser.name || 'User')
          .split(' ')
          .map((p) => p[0])
          .join('')
          .toUpperCase()
          .slice(0, 2);
        mappedEmployees.unshift({
          id: identity.userId,
          name: authUser.name || 'Store Member',
          phone: authUser.phone || '',
          role,
          roleTitle: identity.role === 'vendor' ? 'Store Owner' : identity.staffRole || 'Staff',
          avatarText: initials || 'ST',
          status: 'Active',
          shift: 'Active Shift',
          permissions:
            identity.role === 'vendor'
              ? ROLE_PERMISSIONS.MANAGER
              : permissionsArrayToCrud(identity.permissions || []),
        });
      }

      if (mappedEmployees.length > 0) {
        setAllStaff(mappedEmployees);
        setCurrentEmployeeId(identity.userId);
      }
      setLeaveRequests((leavesPage.data || []).map(mapLeaveViewToUi));
    } catch {
      // Retain existing state if refresh fails temporarily
    }
  }, [isAuthenticated, authUser]);

  useEffect(() => {
    refreshTeam();
  }, [refreshTeam]);

  const pendingLeaveCount = useMemo(
    () => leaveRequests.filter((r) => r.status === 'Pending').length,
    [leaveRequests]
  );

  const applyLeaveRequest = async (
    request: Omit<LeaveRequest, 'id' | 'status' | 'appliedOn'>
  ) => {
    if (isAuthenticated) {
      const catLower = request.type.toLowerCase();
      const category: LeaveCategory = catLower.includes('sick')
        ? 'sick'
        : catLower.includes('earned')
          ? 'earned'
          : catLower.includes('unpaid')
            ? 'unpaid'
            : catLower.includes('casual')
              ? 'casual'
              : 'other';
      const created = await vendorFloorApi.applyLeave({
        category,
        from: request.startDate,
        to: request.endDate,
        reason: request.reason || 'Personal leave',
      });
      setLeaveRequests((prev) => [mapLeaveViewToUi(created), ...prev]);
      return;
    }
    const newRecord: LeaveRequest = {
      ...request,
      id: `leave-${Date.now()}`,
      status: 'Pending',
      appliedOn: 'Today',
    };
    setLeaveRequests((prev) => [newRecord, ...prev]);
  };

  const approveLeaveRequest = async (
    requestId: string,
    reviewer: 'Manager' | 'Vendor' = 'Manager'
  ) => {
    if (isAuthenticated) {
      const updated = await vendorFloorApi.approveLeave(requestId);
      setLeaveRequests((prev) =>
        prev.map((r) => (r.id === requestId ? mapLeaveViewToUi(updated) : r)),
      );
      return;
    }
    setLeaveRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'Approved',
              reviewedBy: reviewer,
              reviewedAt: 'Today',
            }
          : r
      )
    );
  };

  const rejectLeaveRequest = async (
    requestId: string,
    rejectionReason: string,
    reviewer: 'Manager' | 'Vendor' = 'Manager'
  ) => {
    if (isAuthenticated) {
      const updated = await vendorFloorApi.rejectLeave(requestId, rejectionReason.trim());
      setLeaveRequests((prev) =>
        prev.map((r) => (r.id === requestId ? mapLeaveViewToUi(updated) : r)),
      );
      return;
    }
    setLeaveRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'Rejected',
              rejectionReason: rejectionReason.trim(),
              reviewedBy: reviewer,
              reviewedAt: 'Today',
            }
          : r
      )
    );
  };

  const currentEmployee =
    allStaff.find((e) => e.id === currentEmployeeId) || allStaff[0];

  const switchEmployee = (employeeId: string) => {
    const exists = allStaff.find((e) => e.id === employeeId);
    if (exists) {
      setCurrentEmployeeId(employeeId);
    }
  };

  const updateEmployeePermissions = (
    employeeId: string,
    permissions: Partial<EmployeePermissions>,
    role?: EmployeeRole,
    customRoleTitle?: string
  ) => {
    let nextFullPerms: EmployeePermissions | null = null;
    let nextRole: EmployeeRole | undefined = role;
    setAllStaff((prev) =>
      prev.map((emp) => {
        if (emp.id === employeeId) {
          const updatedRole = role || emp.role;
          nextRole = updatedRole;
          const mergedProducts = {
            ...emp.permissions.products,
            ...(permissions.products || {}),
          };
          const mergedBilling = {
            ...emp.permissions.billing,
            ...(permissions.billing || {}),
          };
          const mergedOrders = {
            ...emp.permissions.orders,
            ...(permissions.orders || {}),
          };
          const mergedStaff = {
            ...emp.permissions.staff,
            ...(permissions.staff || {}),
          };

          const fullPermissions = createPermissions({
            products: mergedProducts,
            billing: mergedBilling,
            orders: mergedOrders,
            staff: mergedStaff,
            earningsView: emp.permissions.earningsView,
            ridersManage: emp.permissions.ridersManage,
            storeManage: emp.permissions.storeManage,
            rawPermissions: emp.permissions.rawPermissions,
          });
          nextFullPerms = fullPermissions;

          let roleTitle = emp.roleTitle;
          if (updatedRole === 'CUSTOM') {
            roleTitle = customRoleTitle || emp.roleTitle || 'Custom Role';
          } else if (role) {
            roleTitle =
              updatedRole === 'MANAGER'
                ? 'Store Manager'
                : updatedRole === 'BILLER'
                ? 'Offline Cashier & Biller'
                : updatedRole === 'ORDERS'
                ? 'Online Orders Specialist'
                : 'Inventory & Stock Manager';
          }

          return {
            ...emp,
            role: updatedRole,
            roleTitle,
            isCustomRole: updatedRole === 'CUSTOM',
            permissions: fullPermissions,
          };
        }
        return emp;
      })
    );
    if (isAuthenticated && nextFullPerms) {
      vendorApi
        .updateStaff(employeeId, {
          staffRole: nextRole || 'CUSTOM',
          ...(nextRole === 'CUSTOM'
            ? { permissions: crudToPermissionsArray(nextFullPerms) }
            : {}),
        })
        .catch(() => {});
    }
  };

  const addStaffMember = async (
    newStaff: Omit<StoreEmployee, 'id' | 'permissions' | 'avatarText'> & {
      permissions?: EmployeePermissions;
      password?: string;
      email?: string;
    }
  ) => {
    const role = newStaff.role;
    const permissions =
      newStaff.permissions || ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS.CUSTOM;

    if (isAuthenticated) {
      const cleanPhone = newStaff.phone.replace(/\D/g, '').slice(-10);
      const createdApi = await vendorApi.createStaff({
        name: newStaff.name.trim(),
        phone: cleanPhone,
        ...(newStaff.email?.trim() ? { email: newStaff.email.trim() } : {}),
        password: newStaff.password?.trim() || 'SmartMart@2026',
        staffRole: role,
        ...(role === 'CUSTOM' ? { permissions: crudToPermissionsArray(permissions) } : {}),
        ...(newStaff.shift ? { shiftLabel: newStaff.shift } : {}),
      });
      const initials = createdApi.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
      const created: StoreEmployee = {
        id: createdApi.id,
        name: createdApi.name,
        phone: createdApi.phone,
        role: mapStaffRolePreset(createdApi.staffRole),
        roleTitle: createdApi.staffRole,
        avatarText: initials || 'ST',
        status: 'Active',
        shift: createdApi.shiftLabel || newStaff.shift,
        permissions: permissionsArrayToCrud(createdApi.permissions || []),
        isCustomRole: createdApi.staffRole === 'CUSTOM',
      };
      setAllStaff((prev) => [...prev, created]);
      return;
    }

    const id = `emp-${Date.now()}`;
    const initials = newStaff.name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

    const created: StoreEmployee = {
      ...newStaff,
      id,
      avatarText: initials || 'ST',
      permissions,
      isCustomRole: role === 'CUSTOM',
    };

    setAllStaff((prev) => [...prev, created]);
  };

  const removeStaffMember = async (employeeId: string) => {
    if (isAuthenticated) {
      await vendorApi.deleteStaff(employeeId);
    }
    setAllStaff((prev) => prev.filter((emp) => emp.id !== employeeId));
  };

  return (
    <StaffRoleContext.Provider
      value={{
        currentEmployee,
        allStaff,
        switchEmployee,
        updateEmployeePermissions,
        addStaffMember,
        removeStaffMember,
        leaveRequests,
        pendingLeaveCount,
        applyLeaveRequest,
        approveLeaveRequest,
        rejectLeaveRequest,
        refreshTeam,
      }}
    >
      {children}
    </StaffRoleContext.Provider>
  );
};

export const useStaffRole = () => useContext(StaffRoleContext);
