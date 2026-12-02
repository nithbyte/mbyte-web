"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { useFilterStore } from "@/store";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AtWorkBadge } from "@/components/ui/at-work-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import {
  useMRList,
  useManagers,
  useTerritories,
  useCurrentUser,
  useCreateUser,
  useOrganizations,
  useUserList,
  useUpdateMRTerritory,
  useMRTerritories,
  useAssignTerritories,
  useSetPrimaryTerritory,
  useRevokeTerritory,
  useCreateTerritory,
  useChangeRole,
  useUpdateUserStatus,
} from "@/hooks";
import { formatCurrency } from "@/lib/utils";
import { normalizeRole, getRoleLabel } from "@/types";
import { Modal } from "@/components/ui/dialog";
import {
  Users,
  Search,
  MapPin,
  TrendingUp,
  TrendingDown,
  Target,
  ArrowRight,
  Filter,
  RotateCcw,
  Plus,
  Building,
  CheckCircle2,
  AlertCircle,
  Shield,
  ShieldCheck,
  UserMinus,
  Layers,
  Edit3,
  Star,
  Trash2,
  History,
  UserX,
  UserCheck,
} from "lucide-react";

export default function FieldForcePage() {
  const { data: currentUser } = useCurrentUser();
  const canonicalRole = normalizeRole(currentUser?.role);
  const createUserMutation = useCreateUser();
  const updateTerritoryMutation = useUpdateMRTerritory();
  const { data: organizations } = useOrganizations(undefined, {
    enabled: canonicalRole === "SUPER_ADMIN",
  });
  const { data: userList, isLoading: isUsersLoading, refetch: refetchUsers } = useUserList();

  const { selectedTerritoryId } = useFilterStore();
  const [search, setSearch] = useState("");
  const [selectedOrgId, setSelectedOrgId] = useState("ALL");
  const [lastSelectedOrgId, setLastSelectedOrgId] = useState("");
  const [territoryId, setTerritoryId] = useState(selectedTerritoryId || "ALL");

  useEffect(() => {
    setTerritoryId(selectedTerritoryId || "ALL");
  }, [selectedTerritoryId]);
  const [managerId, setManagerId] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [performance, setPerformance] = useState<"ALL" | "ON_TRACK" | "BELOW_TARGET" | "AHEAD">("ALL");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const orgParam = new URLSearchParams(window.location.search).get("orgId");
      if (orgParam) {
        setSelectedOrgId(orgParam);
        setLastSelectedOrgId(orgParam);
      }
    }
  }, []);

  // Provision User Modal state
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [userForm, setUserForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "Password123!",
    phone: "",
    role: "MR",
    organizationId: "",
    territoryId: "",
    managerId: "",
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Assign Territory Modal state (Company Admin only)
  const [isAssignTerritoryOpen, setIsAssignTerritoryOpen] = useState(false);
  const [selectedRepForTerritory, setSelectedRepForTerritory] = useState<{
    id: string;
    name: string;
    currentTerritoryId?: string;
    currentManagerId?: string;
    designation?: string;
    employeeId?: string;
    assignedTerritories?: any[];
  } | null>(null);
  const [targetTerritoryId, setTargetTerritoryId] = useState("");
  const [targetManagerId, setTargetManagerId] = useState("");
  const [additionalTerritoryId, setAdditionalTerritoryId] = useState("");
  const [territoryAssignSuccess, setTerritoryAssignSuccess] = useState<string | null>(null);
  const [territoryAssignError, setTerritoryAssignError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const {
    data: repTerritories,
    refetch: refetchRepTerritories,
    isLoading: isLoadingRepTerritories,
  } = useMRTerritories(selectedRepForTerritory?.id || "");
  const assignTerritoriesMutation = useAssignTerritories();
  const setPrimaryTerritoryMutation = useSetPrimaryTerritory();
  const revokeTerritoryMutation = useRevokeTerritory();

  // Add Territory Modal state (Company Admin)
  const createTerritoryMutation = useCreateTerritory();
  const [isAddTerritoryOpen, setIsAddTerritoryOpen] = useState(false);
  const [territoryForm, setTerritoryForm] = useState({
    name: "",
    code: "",
    zone: "South",
    region: "",
    headquarters: "",
    area: "",
    description: "",
  });
  const [territoryFormError, setTerritoryFormError] = useState<string | null>(null);
  const [territoryFormSuccess, setTerritoryFormSuccess] = useState<string | null>(null);

  // Role Transition Modal state (Company Admin only)
  const changeRoleMutation = useChangeRole();
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [selectedRepForRole, setSelectedRepForRole] = useState<{
    id: string;
    userId?: string;
    name: string;
    employeeId: string;
    currentRole: string;
    targetRole: "MANAGER" | "MR";
    designation: string;
  } | null>(null);
  const [roleModalDesignation, setRoleModalDesignation] = useState("");
  const [roleModalError, setRoleModalError] = useState<string | null>(null);
  const [roleModalSuccess, setRoleModalSuccess] = useState<string | null>(null);

  const handleOpenRoleModal = (mr: any, targetRole: "MANAGER" | "MR") => {
    const currentRole = mr.role === "MANAGER" || mr.designation?.toLowerCase().includes("manager") ? "MANAGER" : "MR";
    const defaultDesignation = targetRole === "MANAGER" ? "Area Sales Manager" : "Medical Representative";
    setSelectedRepForRole({
      id: mr.id,
      userId: mr.userId,
      name: mr.name,
      employeeId: mr.employeeId,
      currentRole,
      targetRole,
      designation: defaultDesignation,
    });
    setRoleModalDesignation(defaultDesignation);
    setRoleModalError(null);
    setRoleModalSuccess(null);
    setIsRoleModalOpen(true);
  };

  const handleConfirmRoleChange = async () => {
    if (!selectedRepForRole) return;
    setRoleModalError(null);
    try {
      await changeRoleMutation.mutateAsync({
        mrId: selectedRepForRole.id,
        userId: selectedRepForRole.userId,
        role: selectedRepForRole.targetRole,
        designation: roleModalDesignation.trim() || undefined,
      });
      setRoleModalSuccess(
        `Successfully ${selectedRepForRole.targetRole === "MANAGER" ? "promoted" : "demoted"} ${selectedRepForRole.name} to ${selectedRepForRole.targetRole === "MANAGER" ? "Manager" : "Medical Representative"}.`
      );
      refetchMRs();
      refetchUsers();
      setTimeout(() => {
        setIsRoleModalOpen(false);
        setSelectedRepForRole(null);
        setRoleModalSuccess(null);
      }, 1200);
    } catch (err: any) {
      setRoleModalError(err?.message || "Failed to update role. Please verify network or credentials.");
    }
  };

  const updateUserStatusMutation = useUpdateUserStatus();
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [selectedUserForStatus, setSelectedUserForStatus] = useState<{
    id: string;
    name: string;
    email: string;
    role?: string;
    organizationName?: string;
    currentStatus: string;
    targetStatus: "ACTIVE" | "INACTIVE";
  } | null>(null);
  const [statusModalError, setStatusModalError] = useState<string | null>(null);
  const [statusModalSuccess, setStatusModalSuccess] = useState<string | null>(null);

  const handleOpenStatusModal = (
    user: { id: string; firstName?: string; lastName?: string; name?: string; email: string; role?: string; organizationName?: string; status?: string; companyName?: string },
    targetStatus: "ACTIVE" | "INACTIVE"
  ) => {
    const name = user.name || `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email;
    const org = organizations?.find((o) => o.id === (user as any).organizationId)?.name || user.organizationName || user.companyName || "Company";
    setSelectedUserForStatus({
      id: user.id,
      name,
      email: user.email,
      role: user.role,
      organizationName: org,
      currentStatus: user.status || "ACTIVE",
      targetStatus,
    });
    setStatusModalError(null);
    setStatusModalSuccess(null);
    setIsStatusModalOpen(true);
  };

  const handleConfirmStatusChange = async () => {
    if (!selectedUserForStatus) return;
    setStatusModalError(null);
    setStatusModalSuccess(null);
    try {
      await updateUserStatusMutation.mutateAsync({
        userId: selectedUserForStatus.id,
        status: selectedUserForStatus.targetStatus,
      });
      const verb = selectedUserForStatus.targetStatus === "ACTIVE" ? "activated" : "deactivated";
      setStatusModalSuccess(`Account for ${selectedUserForStatus.name} has been ${verb} successfully.`);
      refetchUsers();
      refetchMRs();
      setTimeout(() => {
        setIsStatusModalOpen(false);
        setSelectedUserForStatus(null);
        setStatusModalSuccess(null);
      }, 1200);
    } catch (err: any) {
      setStatusModalError(err?.message || "Failed to update account status.");
    }
  };

  const companyOrgId =
    canonicalRole === "SUPER_ADMIN"
      ? undefined
      : currentUser?.organizationId || currentUser?.organization?.id || undefined;
  const { data: territories, refetch: refetchTerritories } = useTerritories(companyOrgId);
  const { data: managers } = useManagers(companyOrgId);
  const { data: mrList, isLoading: isMRLoading, refetch: refetchMRs } = useMRList({
    search,
    organizationId: companyOrgId,
    territoryId: territoryId !== "ALL" ? territoryId : undefined,
    managerId,
    status,
    performance,
  });

  const handleOpenAddUser = () => {
    const preferredOrgId =
      canonicalRole === "SUPER_ADMIN"
        ? selectedOrgId !== "ALL"
          ? selectedOrgId
          : lastSelectedOrgId || ""
        : currentUser?.organizationId || currentUser?.organization?.id || "";

    setUserForm({
      firstName: "",
      lastName: "",
      email: "",
      password: "Password123!",
      phone: "",
      role: canonicalRole === "SUPER_ADMIN" ? "ADMIN" : "MR",
      organizationId: preferredOrgId,
      territoryId: territories?.[0]?.id || "",
      managerId: "",
    });
    setFormError(null);
    setFormSuccess(null);
    setIsAddUserOpen(true);
  };

  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!userForm.firstName.trim() || !userForm.lastName.trim() || !userForm.email.trim()) {
      setFormError("First Name, Last Name, and Email are required.");
      return;
    }

    if (canonicalRole === "SUPER_ADMIN" && !userForm.organizationId) {
      setFormError("Please select the Target Company Organization for this user.");
      return;
    }

    try {
      const targetOrgId =
        canonicalRole === "SUPER_ADMIN"
          ? userForm.organizationId
          : currentUser?.organizationId || currentUser?.organization?.id || userForm.organizationId || undefined;

      await createUserMutation.mutateAsync({
        ...userForm,
        firstName: userForm.firstName.trim(),
        lastName: userForm.lastName.trim(),
        email: userForm.email.trim().toLowerCase(),
        phone: userForm.phone.trim() || undefined,
        organizationId: targetOrgId,
        // Super Admin does NOT assign territory - territory is assigned by Company Admin
        territoryId: canonicalRole === "SUPER_ADMIN" ? undefined : (userForm.territoryId || undefined),
        managerId: canonicalRole === "SUPER_ADMIN" ? undefined : (userForm.managerId || undefined),
      });

      if (canonicalRole === "SUPER_ADMIN" && targetOrgId) {
        setLastSelectedOrgId(targetOrgId);
      }

      setFormSuccess(
        `User ${userForm.firstName.trim()} ${userForm.lastName.trim()} (${userForm.email.trim().toLowerCase()}) provisioned successfully!`
      );
      refetchUsers();
      refetchMRs();
      setTimeout(() => {
        setIsAddUserOpen(false);
      }, 1200);
    } catch (err: any) {
      setFormError(err?.message || "Failed to provision user. Please try again.");
    }
  };

  const handleOpenAssignTerritory = (rep: any) => {
    setSelectedRepForTerritory({
      id: rep.id,
      name: rep.name,
      currentTerritoryId: rep.territoryId || rep.currentTerritoryId,
      currentManagerId: rep.managerId || rep.currentManagerId,
      designation: rep.designation,
      employeeId: rep.employeeId,
      assignedTerritories: rep.assignedTerritories,
    });
    setTargetTerritoryId(rep.territoryId || rep.currentTerritoryId || "");
    setTargetManagerId(rep.managerId || rep.currentManagerId || "");
    setAdditionalTerritoryId("");
    setTerritoryAssignError(null);
    setTerritoryAssignSuccess(null);
    setShowHistory(false);
    setIsAssignTerritoryOpen(true);
  };

  
  const handleSetPrimaryTerritory = async (territoryId: string) => {
    if (!selectedRepForTerritory) return;
    try {
      setTerritoryAssignError(null);
      setTerritoryAssignSuccess(null);
      await setPrimaryTerritoryMutation.mutateAsync({
        mrId: selectedRepForTerritory.id,
        territoryId,
      });
      setTerritoryAssignSuccess("Primary territory updated successfully!");
      refetchRepTerritories();
      refetchMRs();
      refetchUsers();
    } catch (err: any) {
      setTerritoryAssignError(err?.message || "Failed to set primary territory.");
    }
  };

  const handleRevokeTerritory = async (territoryId: string) => {
    if (!selectedRepForTerritory) return;
    try {
      setTerritoryAssignError(null);
      setTerritoryAssignSuccess(null);
      await revokeTerritoryMutation.mutateAsync({
        mrId: selectedRepForTerritory.id,
        territoryId,
      });
      setTerritoryAssignSuccess("Territory removed from active assignments.");
      refetchRepTerritories();
      refetchMRs();
      refetchUsers();
    } catch (err: any) {
      setTerritoryAssignError(err?.message || "Failed to revoke territory assignment.");
    }
  };

  const handleAddAdditionalTerritory = async () => {
    if (!selectedRepForTerritory || !additionalTerritoryId) return;
    try {
      setTerritoryAssignError(null);
      setTerritoryAssignSuccess(null);
      await assignTerritoriesMutation.mutateAsync({
        mrId: selectedRepForTerritory.id,
        territoryIds: [additionalTerritoryId],
      });
      setTerritoryAssignSuccess("Additional territory successfully assigned!");
      setAdditionalTerritoryId("");
      refetchRepTerritories();
      refetchMRs();
      refetchUsers();
    } catch (err: any) {
      setTerritoryAssignError(err?.message || "Failed to assign additional territory.");
    }
  };

  const handleUpdateManager = async () => {
    if (!selectedRepForTerritory) return;
    try {
      setTerritoryAssignError(null);
      setTerritoryAssignSuccess(null);
      await updateTerritoryMutation.mutateAsync({
        mrId: selectedRepForTerritory.id,
        territoryId: selectedRepForTerritory.currentTerritoryId || targetTerritoryId,
        managerId: targetManagerId || undefined,
      });
      setTerritoryAssignSuccess("Reporting manager updated successfully!");
      refetchMRs();
      refetchUsers();
    } catch (err: any) {
      setTerritoryAssignError(err?.message || "Failed to update reporting manager.");
    }
  };

  const handleAssignTerritorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRepForTerritory || !targetTerritoryId) return;

    try {
      await updateTerritoryMutation.mutateAsync({
        mrId: selectedRepForTerritory.id,
        territoryId: targetTerritoryId,
        managerId: targetManagerId || undefined,
      });
      setTerritoryAssignSuccess(`Territory updated successfully for ${selectedRepForTerritory.name}!`);
      refetchMRs();
      refetchUsers();
      setTimeout(() => {
        setIsAssignTerritoryOpen(false);
      }, 1100);
    } catch (err: any) {
      setTerritoryAssignError(err?.message || "Failed to assign territory.");
    }
  };

  const handleOpenAddTerritory = () => {
    setTerritoryForm({
      name: "",
      code: "",
      zone: "South",
      region: "",
      headquarters: "",
      area: "",
      description: "",
    });
    setTerritoryFormError(null);
    setTerritoryFormSuccess(null);
    setIsAddTerritoryOpen(true);
  };

  const handleCreateTerritorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTerritoryFormError(null);
    setTerritoryFormSuccess(null);

    if (!territoryForm.name || !territoryForm.code) {
      setTerritoryFormError("Territory Name and Code are required.");
      return;
    }

    try {
      await createTerritoryMutation.mutateAsync({
        ...territoryForm,
        organizationId: currentUser?.organizationId || undefined,
      });
      setTerritoryFormSuccess(`Territory "${territoryForm.name}" created successfully!`);
      refetchTerritories();
      setTimeout(() => {
        setIsAddTerritoryOpen(false);
      }, 1100);
    } catch (err: any) {
      setTerritoryFormError(err?.message || "Failed to create territory.");
    }
  };

  const handleResetFilters = () => {
    setSearch("");
    setSelectedOrgId("ALL");
    setTerritoryId("ALL");
    setManagerId("ALL");
    setStatus("ALL");
    setPerformance("ALL");
  };

  // Super Admin view filters
  const superAdminPersonnel = (userList || []).filter((u) => {
    if (normalizeRole(u.role) === "SUPER_ADMIN") return false;
    const matchesOrg = selectedOrgId === "ALL" || u.organizationId === selectedOrgId;
    const matchesSearch =
      !search ||
      `${u.firstName || ""} ${u.lastName || ""}`.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.employeeCode && u.employeeCode.toLowerCase().includes(search.toLowerCase()));
    const matchesStatus = status === "ALL" || u.status === status;
    return matchesOrg && matchesSearch && matchesStatus;
  });

  // Metric summaries for Company Admin & Territory Manager
  const totalReps = mrList?.length || 0;
  const inFieldReps = mrList?.filter((m) => m.status === "IN_FIELD").length || 0;
  const belowTargetCount = mrList?.filter((m) => m.performanceStatus === "BELOW_TARGET").length || 0;
  const totalBookedValue = mrList?.reduce((sum, m) => sum + m.ordersValue, 0) || 0;

  // Metric summaries for Super Admin
  const totalTenantPersonnel = userList?.filter((u) => normalizeRole(u.role) !== "SUPER_ADMIN").length || 0;
  const totalTenantOrgs = organizations?.length || 0;
  const totalCompanyAdmins = userList?.filter((u) => normalizeRole(u.role) === "ADMIN").length || 0;
  const totalFieldStaff = userList?.filter((u) => normalizeRole(u.role) === "MR" || normalizeRole(u.role) === "TERRITORY_MANAGER").length || 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={canonicalRole === "SUPER_ADMIN" ? "Company Personnel Directory" : "Field Force Directory & Team Management"}
        description={
          canonicalRole === "SUPER_ADMIN"
            ? "High-level personnel roster across tenant companies. Super Administrators can add companies, admins, medical reps, and managers. Territory assignment is governed by Company Admins."
            : "Monitor representative territory deployment, daily call compliance, sales quota pacing, and live operational status."
        }
        badge={
          <Badge variant="default">
            {canonicalRole === "SUPER_ADMIN" ? `${totalTenantPersonnel} Registered Personnel` : `${totalReps} Field Reps Active`}
          </Badge>
        }
        actions={
          canonicalRole === "SUPER_ADMIN" ? (
            <div className="flex items-center gap-2">
              <Link href="/companies">
                <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs cursor-pointer">
                  <Building className="h-3.5 w-3.5" />
                  <span>Manage Companies</span>
                </Button>
              </Link>
              <Button
                variant="primary"
                size="sm"
                onClick={handleOpenAddUser}
                className="gap-1.5 h-8 text-xs cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Personnel</span>
              </Button>
            </div>
          ) : canonicalRole === "ADMIN" ? (
            <div className="flex items-center gap-2">
              <Link href="/territories">
                <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs cursor-pointer">
                  <MapPin className="h-3.5 w-3.5 text-sky-600" />
                  <span>Territories Master</span>
                </Button>
              </Link>
              <Button
                variant="outline"
                size="sm"
                onClick={handleOpenAddTerritory}
                className="gap-1.5 h-8 text-xs cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Territory</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleOpenAddUser}
                className="gap-1.5 h-8 text-xs cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add MR / Manager</span>
              </Button>
            </div>
          ) : undefined
        }
      />

      {/* Quick Summary Strip */}
      {canonicalRole === "SUPER_ADMIN" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-white/80 bg-white/65 backdrop-blur-2xl p-4 shadow-[0_8px_30px_rgba(0,0,0,0.05),inset_0_1.5px_1px_rgba(255,255,255,0.95)] transition-shadow hover:shadow-[0_12px_32px_rgba(0,0,0,0.08)] dark:border-white/10 dark:bg-[#161D2F]/70 dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Company Personnel
            </span>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="whitespace-nowrap text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">{totalTenantPersonnel}</span>
              <span className="text-xs text-slate-500 font-medium">Across all tenants</span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/80 bg-white/65 backdrop-blur-2xl p-4 shadow-[0_8px_30px_rgba(0,0,0,0.05),inset_0_1.5px_1px_rgba(255,255,255,0.95)] transition-shadow hover:shadow-[0_12px_32px_rgba(0,0,0,0.08)] dark:border-white/10 dark:bg-[#161D2F]/70 dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Tenant Companies
            </span>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="whitespace-nowrap text-2xl font-bold tabular-nums text-sky-600 dark:text-sky-400">
                {totalTenantOrgs}
              </span>
              <span className="text-xs text-sky-600 font-medium">Organizations</span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/80 bg-white/65 backdrop-blur-2xl p-4 shadow-[0_8px_30px_rgba(0,0,0,0.05),inset_0_1.5px_1px_rgba(255,255,255,0.95)] transition-shadow hover:shadow-[0_12px_32px_rgba(0,0,0,0.08)] dark:border-white/10 dark:bg-[#161D2F]/70 dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Company Administrators
            </span>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="whitespace-nowrap text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {totalCompanyAdmins}
              </span>
              <span className="text-xs text-emerald-600 font-medium">Territory Authorities</span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/80 bg-white/65 backdrop-blur-2xl p-4 shadow-[0_8px_30px_rgba(0,0,0,0.05),inset_0_1.5px_1px_rgba(255,255,255,0.95)] transition-shadow hover:shadow-[0_12px_32px_rgba(0,0,0,0.08)] dark:border-white/10 dark:bg-[#161D2F]/70 dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Field Staff & Managers
            </span>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="whitespace-nowrap text-2xl font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                {totalFieldStaff}
              </span>
              <span className="text-xs text-indigo-500 font-medium">MRs & Managers</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-white/80 bg-white/65 backdrop-blur-2xl p-4 shadow-[0_8px_30px_rgba(0,0,0,0.05),inset_0_1.5px_1px_rgba(255,255,255,0.95)] transition-shadow hover:shadow-[0_12px_32px_rgba(0,0,0,0.08)] dark:border-white/10 dark:bg-[#161D2F]/70 dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Field Force
            </span>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="whitespace-nowrap text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">{totalReps}</span>
              <span className="text-xs text-emerald-600 font-semibold">{inFieldReps} In-Clinic Now</span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/80 bg-white/65 backdrop-blur-2xl p-4 shadow-[0_8px_30px_rgba(0,0,0,0.05),inset_0_1.5px_1px_rgba(255,255,255,0.95)] transition-shadow hover:shadow-[0_12px_32px_rgba(0,0,0,0.08)] dark:border-white/10 dark:bg-[#161D2F]/70 dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Commercial Orders Booked
            </span>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="whitespace-nowrap text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatCurrency(totalBookedValue)}
              </span>
              <span className="text-xs text-slate-500 font-medium">Month to Date</span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/80 bg-white/65 backdrop-blur-2xl p-4 shadow-[0_8px_30px_rgba(0,0,0,0.05),inset_0_1.5px_1px_rgba(255,255,255,0.95)] transition-shadow hover:shadow-[0_12px_32px_rgba(0,0,0,0.08)] dark:border-white/10 dark:bg-[#161D2F]/70 dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Below Quota Run-Rate
            </span>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="whitespace-nowrap text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
                {belowTargetCount} MRs
              </span>
              <span className="text-xs text-rose-500 font-medium">Needs Attention</span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/80 bg-white/65 backdrop-blur-2xl p-4 shadow-[0_8px_30px_rgba(0,0,0,0.05),inset_0_1.5px_1px_rgba(255,255,255,0.95)] transition-shadow hover:shadow-[0_12px_32px_rgba(0,0,0,0.08)] dark:border-white/10 dark:bg-[#161D2F]/70 dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Coverage Territories
            </span>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span suppressHydrationWarning className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {territories?.length ?? 0}
              </span>
              <span className="text-xs text-sky-600 font-medium">Active Territories</span>
            </div>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 text-xs">
            <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-sky-600" />
              Directory Filters
            </span>
            {(search || selectedOrgId !== "ALL" || territoryId !== "ALL" || managerId !== "ALL" || status !== "ALL" || performance !== "ALL") && (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-[11px] gap-1 text-slate-500 hover:text-slate-900"
                onClick={handleResetFilters}
              >
                <RotateCcw className="h-3 w-3" />
                Reset Filters
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
            {/* Search Input */}
            <div className="relative md:col-span-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search name, ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 text-xs h-9"
              />
            </div>

            {canonicalRole === "SUPER_ADMIN" ? (
              <>
                {/* Organization Filter for Super Admin */}
                <div className="md:col-span-2">
                  <select aria-label="Org filter"
                    value={selectedOrgId}
                    onChange={(e) => setSelectedOrgId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="ALL">All Tenant Companies</option>
                    {organizations?.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} ({org.code})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Status Filter */}
                <div className="md:col-span-2">
                  <select aria-label="Status filter"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="ALL">All Account Statuses</option>
                    <option value="ACTIVE">Active Accounts</option>
                    <option value="INACTIVE">Inactive Accounts</option>
                  </select>
                </div>
              </>
            ) : (
              <>
                {/* Territory Filter */}
                <div>
                  <select aria-label="Territory filter"
                    value={territoryId}
                    onChange={(e) => setTerritoryId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="ALL">All Territories</option>
                    {territories?.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Manager Filter */}
                <div>
                  <select aria-label="Manager filter"
                    value={managerId}
                    onChange={(e) => setManagerId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="ALL">All Managers</option>
                    {managers?.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Status Filter */}
                <div>
                  <select aria-label="Status filter"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="IN_FIELD">In-Field (Inside Clinic)</option>
                    <option value="ACTIVE">Active (En Route)</option>
                    <option value="COMPLETED">Completed Calls</option>
                    <option value="IDLE">Idle</option>
                  </select>
                </div>

                {/* Performance Filter */}
                <div>
                  <select aria-label="Performance filter"
                    value={performance}
                    onChange={(e) =>
                      setPerformance(e.target.value as "ALL" | "ON_TRACK" | "BELOW_TARGET" | "AHEAD")
                    }
                    className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="ALL">All Quota Pacing</option>
                    <option value="AHEAD">Ahead (&gt; 45%)</option>
                    <option value="ON_TRACK">On Track (42% - 45%)</option>
                    <option value="BELOW_TARGET">Below Target (&lt; 42%)</option>
                  </select>
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Directory Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Users className="h-4 w-4 text-sky-600" />
              {canonicalRole === "SUPER_ADMIN" ? "Tenant Company Personnel Roster" : "Medical Representatives Directory"}
            </CardTitle>
            <CardDescription>
              {canonicalRole === "SUPER_ADMIN"
                ? "Overview of who all are there across companies. Operational sales figures and call details are protected."
                : "Click any representative row to inspect deep dive call logs, orders, and product detailing activity."}
            </CardDescription>
          </div>
          <Badge variant="outline" className="text-xs">
            Showing {canonicalRole === "SUPER_ADMIN" ? superAdminPersonnel.length : totalReps} Personnel
          </Badge>
        </CardHeader>

        <CardContent className="p-0">
          {canonicalRole === "SUPER_ADMIN" ? (
            isUsersLoading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : superAdminPersonnel.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  title="No Personnel Found"
                  description="No registered company personnel match your current search query or organization filters."
                  actionLabel="Reset All Filters"
                  onAction={handleResetFilters}
                />
              </div>
            ) : (
              <Table containerClassName="overflow-hidden">
                <TableHeader>
                  <TableRow>
                    <TableHead>User / Employee ID</TableHead>
                    <TableHead>Company Organization</TableHead>
                    <TableHead>Role & Designation</TableHead>
                    <TableHead>Territory Allocation</TableHead>
                    <TableHead>Account Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {superAdminPersonnel.map((user) => {
                    const org = organizations?.find((o) => o.id === user.organizationId);
                    const territory = territories?.find((t) => t.id === user.territoryId);
                    const normRole = normalizeRole(user.role);

                    return (
                      <TableRow key={user.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-colors">
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              {((user.firstName?.[0] || "") + (user.lastName?.[0] || "U")).toUpperCase()}
                            </div>
                            <div>
                              <span className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                                {user.firstName} {user.lastName}
                              </span>
                              <div className="font-mono text-[11px] text-slate-500">
                                {user.employeeCode || user.employeeId || user.email}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {org?.name || user.organizationName || user.companyName || (user.organizationId ? "Corporate Enterprise" : "System Platform")}
                          </div>
                          <div className="text-[10px] text-slate-400">{org?.code || "Tenant Organization"}</div>
                        </TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            normRole === "ADMIN"
                              ? "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800"
                              : normRole === "TERRITORY_MANAGER"
                              ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800"
                              : "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800"
                          }`}>
                            {getRoleLabel(user.role)}
                          </span>
                        </TableCell>
                        <TableCell>
                          {normRole === "ADMIN" ? (
                            <span className="text-xs text-slate-500 italic">Company-Wide Authority</span>
                          ) : territory ? (
                            <div>
                              <div className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                                {territory.name}
                              </div>
                              <div className="text-[10px] text-slate-400">Assigned by Company Admin</div>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                              <MapPin className="h-3 w-3" />
                              Unassigned (Pending Company Admin)
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={user.status === "ACTIVE" ? "success" : "default"} className="text-[10px]">
                            {user.status || "ACTIVE"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {user.id === currentUser?.id ? (
                            <span className="text-[11px] text-slate-400 font-medium px-2.5 py-1">
                              Current Session
                            </span>
                          ) : user.status === "ACTIVE" ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs gap-1 text-rose-600 border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                              onClick={() => handleOpenStatusModal(user, "INACTIVE")}
                              title="Deactivate Tenant Member"
                            >
                              <UserX className="h-3 w-3" />
                              <span>Deactivate</span>
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs gap-1 text-emerald-600 border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 dark:border-emerald-900/50 dark:text-emerald-400 dark:hover:bg-emerald-950/40 cursor-pointer"
                              onClick={() => handleOpenStatusModal(user, "ACTIVE")}
                              title="Reactivate Tenant Member"
                            >
                              <UserCheck className="h-3 w-3" />
                              <span>Activate</span>
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )
          ) : (
            isMRLoading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : !mrList || mrList.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  title="No Representatives Found"
                  description="No field personnel match your current search query or territory/status filters."
                  actionLabel="Reset All Filters"
                  onAction={handleResetFilters}
                />
              </div>
            ) : (
              <Table containerClassName="overflow-x-hidden overflow-y-visible" className="w-full table-fixed">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[28%]">Representative & Details</TableHead>
                    <TableHead className="w-[20%]">Territory</TableHead>
                    <TableHead className="w-[18%]">Duty Status & Calls</TableHead>
                    <TableHead className="w-[16%]">Target & Achievement</TableHead>
                    <TableHead className="w-[18%] text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mrList.map((mr) => (
                    <TableRow
                      key={mr.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <TableCell className="py-2.5">
                        <div className="flex items-start gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200 mt-0.5">
                            {mr.name
                              .split(" ")
                              .map((n) => n[0])
                              .slice(0, 2)
                              .join("")}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Link
                                href={`/field-force/${mr.id}`}
                                className="font-bold text-slate-900 hover:text-sky-600 transition-colors dark:text-slate-100 text-xs"
                              >
                                {mr.name}
                              </Link>
                              {mr.role === "MANAGER" || mr.designation?.toLowerCase().includes("manager") ? (
                                <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.2 text-[9px] font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                  Manager
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-1.5 py-0.2 text-[9px] font-semibold text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                                  MR
                                </span>
                              )}
                              {mr.isAtWork && <AtWorkBadge punchInTime={mr.punchInTime} />}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500 truncate">
                              {mr.employeeId} • {mr.designation}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                              Mgr: <span className="font-medium text-slate-600 dark:text-slate-300">{mr.managerName || "Direct Reporting"}</span>
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="py-2.5">
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 font-medium">
                            <MapPin className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                            <span className="font-semibold truncate">{mr.territoryName}</span>
                            <Badge variant="success" className="text-[9px] px-1 py-0 font-normal shrink-0">Primary</Badge>
                            {canonicalRole === "ADMIN" && (
                              <button
                                onClick={() => handleOpenAssignTerritory(mr)}
                                title="Manage Assigned Territories"
                                className="p-1 text-slate-400 hover:text-sky-600 rounded hover:bg-sky-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                              >
                                <Edit3 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">{mr.headquarters}</div>
                          {mr.assignedTerritories && mr.assignedTerritories.filter((a: any) => a.status === "ACTIVE" && !a.isPrimary).length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-0.5">
                              {mr.assignedTerritories.filter((a: any) => a.status === "ACTIVE" && !a.isPrimary).map((a: any) => (
                                <span
                                  key={a.id}
                                  className="inline-flex items-center gap-1 rounded bg-sky-50 dark:bg-sky-950/50 px-1 py-0.2 text-[9px] font-medium text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800"
                                >
                                  <span>+ {a.territoryName}</span>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="py-2.5">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge
                              variant={
                                mr.status === "IN_FIELD"
                                  ? "success"
                                  : mr.status === "COMPLETED"
                                  ? "secondary"
                                  : "default"
                              }
                              className="text-[9px] px-1.5 py-0"
                            >
                              {mr.status.replace("_", " ")}
                            </Badge>
                            <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                              {mr.todayVisits.completed}/{mr.todayVisits.planned} calls
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <div className="h-1.5 w-16 rounded-full bg-slate-100 overflow-hidden dark:bg-slate-800">
                              <div
                                className="h-full bg-sky-600 rounded-full"
                                style={{ width: `${mr.todayVisits.complianceRate}%` }}
                              />
                            </div>
                            <span className="text-[9px] text-slate-500 font-medium">
                              {mr.todayVisits.complianceRate}%
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="py-2.5">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1 text-xs">
                            <span className="font-bold text-slate-900 dark:text-slate-100">
                              {formatCurrency(mr.monthlyAchieved)}
                            </span>
                            <span className="text-[11px] text-slate-400">/</span>
                            <span className="text-[11px] text-slate-500 font-medium">
                              {formatCurrency(mr.monthlyTarget)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 text-[10px] text-slate-500">
                            {mr.performanceStatus === "AHEAD" ? (
                              <TrendingUp className="h-3 w-3 text-emerald-600 shrink-0" />
                            ) : mr.performanceStatus === "BELOW_TARGET" ? (
                              <TrendingDown className="h-3 w-3 text-rose-600 shrink-0" />
                            ) : (
                              <Target className="h-3 w-3 text-sky-600 shrink-0" />
                            )}
                            <span className="font-medium">{mr.achievementRate}% quota</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right py-2.5">
                        <div className="flex items-center justify-end gap-1 flex-wrap sm:flex-nowrap">
                          {canonicalRole === "ADMIN" && (
                            <>
                              {mr.role === "MANAGER" || mr.designation?.toLowerCase().includes("manager") ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 px-2 text-[11px] gap-1 text-slate-700 border-slate-300 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                                  onClick={() => handleOpenRoleModal(mr, "MR")}
                                  title="Demote to Medical Representative"
                                >
                                  <UserMinus className="h-3 w-3 text-amber-600" />
                                  <span>Demote</span>
                                </Button>
                              ) : (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 px-2 text-[11px] gap-1 text-amber-800 border-amber-300 bg-amber-50/50 hover:bg-amber-100 dark:bg-amber-950/30 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/60 cursor-pointer"
                                  onClick={() => handleOpenRoleModal(mr, "MANAGER")}
                                  title="Promote to Area Sales Manager"
                                >
                                  <ShieldCheck className="h-3 w-3 text-amber-600" />
                                  <span>Promote</span>
                                </Button>
                              )}
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 px-2 text-[11px] gap-1 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                                onClick={() => handleOpenAssignTerritory(mr)}
                                title="Manage Assigned Territories"
                              >
                                <MapPin className="h-3 w-3 text-sky-600" />
                                <span>Territories</span>
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className={`h-7 px-2 text-[11px] gap-1 cursor-pointer ${
                                  (mr.accountStatus === "INACTIVE" || (mr as any).user?.status === "INACTIVE")
                                    ? "text-emerald-600 border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 dark:border-emerald-900/50 dark:text-emerald-400"
                                    : "text-rose-600 border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-rose-900/50 dark:text-rose-400"
                                }`}
                                onClick={() => {
                                  const isCurrentlyActive = !(mr.accountStatus === "INACTIVE" || (mr as any).user?.status === "INACTIVE");
                                  const targetUserId = mr.userId || (mr as any).user?.id || mr.id;
                                  handleOpenStatusModal(
                                    {
                                      id: targetUserId,
                                      name: mr.name,
                                      email: mr.email || (mr as any).user?.email || mr.name,
                                      role: mr.role,
                                      status: isCurrentlyActive ? "ACTIVE" : "INACTIVE",
                                    },
                                    isCurrentlyActive ? "INACTIVE" : "ACTIVE"
                                  );
                                }}
                                title={(mr.accountStatus === "INACTIVE" || (mr as any).user?.status === "INACTIVE") ? "Reactivate Representative" : "Deactivate Representative"}
                              >
                                {(mr.accountStatus === "INACTIVE" || (mr as any).user?.status === "INACTIVE") ? (
                                  <>
                                    <UserCheck className="h-3 w-3" />
                                    <span>Activate</span>
                                  </>
                                ) : (
                                  <>
                                    <UserX className="h-3 w-3" />
                                    <span>Deactivate</span>
                                  </>
                                )}
                              </Button>
                            </>
                          )}
                          {/* A single link (a <button> inside <a> is invalid and unnamed for screen readers) */}
                          <Link
                            href={`/field-force/${mr.id}`}
                            title="View profile & details"
                            aria-label={`View profile of ${mr.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E5E1D9] bg-white text-slate-700 shadow-xs transition-colors hover:bg-sky-50 hover:text-sky-700 dark:border-[#333333] dark:bg-[#242424] dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )
          )}
        </CardContent>
      </Card>

      {/* PROVISION USER MODAL */}
      <Modal
        isOpen={isAddUserOpen}
        onClose={() => setIsAddUserOpen(false)}
        title={canonicalRole === "SUPER_ADMIN" ? "Provision Company Personnel" : "Provision Territory Manager or MR"}
        description={
          canonicalRole === "SUPER_ADMIN"
            ? "Add Company Administrators, Medical Representatives, or Managers to tenant companies. Territory assignment is managed by Company Admins."
            : "Create a new Territory Manager or Medical Representative for your company and assign their territory."
        }
        maxWidth="lg"
      >
        <form onSubmit={handleCreateUserSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{formSuccess}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* If SUPER_ADMIN, allow choosing Organization */}
            {canonicalRole === "SUPER_ADMIN" && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Target Company Organization *
                </label>
                <select aria-label="Target Company Organization"
                  required
                  value={userForm.organizationId}
                  onChange={(e) => setUserForm({ ...userForm, organizationId: e.target.value })}
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 font-semibold"
                >
                  <option value="">-- Select Target Company --</option>
                  {organizations?.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name} ({org.code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                First Name *
              </label>
              <input
                type="text"
                required
                value={userForm.firstName}
                onChange={(e) => setUserForm({ ...userForm, firstName: e.target.value })}
                placeholder="e.g. Anand"
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Last Name *
              </label>
              <input
                type="text"
                required
                value={userForm.lastName}
                onChange={(e) => setUserForm({ ...userForm, lastName: e.target.value })}
                placeholder="e.g. Krishnan"
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Corporate Email Address *
              </label>
              <input
                type="email"
                required
                value={userForm.email}
                onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                placeholder="anand.k@novispharma.com"
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Contact Phone
              </label>
              <input
                type="text"
                value={userForm.phone}
                onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                placeholder="+91 98400 12345"
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                System Role *
              </label>
              <select aria-label="System Role"
                required
                value={userForm.role}
                onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 font-semibold"
              >
                {canonicalRole === "SUPER_ADMIN" ? (
                  <>
                    <option value="ADMIN">ADMIN (Company Administrator)</option>
                    <option value="TERRITORY_MANAGER">TERRITORY_MANAGER (Area Sales / Territory Manager)</option>
                    <option value="MR">MR (Medical Representative)</option>
                  </>
                ) : (
                  <>
                    <option value="TERRITORY_MANAGER">TERRITORY_MANAGER (Area Sales Manager)</option>
                    <option value="MR">MR (Medical Representative)</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Initial Password
              </label>
              <input
                type="text"
                required
                value={userForm.password}
                onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {/* Territory Assignment Governance */}
            {canonicalRole === "SUPER_ADMIN" ? (
              <div className="sm:col-span-2 rounded-xl border border-sky-200 bg-sky-50/80 p-3 text-xs text-sky-800 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-300">
                <div className="font-semibold flex items-center gap-1.5 mb-1">
                  <Shield className="h-3.5 w-3.5 text-sky-600" />
                  <span>Territory Assignment Governance</span>
                </div>
                <span>
                  As Super Admin, you provision personnel into tenant companies. Territory assignment to Medical Representatives and Territory Managers is governed strictly by the Company Administrator.
                </span>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Assigned Territory
                  </label>
                  <select aria-label="Assigned Territory"
                    value={userForm.territoryId}
                    onChange={(e) => setUserForm({ ...userForm, territoryId: e.target.value })}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="">Default Company Territory…</option>
                    {territories?.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Reporting Manager
                  </label>
                  <select aria-label="Reporting Manager"
                    value={userForm.managerId}
                    onChange={(e) => setUserForm({ ...userForm, managerId: e.target.value })}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="">Select Reporting Manager…</option>
                    {managers?.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsAddUserOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createUserMutation.isPending}
              className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {createUserMutation.isPending ? "Creating Account..." : "Provision User"}
            </button>
          </div>
        </form>
      </Modal>

      {/* MULTI-TERRITORY ASSIGNMENT MODAL (Company Admin Exclusive) */}
      <Modal
        isOpen={isAssignTerritoryOpen}
        onClose={() => setIsAssignTerritoryOpen(false)}
        title="Multi-Territory Assignment & Governance"
        description={`Manage primary and secondary authorized operational sales territories for ${selectedRepForTerritory?.name}.`}
        maxWidth="xl"
      >
        <div className="space-y-4">
          {territoryAssignError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{territoryAssignError}</span>
            </div>
          )}

          {territoryAssignSuccess && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{territoryAssignSuccess}</span>
            </div>
          )}

          {/* Personnel Quick Header */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {selectedRepForTerritory?.name}
              </div>
              <div className="text-xs text-slate-500">
                {selectedRepForTerritory?.designation || "Medical Representative"} · {selectedRepForTerritory?.employeeId || "Field Personnel"}
              </div>
            </div>
            <Badge variant="outline" className="text-xs font-medium bg-white dark:bg-slate-950">
              Multi-Territory Authorized
            </Badge>
          </div>

          {/* Active Assigned Territories Section */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                Currently Assigned Territories ({repTerritories?.filter((t: any) => t.status === "ACTIVE").length || 0})
              </label>
              <span className="text-[11px] text-slate-400">
                1 Primary required · Multiple Secondary authorized
              </span>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto">
              {isLoadingRepTerritories ? (
                <div className="p-4 text-center text-xs text-slate-400">Loading assignments...</div>
              ) : (!repTerritories || repTerritories.filter((t: any) => t.status === "ACTIVE").length === 0) ? (
                <div className="p-4 text-center text-xs text-slate-500 border border-dashed rounded-xl">
                  No active territories found. Add a territory below.
                </div>
              ) : (
                repTerritories
                  .filter((t: any) => t.status === "ACTIVE")
                  .map((assignment: any) => (
                    <div
                      key={assignment.id}
                      className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                        assignment.isPrimary
                          ? "border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20"
                          : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`p-1.5 rounded-lg ${
                            assignment.isPrimary
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          <MapPin className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              {assignment.territoryName}
                            </span>
                            <span className="text-[10px] text-slate-400">({assignment.territoryCode})</span>
                            {assignment.isPrimary ? (
                              <Badge variant="success" className="text-[10px] px-1.5 py-0 gap-1">
                                <Star className="h-2.5 w-2.5 fill-emerald-600 dark:fill-emerald-400" />
                                Primary Territory
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="text-[10px] px-1.5 py-0 bg-slate-50 text-slate-600 dark:bg-slate-900 dark:text-slate-400"
                              >
                                Secondary / Authorized
                              </Badge>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {assignment.region || assignment.zone ? `${assignment.region || ""} ${assignment.zone ? `· ${assignment.zone}` : ""}` : "Field Coverage"} · Effective from ${new Date(assignment.effectiveFrom || assignment.assignedAt).toLocaleDateString()}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {!assignment.isPrimary ? (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleSetPrimaryTerritory(assignment.territoryId)}
                              disabled={setPrimaryTerritoryMutation.isPending}
                              className="h-7 text-xs gap-1 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 cursor-pointer"
                            >
                              <Star className="h-3 w-3 text-amber-500" />
                              <span>Make Primary</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRevokeTerritory(assignment.territoryId)}
                              disabled={revokeTerritoryMutation.isPending}
                              className="h-7 text-xs gap-1 text-rose-600 hover:bg-rose-50 hover:border-rose-300 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Remove</span>
                            </Button>
                          </>
                        ) : (
                          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 pr-1">
                            Default Primary
                          </span>
                        )}
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>

          {/* Add Additional Territory Section */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/50 dark:bg-slate-900/40 overflow-hidden">
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2">
              Add Authorized Territory
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="flex-1 min-w-0 w-full">
                <select aria-label="Add Authorized Territory"
                  value={additionalTerritoryId}
                  onChange={(e) => setAdditionalTerritoryId(e.target.value)}
                  className="h-9 w-full max-w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 font-semibold truncate"
                >
                  <option value="">Select territory to add…</option>
                  {territories
                    ?.filter(
                      (t: any) =>
                        !repTerritories?.some(
                          (a: any) => a.territoryId === t.id && a.status === "ACTIVE"
                        )
                    )
                    .map((t: any) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.code}) {t.region ? `— ${t.region}` : ""}
                      </option>
                    ))}
                </select>
              </div>
              <Button
                type="button"
                onClick={handleAddAdditionalTerritory}
                disabled={!additionalTerritoryId || assignTerritoriesMutation.isPending}
                className="h-9 shrink-0 whitespace-nowrap bg-sky-600 hover:bg-sky-500 text-white text-xs gap-1 cursor-pointer px-4 font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{assignTerritoriesMutation.isPending ? "Adding..." : "Add Territory"}</span>
              </Button>
            </div>
          </div>

          {/* Reporting Manager Configuration */}
          {!selectedRepForTerritory?.designation?.toLowerCase().includes("manager") && (
            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-1.5">
                Reporting Manager
              </label>
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <select aria-label="Reporting Manager"
                    value={targetManagerId}
                    onChange={(e) => setTargetManagerId(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 font-semibold truncate"
                  >
                    <option value="">None / Direct Company Reporting</option>
                    {managers?.map((m: any) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleUpdateManager}
                  disabled={updateTerritoryMutation.isPending}
                  className="h-9 shrink-0 whitespace-nowrap text-xs cursor-pointer px-3.5"
                >
                  <span>{updateTerritoryMutation.isPending ? "Updating..." : "Update Manager"}</span>
                </Button>
              </div>
            </div>
          )}

          {/* Assignment History Toggle & View */}
          {repTerritories && repTerritories.some((t: any) => t.status === "REVOKED") && (
            <div>
              <button
                type="button"
                onClick={() => setShowHistory(!showHistory)}
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                <History className="h-3.5 w-3.5" />
                <span>
                  {showHistory
                    ? "Hide Assignment History"
                    : `View Assignment History (${repTerritories.filter((t: any) => t.status === "REVOKED").length} past)`}
                </span>
              </button>

              {showHistory && (
                <div className="mt-2 rounded-xl border border-slate-200 dark:border-slate-800 p-2 max-h-36 overflow-y-auto space-y-1.5 bg-white dark:bg-slate-950">
                  {repTerritories
                    .filter((t: any) => t.status === "REVOKED")
                    .map((hist: any) => (
                      <div
                        key={hist.id}
                        className="flex items-center justify-between text-[11px] p-2 rounded-lg bg-slate-50 dark:bg-slate-900"
                      >
                        <div>
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            {hist.territoryName}
                          </span>
                          <span className="text-slate-400 ml-1.5">
                            Assigned: {new Date(hist.assignedAt).toLocaleDateString()}
                            {hist.revokedAt ? ` · Revoked: ${new Date(hist.revokedAt).toLocaleDateString()}` : ""}
                          </span>
                        </div>
                        <Badge variant="secondary" className="text-[9px]">
                          REVOKED
                        </Badge>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button
              type="button"
              onClick={() => setIsAssignTerritoryOpen(false)}
              className="rounded-xl px-5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
            >
              Done / Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* ADD TERRITORY MODAL (Company Admin) */}
      <Modal
        isOpen={isAddTerritoryOpen}
        onClose={() => setIsAddTerritoryOpen(false)}
        title="Add New Coverage Territory"
        description="Create an authorized operational sales territory for your company to assign to field representatives."
        maxWidth="md"
      >
        <form onSubmit={handleCreateTerritorySubmit} className="space-y-4">
          {territoryFormError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{territoryFormError}</span>
            </div>
          )}

          {territoryFormSuccess && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{territoryFormSuccess}</span>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Territory Name *
              </label>
              <input
                type="text"
                required
                value={territoryForm.name}
                onChange={(e) => {
                  const val = e.target.value;
                  const autoCode = `TN-${val.slice(0, 3).toUpperCase()}-${Math.floor(10 + Math.random() * 90)}`;
                  setTerritoryForm((prev) => ({
                    ...prev,
                    name: val,
                    code: prev.code ? prev.code : autoCode,
                    headquarters: prev.headquarters ? prev.headquarters : val,
                    region: prev.region ? prev.region : `${val} District`,
                  }));
                }}
                placeholder="e.g. Salem Central"
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 font-semibold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Territory Code *
                </label>
                <input
                  type="text"
                  required
                  value={territoryForm.code}
                  onChange={(e) => setTerritoryForm({ ...territoryForm, code: e.target.value })}
                  placeholder="e.g. TN-SLM-C"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Zone
                </label>
                <select aria-label="Zone"
                  value={territoryForm.zone}
                  onChange={(e) => setTerritoryForm({ ...territoryForm, zone: e.target.value })}
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="South">South Zone</option>
                  <option value="West">West Zone</option>
                  <option value="Central">Central Zone</option>
                  <option value="North">North Zone</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Region / District
                </label>
                <input
                  type="text"
                  value={territoryForm.region}
                  onChange={(e) => setTerritoryForm({ ...territoryForm, region: e.target.value })}
                  placeholder="e.g. Salem District"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Headquarters / Hub City
                </label>
                <input
                  type="text"
                  value={territoryForm.headquarters}
                  onChange={(e) => setTerritoryForm({ ...territoryForm, headquarters: e.target.value })}
                  placeholder="e.g. Salem"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Area / Key Prescriber Cluster
              </label>
              <input
                type="text"
                value={territoryForm.area}
                onChange={(e) => setTerritoryForm({ ...territoryForm, area: e.target.value })}
                placeholder="e.g. Fort - Fairlands - Alagapuram"
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsAddTerritoryOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createTerritoryMutation.isPending}
              className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {createTerritoryMutation.isPending ? "Creating Territory..." : "Save Territory"}
            </button>
          </div>
        </form>
      </Modal>

      {/* CHANGE ROLE / PROMOTE / DEMOTE MODAL (Company Admin) */}
      <Modal
        isOpen={isRoleModalOpen}
        onClose={() => setIsRoleModalOpen(false)}
        title={
          selectedRepForRole?.targetRole === "MANAGER"
            ? "Promote Representative to Area Sales Manager"
            : "Demote Manager to Medical Representative"
        }
        description={
          selectedRepForRole?.targetRole === "MANAGER"
            ? `Promoting ${selectedRepForRole?.name} grants supervisory authority to oversee regional MRs, review doctor detailing metrics, and guide territory performance.`
            : `Demoting ${selectedRepForRole?.name} reassigns them to direct field doctor and chemist visit duties.`
        }
        maxWidth="md"
      >
        <div className="space-y-4">
          {roleModalError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{roleModalError}</span>
            </div>
          )}

          {roleModalSuccess && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{roleModalSuccess}</span>
            </div>
          )}

          {selectedRepForRole && (
            <>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Employee:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {selectedRepForRole.name} ({selectedRepForRole.employeeId})
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Current Role:</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {selectedRepForRole.currentRole === "MANAGER" ? "Area Sales Manager" : "Medical Representative"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">New Role Assignment:</span>
                  <Badge
                    className={
                      selectedRepForRole.targetRole === "MANAGER"
                        ? "bg-amber-100 text-amber-800 border-amber-300"
                        : "bg-sky-100 text-sky-800 border-sky-300"
                    }
                  >
                    {selectedRepForRole.targetRole === "MANAGER" ? "Area Sales Manager" : "Medical Representative"}
                  </Badge>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Official Designation
                </label>
                <input
                  type="text"
                  value={roleModalDesignation}
                  onChange={(e) => setRoleModalDesignation(e.target.value)}
                  placeholder={
                    selectedRepForRole.targetRole === "MANAGER"
                      ? "Area Sales Manager"
                      : "Medical Representative"
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Appears on official attendance logs, performance records, and company directories.
                </p>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                {selectedRepForRole.targetRole === "MANAGER" ? (
                  <p>
                    <strong>Supervisory Notice:</strong> This promotion enables this individual to be selected as a Reporting Manager for field representatives in your company. Daily visit targets will adjust to manager standard (5 calls/day).
                  </p>
                ) : (
                  <p>
                    <strong>Field Reassignment Notice:</strong> Any representatives currently reporting to this manager will be safely detached from their hierarchy to maintain reporting integrity. Daily call goals return to 10 calls/day.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsRoleModalOpen(false)}
                  disabled={changeRoleMutation.isPending}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRoleChange}
                  disabled={changeRoleMutation.isPending}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer ${
                    selectedRepForRole.targetRole === "MANAGER"
                      ? "bg-amber-600 hover:bg-amber-500"
                      : "bg-sky-600 hover:bg-sky-500"
                  } disabled:opacity-50`}
                >
                  {changeRoleMutation.isPending
                    ? "Updating Role..."
                    : selectedRepForRole.targetRole === "MANAGER"
                    ? "Confirm Promotion to Manager"
                    : "Confirm Demotion to MR"}
                </button>
              </div>
            </>
          )}
        </div>
      </Modal>

      {/* DEACTIVATE / REACTIVATE MEMBER MODAL */}
      <Modal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        title={
          selectedUserForStatus?.targetStatus === "INACTIVE"
            ? "Deactivate Tenant Member Account"
            : "Reactivate Tenant Member Account"
        }
        description={
          selectedUserForStatus?.targetStatus === "INACTIVE"
            ? `Are you sure you want to deactivate ${selectedUserForStatus?.name}? Their access to the mobile application and administrative portal will be revoked immediately.`
            : `Reactivate ${selectedUserForStatus?.name} to restore their operational access and ability to sign into Mediqbyte.`
        }
        maxWidth="md"
      >
        <div className="space-y-4">
          {statusModalError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{statusModalError}</span>
            </div>
          )}

          {statusModalSuccess && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusModalSuccess}</span>
            </div>
          )}

          {selectedUserForStatus && (
            <>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Member:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {selectedUserForStatus.name}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Email:</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {selectedUserForStatus.email}
                  </span>
                </div>
                {selectedUserForStatus.organizationName && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Tenant Company:</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {selectedUserForStatus.organizationName}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Target Account Status:</span>
                  <Badge
                    variant={selectedUserForStatus.targetStatus === "ACTIVE" ? "success" : "default"}
                    className={
                      selectedUserForStatus.targetStatus === "INACTIVE"
                        ? "bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300"
                        : ""
                    }
                  >
                    {selectedUserForStatus.targetStatus === "ACTIVE" ? "ACTIVE" : "INACTIVE (SUSPENDED)"}
                  </Badge>
                </div>
              </div>

              {selectedUserForStatus.targetStatus === "INACTIVE" ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300 flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Security & Access Revocation Notice:</p>
                    <p className="mt-1 text-[11px] leading-relaxed">
                      Deactivating this member will instantly invalidate their active authentication session across mobile devices and the web portal. The user will be blocked from logging in until reactivated.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300 flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Account Reactivation Notice:</p>
                    <p className="mt-1 text-[11px] leading-relaxed">
                      Reactivating this member restores their login privileges, allowing them to sign into their assigned tenant company and resume fieldwork operations.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsStatusModalOpen(false)}
                  disabled={updateUserStatusMutation.isPending}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmStatusChange}
                  disabled={updateUserStatusMutation.isPending}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs cursor-pointer flex items-center gap-1.5 ${
                    selectedUserForStatus.targetStatus === "INACTIVE"
                      ? "bg-rose-600 hover:bg-rose-700"
                      : "bg-emerald-600 hover:bg-emerald-700"
                  } disabled:opacity-50`}
                >
                  {updateUserStatusMutation.isPending
                    ? "Updating Status..."
                    : selectedUserForStatus.targetStatus === "INACTIVE"
                    ? "Confirm Deactivation"
                    : "Confirm Reactivation"}
                </button>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}
