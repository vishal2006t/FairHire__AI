"use client";

import { Copy, KeyRound, Mail, Pencil, Plus, Search, ShieldOff, Trash2, UserCheck, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Input, Label, Select } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";
import { formatDate, formatRelative } from "@/lib/utils";
import { HR_EMPLOYMENT_TYPES, HR_STATUSES } from "@/features/hr-management/validation/hr.schema";
import type { HrView } from "@/services/hr/hr.service";

interface CreateResponse {
  hr: HrView;
  temporaryPassword: string;
  invite: { sent: boolean; queued: boolean };
}

const PERMISSION_KEYS = [
  { key: "manageJobs", label: "Manage jobs" },
  { key: "viewCandidates", label: "View candidates" },
  { key: "scheduleInterviews", label: "Schedule interviews" },
  { key: "shortlistCandidates", label: "Shortlist candidates" },
  { key: "viewAnalytics", label: "View analytics" },
] as const;

const EMPTY_FORM = {
  fullName: "",
  email: "",
  phone: "",
  department: "Talent Acquisition",
  designation: "HR Executive",
  branch: "",
  officeLocation: "",
  joiningDate: "",
  employmentType: "FULL_TIME" as (typeof HR_EMPLOYMENT_TYPES)[number],
  reportingManager: "",
  status: "ACTIVE" as (typeof HR_STATUSES)[number],
  profilePhotoUrl: "",
  companyName: "",
  sendInvite: true,
  permissions: {
    manageJobs: true,
    viewCandidates: true,
    scheduleInterviews: true,
    shortlistCandidates: true,
    viewAnalytics: true,
  },
};

type FormState = typeof EMPTY_FORM;

function statusTone(status: string) {
  if (status === "ACTIVE") return "success" as const;
  if (status === "SUSPENDED") return "danger" as const;
  return "warning" as const;
}

