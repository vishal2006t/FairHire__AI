"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";
import { formatDate } from "@/lib/utils";
import { USER_ROLES, type UserRole } from "@/constants";

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export function UserTable({ initial }: { initial: AdminUserRow[] }) {
  const [users, setUsers] = useState(initial);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(false);

  async function reload() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (role) params.set("role", role);
      const result = await apiClient.get<{ items: AdminUserRow[] }>(`/api/admin/users?${params.toString()}`);
      setUsers(result.items);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not load users");
    } finally {
      setLoading(false);
    }
  }

  async function update(userId: string, payload: { isActive?: boolean; role?: UserRole }) {
    try {
      await apiClient.patch("/api/admin/users", { userId, ...payload });
      setUsers((current) => current.map((user) => (user.id === userId ? { ...user, ...payload } : user)));
      toast.success("User updated");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Update failed");
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 pt-5">
          <Input placeholder="Search name or email" value={search} onChange={(event) => setSearch(event.target.value)} className="max-w-xs" />
          <Select value={role} onChange={(event) => setRole(event.target.value)} className="max-w-[200px]">
            <option value="">All roles</option>
            {USER_ROLES.map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </Select>
          <Button loading={loading} onClick={reload}>Filter</Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="overflow-x-auto scroll-thin pt-5">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-[var(--muted-foreground)]">
                <th className="pb-2">User</th>
                <th className="pb-2">Role</th>
                <th className="pb-2">Status</th>
                <th className="pb-2">Joined</th>
                <th className="pb-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-t border-[var(--border)]">
                  <td className="py-3">
                    <p className="font-medium">{user.name}</p>
                    <p className="text-xs text-[var(--muted-foreground)]">{user.email}</p>
                  </td>
                  <td className="py-3">
                    <Select value={user.role} onChange={(event) => update(user.id, { role: event.target.value as UserRole })} className="h-8 w-[150px] text-xs">
                      {USER_ROLES.map((value) => (
                        <option key={value} value={value}>{value}</option>
                      ))}
                    </Select>
                  </td>
                  <td className="py-3">
                    <Badge tone={user.isActive ? "success" : "danger"}>{user.isActive ? "active" : "disabled"}</Badge>
                  </td>
                  <td className="py-3 text-[var(--muted-foreground)]">{formatDate(user.createdAt)}</td>
                  <td className="py-3 text-right">
                    <Button variant="outline" size="sm" onClick={() => update(user.id, { isActive: !user.isActive })}>
                      {user.isActive ? "Deactivate" : "Activate"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
