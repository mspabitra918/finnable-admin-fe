"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, ConfirmModal, EmptyState, ErrorBanner, Field, Input, LoadingBlock, Modal, PageHeader, Pagination, SearchInput, Select, Td, Th } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { dateOnly, relative } from "@/lib/format";
import type { AdminUser, Role } from "@/lib/types";
import { useAsync, useDebounced } from "@/lib/useAsync";

const ROLES: { value: Role; label: string; desc: string }[] = [
  { value: "admin", label: "Admin", desc: "Everything, incl. team, deletes and sensitive data" },
  { value: "reviewer", label: "Reviewer", desc: "View and edit applications, change status, export" },
  { value: "viewer", label: "Viewer", desc: "Read-only access" },
];

export default function UsersPage() {
  const { user: me, can } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState("");
  const search = useDebounced(searchText.trim(), 350);
  const [role, setRole] = useState("");
  const [adding, setAdding] = useState(false);
  const [target, setTarget] = useState<AdminUser | null>(null);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    if (!can("admin")) router.replace("/");
  }, [can, router]);

  useEffect(() => setPage(1), [search, role]);

  const list = useAsync(() => api.listUsers({ page, limit: 20, search: search || undefined, role: role || undefined }), [page, search, role]);
  const d = list.data;

  async function toggleActive() {
    if (!target) return;
    setToggling(true);
    try {
      await (target.is_active ? api.deactivateUser(target.id) : api.activateUser(target.id));
      toast(`${target.name} ${target.is_active ? "deactivated" : "activated"}`);
      setTarget(null);
      list.reload();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setToggling(false);
    }
  }

  if (!can("admin")) return null;

  return (
    <>
      <PageHeader title="Team" subtitle="People who can sign in to this portal" actions={<Button onClick={() => setAdding(true)}>+ Add user</Button>} />

      <Card className="mb-4 flex flex-wrap items-center gap-3 p-3">
        <SearchInput value={searchText} onChange={setSearchText} placeholder="Search name or email" />
        <Select className="w-auto" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </Select>
      </Card>

      {list.error && (
        <div className="mb-4">
          <ErrorBanner message={list.error} onRetry={list.reload} />
        </div>
      )}

      <Card className="overflow-hidden">
        {!d && list.loading ? (
          <LoadingBlock />
        ) : d && d.users.length === 0 ? (
          <EmptyState title="No users found" />
        ) : d ? (
          <div className={`overflow-x-auto ${list.loading ? "opacity-60" : ""}`}>
            <table className="w-full text-sm">
              <thead className="border-b border-gray-100 bg-gray-50/60">
                <tr>
                  <Th>User</Th>
                  <Th>Role</Th>
                  <Th>Status</Th>
                  <Th>Last sign-in</Th>
                  <Th>Added</Th>
                  <Th className="text-right">Actions</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {d.users.map((u) => (
                  <tr key={u.id} className={u.is_active ? "" : "bg-gray-50/60"}>
                    <Td>
                      <div className="flex items-center gap-3">
                        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-extrabold uppercase text-brand-700">{u.name?.[0] ?? "?"}</div>
                        <div>
                          <p className="font-bold">
                            {u.name} {u.id === me?.id && <span className="text-xs font-semibold text-gray-400">(you)</span>}
                          </p>
                          <p className="text-xs text-gray-500">{u.email}</p>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <Badge tone={u.role === "admin" ? "brand" : "gray"}>{u.role}</Badge>
                    </Td>
                    <Td>{u.is_active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Deactivated</Badge>}</Td>
                    <Td className="text-gray-500">{u.last_login ? relative(u.last_login) : "Never"}</Td>
                    <Td className="text-gray-500">{dateOnly(u.created_at)}</Td>
                    <Td className="text-right">
                      {u.id !== me?.id && (
                        <Button size="sm" variant={u.is_active ? "ghost" : "secondary"} className={u.is_active ? "text-red-600 hover:bg-red-50 hover:text-red-700" : ""} onClick={() => setTarget(u)}>
                          {u.is_active ? "Deactivate" : "Activate"}
                        </Button>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {d && <Pagination page={d.page} totalPages={d.totalPages} total={d.total} onPage={setPage} />}
      </Card>

      <AddUserModal
        open={adding}
        onClose={() => setAdding(false)}
        onCreated={() => {
          setAdding(false);
          list.reload();
        }}
      />

      <ConfirmModal
        open={!!target}
        onClose={() => setTarget(null)}
        onConfirm={toggleActive}
        loading={toggling}
        danger={target?.is_active}
        title={target?.is_active ? "Deactivate user?" : "Activate user?"}
        confirmLabel={target?.is_active ? "Deactivate" : "Activate"}
        body={
          target?.is_active ? (
            <>
              <b>{target.name}</b> will be signed out and won&apos;t be able to sign in until reactivated.
            </>
          ) : (
            <>
              <b>{target?.name}</b> will be able to sign in again with their existing password.
            </>
          )
        }
      />
    </>
  );
}

function AddUserModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "reviewer" as Role });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({ name: "", email: "", password: "", role: "reviewer" });
      setError(null);
    }
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.register({ ...form, email: form.email.trim(), name: form.name.trim() });
      toast(`${form.name || form.email} added`);
      onCreated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a team member"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="add-user" loading={saving}>
            Add user
          </Button>
        </>
      }
    >
      <form id="add-user" onSubmit={submit} className="space-y-3">
        {error && <ErrorBanner message={error} />}
        <Field label="Full name">
          <Input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
        </Field>
        <Field label="Email">
          <Input type="email" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
        </Field>
        <Field label="Temporary password" hint="At least 8 characters. Share it securely.">
          <Input type="password" autoComplete="new-password" required value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-xs font-bold uppercase tracking-wide text-gray-500">Role</legend>
          <div className="space-y-2">
            {ROLES.map((r) => (
              <label key={r.value} className={`flex cursor-pointer items-start gap-3 rounded-xl p-3 ring-1 transition ${form.role === r.value ? "bg-brand-50 ring-brand-300" : "ring-gray-200 hover:bg-gray-50"}`}>
                <input type="radio" name="role" className="mt-1 accent-brand-600" checked={form.role === r.value} onChange={() => setForm((f) => ({ ...f, role: r.value }))} />
                <span>
                  <span className="block text-sm font-bold">{r.label}</span>
                  <span className="block text-xs text-gray-500">{r.desc}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