/** CEO-only HR account lifecycle console. */
export function HrManagement({ initial, total }: { initial: HrView[]; total: number }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [count, setCount] = useState(total);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [open, setOpen] = useState(initial.length === 0);
  const [busy, setBusy] = useState<string | null>(null);
  const [credential, setCredential] = useState<{ email: string; password: string; delivered: boolean } | null>(null);

  async function reload() {
    setBusy("filter");
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (statusFilter) params.set("status", statusFilter);
      const result = await apiClient.get<{ items: HrView[]; total: number }>(`/api/admin/hr?${params.toString()}`);
      setRows(result.items);
      setCount(result.total);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not load HR accounts");
    } finally {
      setBusy(null);
    }
  }

  function payloadFrom(state: FormState) {
    return {
      fullName: state.fullName,
      phone: state.phone,
      department: state.department,
      designation: state.designation,
      branch: state.branch,
      officeLocation: state.officeLocation,
      joiningDate: state.joiningDate,
      employmentType: state.employmentType,
      reportingManager: state.reportingManager,
      permissions: state.permissions,
      status: state.status,
      profilePhotoUrl: state.profilePhotoUrl,
      companyName: state.companyName,
    };
  }

  async function submit() {
    setBusy("save");
    try {
      if (editingUserId) {
        await apiClient.put<HrView>(`/api/admin/hr/${editingUserId}`, payloadFrom(form));
        toast.success("HR account updated");
      } else {
        const result = await apiClient.post<CreateResponse>("/api/admin/hr/create", {
          ...payloadFrom(form),
          email: form.email,
          sendInvite: form.sendInvite,
        });
        setCredential({ email: result.hr.email, password: result.temporaryPassword, delivered: result.invite.sent });
        toast.success(result.invite.sent ? "HR account created and invitation sent" : "HR account created — invitation queued");
      }
      setForm(EMPTY_FORM);
      setEditingUserId(null);
      setOpen(false);
      await reload();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not save HR account");
    } finally {
      setBusy(null);
    }
  }

  function startEdit(row: HrView) {
    setEditingUserId(row.userId);
    setOpen(true);
    setForm({
      ...EMPTY_FORM,
      fullName: row.fullName,
      email: row.email,
      phone: row.phone ?? "",
      department: row.department,
      designation: row.designation,
      branch: row.branch ?? "",
      officeLocation: row.officeLocation ?? "",
      joiningDate: row.joiningDate ? row.joiningDate.slice(0, 10) : "",
      employmentType: row.employmentType as FormState["employmentType"],
      reportingManager: row.reportingManager ?? "",
      status: row.status,
      profilePhotoUrl: row.profilePhotoUrl ?? "",
      companyName: row.companyName ?? "",
      permissions: { ...EMPTY_FORM.permissions, ...row.permissions },
    });
  }

  async function act(row: HrView, action: "suspend" | "activate" | "delete" | "reset" | "invite") {
    setBusy(`${action}-${row.userId}`);
    try {
      if (action === "suspend" || action === "activate") {
        await apiClient.patch(`/api/admin/hr/${row.userId}/status`, { status: action === "suspend" ? "SUSPENDED" : "ACTIVE" });
        toast.success(action === "suspend" ? "HR account suspended" : "HR account reactivated");
      } else if (action === "delete") {
        await apiClient.del(`/api/admin/hr/${row.userId}`);
        toast.success("HR account deleted");
      } else if (action === "reset") {
        const result = await apiClient.patch<{ temporaryPassword: string; delivered: boolean }>(
          `/api/admin/hr/${row.userId}/reset-password`,
          {},
        );
        setCredential({ email: row.email, password: result.temporaryPassword, delivered: result.delivered });
        toast.success("Temporary password issued");
      } else {
        const result = await apiClient.post<{ temporaryPassword: string; delivered: boolean }>(
          `/api/admin/hr/${row.userId}/send-invite`,
          {},
        );
        setCredential({ email: row.email, password: result.temporaryPassword, delivered: result.delivered });
        toast.success(result.delivered ? "Invitation email sent" : "Invitation queued in the outbox");
      }
      await reload();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Action failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      {credential ? (
        <Card className="gradient-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[var(--accent)]" /> Temporary credentials
            </CardTitle>
            <CardDescription>
              {credential.delivered
                ? "An invitation email was delivered. This password is shown once for your records."
                : "SMTP is not configured, so the invitation is queued in the outbox. Share these credentials securely."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <code className="rounded-lg bg-[var(--surface-muted)] px-3 py-2 text-sm">{credential.email}</code>
            <code className="rounded-lg bg-[var(--surface-muted)] px-3 py-2 text-sm">{credential.password}</code>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void navigator.clipboard.writeText(`${credential.email} / ${credential.password}`);
                toast.success("Copied to clipboard");
              }}
            >
              <Copy className="h-4 w-4" /> Copy
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setCredential(null)}>Dismiss</Button>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 pt-5">
          <Input placeholder="Search name, email, employee ID" value={search} onChange={(event) => setSearch(event.target.value)} className="max-w-xs" />
          <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="max-w-[180px]">
            <option value="">All statuses</option>
            {HR_STATUSES.map((value) => (
              <option key={value} value={value}>{value.toLowerCase()}</option>
            ))}
          </Select>
          <Button variant="outline" loading={busy === "filter"} onClick={reload}><Search className="h-4 w-4" /> Filter</Button>
          <Badge tone="primary" className="ml-auto">{count} HR accounts</Badge>
          <Button
            variant={open ? "outline" : "gradient"}
            onClick={() => {
              setOpen(!open);
              setEditingUserId(null);
              setForm(EMPTY_FORM);
            }}
          >
            <Plus className="h-4 w-4" /> {open ? "Close" : "Create HR"}
          </Button>
        </CardContent>
      </Card>

      {open ? (
        <Card className="gradient-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-4 w-4" /> {editingUserId ? "Edit HR account" : "Create HR account"}
            </CardTitle>
            <CardDescription>
              Employee ID is generated automatically. A temporary password is issued and must be changed at first sign-in.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div>
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="email">Official company email</Label>
              <Input
                id="email"
                type="email"
                disabled={Boolean(editingUserId)}
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="phone">Phone number</Label>
              <Input id="phone" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="department">Department</Label>
              <Input id="department" value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="designation">Designation</Label>
              <Input id="designation" value={form.designation} onChange={(event) => setForm({ ...form, designation: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="branch">Branch</Label>
              <Input id="branch" value={form.branch} onChange={(event) => setForm({ ...form, branch: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="officeLocation">Office location</Label>
              <Input id="officeLocation" value={form.officeLocation} onChange={(event) => setForm({ ...form, officeLocation: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="joiningDate">Joining date</Label>
              <Input id="joiningDate" type="date" value={form.joiningDate} onChange={(event) => setForm({ ...form, joiningDate: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="employmentType">Employment type</Label>
              <Select
                id="employmentType"
                value={form.employmentType}
                onChange={(event) => setForm({ ...form, employmentType: event.target.value as FormState["employmentType"] })}
              >
                {HR_EMPLOYMENT_TYPES.map((value) => (
                  <option key={value} value={value}>{value.replace("_", " ").toLowerCase()}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="reportingManager">Reporting manager</Label>
              <Input id="reportingManager" value={form.reportingManager} onChange={(event) => setForm({ ...form, reportingManager: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="companyName">Company</Label>
              <Input id="companyName" value={form.companyName} onChange={(event) => setForm({ ...form, companyName: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="status">Status</Label>
              <Select id="status" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as FormState["status"] })}>
                {HR_STATUSES.map((value) => (
                  <option key={value} value={value}>{value.toLowerCase()}</option>
                ))}
              </Select>
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="profilePhotoUrl">Profile photo URL</Label>
              <Input id="profilePhotoUrl" placeholder="https://..." value={form.profilePhotoUrl} onChange={(event) => setForm({ ...form, profilePhotoUrl: event.target.value })} />
            </div>

            <div className="md:col-span-2">
              <Label>Permissions</Label>
              <div className="flex flex-wrap gap-2">
                {PERMISSION_KEYS.map((permission) => {
                  const active = form.permissions[permission.key];
                  return (
                    <button
                      key={permission.key}
                      type="button"
                      onClick={() => setForm({ ...form, permissions: { ...form.permissions, [permission.key]: !active } })}
                      className={`rounded-full border px-3 py-1.5 text-xs transition ${
                        active
                          ? "border-transparent bg-[color-mix(in_oklab,var(--primary)_16%,transparent)] text-[var(--primary)]"
                          : "border-[var(--border)] text-[var(--muted-foreground)]"
                      }`}
                    >
                      {permission.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {!editingUserId ? (
              <label className="flex items-center gap-2 text-sm md:col-span-2">
                <input
                  type="checkbox"
                  checked={form.sendInvite}
                  onChange={(event) => setForm({ ...form, sendInvite: event.target.checked })}
                  className="h-4 w-4 rounded border-[var(--border)]"
                />
                Send invitation email with the temporary password
              </label>
            ) : null}

            <div className="md:col-span-2">
              <Button variant="gradient" loading={busy === "save"} onClick={submit}>
                {editingUserId ? "Save changes" : "Create HR account"}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState
          icon={<UserPlus className="h-5 w-5" />}
          title="No HR accounts yet"
          description="Create the first HR account. Recruiters cannot self-register — every account is issued from here."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => (
            <Card key={row.userId} className="flex flex-col">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="truncate">{row.fullName}</CardTitle>
                    <CardDescription className="truncate">{row.email}</CardDescription>
                  </div>
                  <Badge tone={statusTone(row.status)}>{row.status.toLowerCase()}</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-2 text-sm">
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="primary">{row.employeeId}</Badge>
                  <Badge>{row.department}</Badge>
                  <Badge tone="accent">{row.designation}</Badge>
                  {row.mustChangePassword ? <Badge tone="warning">pending first login</Badge> : null}
                </div>
                <p className="text-xs text-[var(--muted-foreground)]">
                  {row.employmentType.replace("_", " ").toLowerCase()}
                  {row.branch ? ` · ${row.branch}` : ""}
                  {row.joiningDate ? ` · joined ${formatDate(row.joiningDate)}` : ""}
                </p>
                <p className="text-xs text-[var(--muted-foreground)]">
                  {row.lastLoginAt ? `Last login ${formatRelative(row.lastLoginAt)}` : "Never signed in"}
                  {row.invitedAt ? ` · invited ${formatRelative(row.invitedAt)}` : ""}
                </p>
                <div className="flex flex-wrap gap-1">
                  {PERMISSION_KEYS.filter((permission) => row.permissions[permission.key]).map((permission) => (
                    <span key={`${row.userId}-${permission.key}`} className="rounded-md bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] text-[var(--muted-foreground)]">
                      {permission.label}
                    </span>
                  ))}
                </div>
              </CardContent>
              <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] p-3">
                <Button variant="outline" size="sm" onClick={() => startEdit(row)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                {row.status === "ACTIVE" ? (
                  <Button variant="ghost" size="sm" loading={busy === `suspend-${row.userId}`} onClick={() => act(row, "suspend")}>
                    <ShieldOff className="h-3.5 w-3.5" /> Suspend
                  </Button>
                ) : (
                  <Button variant="ghost" size="sm" loading={busy === `activate-${row.userId}`} onClick={() => act(row, "activate")}>
                    <UserCheck className="h-3.5 w-3.5" /> Activate
                  </Button>
                )}
                <Button variant="ghost" size="sm" loading={busy === `reset-${row.userId}`} onClick={() => act(row, "reset")}>
                  <KeyRound className="h-3.5 w-3.5" /> Reset
                </Button>
                <Button variant="ghost" size="sm" loading={busy === `invite-${row.userId}`} onClick={() => act(row, "invite")}>
                  <Mail className="h-3.5 w-3.5" /> Invite
                </Button>
                <Button variant="ghost" size="sm" loading={busy === `delete-${row.userId}`} onClick={() => act(row, "delete")}>
                  <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
