"use client";

import { Building2, Globe, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Input, Label } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";
import { formatDate } from "@/lib/utils";

export interface CompanyView {
  id: string;
  name: string;
  slug: string;
  website: string | null;
  industry: string | null;
  employees: number | null;
  logoUrl: string | null;
  hrCount: number;
  jobCount: number;
  createdAt: string;
}

const EMPTY = { name: "", website: "", industry: "", employees: "", logoUrl: "" };

/** CEO-only multi-tenant company directory. */
export function CompanyManager({ initial }: { initial: CompanyView[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [open, setOpen] = useState(initial.length === 0);
  const [busy, setBusy] = useState<string | null>(null);

  async function reload() {
    setBusy("filter");
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      const result = await apiClient.get<{ items: CompanyView[] }>(`/api/admin/companies?${params.toString()}`);
      setRows(result.items);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not load companies");
    } finally {
      setBusy(null);
    }
  }

  async function submit() {
    setBusy("save");
    try {
      const payload = {
        name: form.name,
        website: form.website,
        industry: form.industry,
        logoUrl: form.logoUrl,
        ...(form.employees ? { employees: Number(form.employees) } : {}),
      };
      if (editingId) {
        await apiClient.put(`/api/admin/companies/${editingId}`, payload);
        toast.success("Company updated");
      } else {
        await apiClient.post("/api/admin/companies", payload);
        toast.success("Company created");
      }
      setForm(EMPTY);
      setEditingId(null);
      setOpen(false);
      await reload();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not save company");
    } finally {
      setBusy(null);
    }
  }

  async function remove(row: CompanyView) {
    setBusy(`delete-${row.id}`);
    try {
      await apiClient.del(`/api/admin/companies/${row.id}`);
      toast.success("Company deleted");
      await reload();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not delete company");
    } finally {
      setBusy(null);
    }
  }

  function startEdit(row: CompanyView) {
    setEditingId(row.id);
    setOpen(true);
    setForm({
      name: row.name,
      website: row.website ?? "",
      industry: row.industry ?? "",
      employees: row.employees ? String(row.employees) : "",
      logoUrl: row.logoUrl ?? "",
    });
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 pt-5">
          <Input placeholder="Search companies" value={search} onChange={(event) => setSearch(event.target.value)} className="max-w-xs" />
          <Button variant="outline" loading={busy === "filter"} onClick={reload}><Search className="h-4 w-4" /> Filter</Button>
          <Badge tone="primary" className="ml-auto">{rows.length} companies</Badge>
          <Button
            variant={open ? "outline" : "gradient"}
            onClick={() => {
              setOpen(!open);
              setEditingId(null);
              setForm(EMPTY);
            }}
          >
            <Plus className="h-4 w-4" /> {open ? "Close" : "New company"}
          </Button>
        </CardContent>
      </Card>

      {open ? (
        <Card className="gradient-border">
          <CardHeader>
            <CardTitle>{editingId ? "Edit company" : "Create company"}</CardTitle>
            <CardDescription>Companies scope HR accounts and job postings for multi-tenant deployments.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div>
              <Label htmlFor="name">Company name</Label>
              <Input id="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="industry">Industry</Label>
              <Input id="industry" placeholder="Software" value={form.industry} onChange={(event) => setForm({ ...form, industry: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="website">Website</Label>
              <Input id="website" placeholder="https://company.com" value={form.website} onChange={(event) => setForm({ ...form, website: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="employees">Employees</Label>
              <Input id="employees" type="number" min={0} value={form.employees} onChange={(event) => setForm({ ...form, employees: event.target.value })} />
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="logoUrl">Logo URL</Label>
              <Input id="logoUrl" placeholder="https://..." value={form.logoUrl} onChange={(event) => setForm({ ...form, logoUrl: event.target.value })} />
            </div>
            <div className="md:col-span-2">
              <Button variant="gradient" loading={busy === "save"} onClick={submit}>
                {editingId ? "Save changes" : "Create company"}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState icon={<Building2 className="h-5 w-5" />} title="No companies yet" description="Create a company to scope recruiters and job postings." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => (
            <Card key={row.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="truncate">{row.name}</CardTitle>
                    <CardDescription className="truncate">{row.industry ?? "Industry not set"}</CardDescription>
                  </div>
                  <Badge tone="primary">{row.slug}</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-2 text-sm">
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="accent"><Users className="h-3 w-3" /> {row.hrCount} HR</Badge>
                  <Badge tone="success">{row.jobCount} jobs</Badge>
                  {row.employees ? <Badge>{row.employees.toLocaleString()} employees</Badge> : null}
                </div>
                {row.website ? (
                  <a href={row.website} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-xs text-[var(--primary)] hover:underline">
                    <Globe className="h-3 w-3" /> {row.website}
                  </a>
                ) : null}
                <p className="text-xs text-[var(--muted-foreground)]">Added {formatDate(row.createdAt)}</p>
              </CardContent>
              <div className="flex gap-2 border-t border-[var(--border)] p-3">
                <Button variant="outline" size="sm" onClick={() => startEdit(row)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                <Button variant="ghost" size="sm" loading={busy === `delete-${row.id}`} onClick={() => remove(row)}>
                  <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" /> Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
