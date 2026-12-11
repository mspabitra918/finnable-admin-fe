"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmModal,
  ErrorBanner,
  Field,
  Input,
  LoadingBlock,
  Select,
  StatusBadge,
  statusLabel,
} from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { dateOnly, dateTime, humanize, money } from "@/lib/format";
import {
  APPLICATION_STATUSES,
  VERIFICATION_STATUSES,
  type ApplicationDetail,
  type AuditEntry,
  type BankVerification,
} from "@/lib/types";
import { useAsync } from "@/lib/useAsync";

// ── Field definitions ─────────────────────────────────────
// `key` is the field in the GET response; `patch` is the key PATCH expects
// (defaults to `key`). Fields without `patch: false` are editable.

type Kind = "text" | "number" | "date" | "money" | "bool" | "datetime";
interface FieldDef {
  key: string;
  label: string;
  kind?: Kind;
  patch?: string | false;
  wide?: boolean;
}

const SECTIONS: { title: string; fields: FieldDef[] }[] = [
  {
    title: "Personal",
    fields: [
      { key: "first_name", label: "First name" },
      { key: "last_name", label: "Last name" },
      { key: "email", label: "Email" },
      { key: "phone", label: "Phone" },
      { key: "date_of_birth", label: "Date of birth", kind: "date" },
      { key: "dl_state", label: "Driver's licence state" },
    ],
  },
  {
    title: "Address",
    fields: [
      { key: "street_address", label: "Street address", wide: true },
      // { key: "address_line2", label: "Address line 2" },
      { key: "city", label: "City" },
      { key: "state", label: "State" },
      { key: "zip_code", label: "ZIP" },
      { key: "country", label: "Country" },
      { key: "housing_status", label: "Housing" },
      { key: "years_at_address", label: "Years at address", kind: "number" },
      {
        key: "monthly_housing_cost",
        label: "Monthly housing cost",
        kind: "money",
      },
    ],
  },
  {
    title: "Employment & income",
    fields: [
      { key: "employment_status", label: "Employment status" },
      { key: "employer_name", label: "Employer" },
      { key: "job_title", label: "Job title" },
      { key: "employer_phone", label: "Employer phone" },
      { key: "net_monthly_income", label: "Net monthly income", kind: "money" },
      {
        key: "employment_length_mo",
        label: "Employment length (months)",
        kind: "number",
      },
      { key: "income_source", label: "Income source" },
      { key: "pay_frequency", label: "Pay frequency" },
      { key: "next_pay_date", label: "Next pay date", kind: "date" },
    ],
  },
  {
    title: "Loan request",
    fields: [
      { key: "loan_amount", label: "Amount", kind: "money" },
      { key: "loan_term", label: "Term (months)", kind: "number" },
      { key: "loan_purpose", label: "Purpose" },
      { key: "loan_purpose_other_detail", label: "Purpose detail", wide: true },
    ],
  },
  {
    title: "Bank account",
    fields: [
      { key: "bank_name", label: "Bank" },
      { key: "account_type", label: "Account type" },
      { key: "bank_account_age", label: "Account age" },
      { key: "current_balance_band", label: "Balance band" },
      {
        key: "direct_deposit",
        label: "Direct deposit",
        kind: "bool",
        patch: false,
      },
      {
        key: "bank_verification_completed",
        label: "Bank verification done",
        kind: "bool",
        patch: false,
      },
    ],
  },
  {
    title: "Source & timeline",
    fields: [
      { key: "utm_source", label: "UTM source", patch: false },
      { key: "utm_medium", label: "UTM medium", patch: false },
      { key: "utm_campaign", label: "UTM campaign", patch: false },
      { key: "utm_content", label: "UTM content", patch: false },
      { key: "created_at", label: "Submitted", kind: "datetime", patch: false },
      {
        key: "updated_at",
        label: "Last updated",
        kind: "datetime",
        patch: false,
      },
      { key: "reviewed_at", label: "Reviewed", kind: "datetime", patch: false },
      { key: "funded_at", label: "Funded", kind: "datetime", patch: false },
    ],
  },
];

/** Sensitive values: masked by default; edits are write-only (blank = keep). */
const SENSITIVE: {
  key: string;
  label: string;
  reveal?: "ssn" | "driverLicense" | "accountNumber";
  patch: string;
}[] = [
  { key: "ssn_decrypted", label: "SSN", reveal: "ssn", patch: "ssn_decrypted" },
  {
    key: "dl_decrypted",
    label: "Driver's licence #",
    reveal: "driverLicense",
    patch: "dl_decrypted",
  },
  {
    key: "account_decrypted",
    label: "Account number",
    reveal: "accountNumber",
    patch: "account_decrypted",
  },
  {
    key: "routing_number_encrypted",
    label: "Routing number",
    patch: "routing_number",
  },
];

const toInput = (v: unknown, kind?: Kind) => {
  if (v === null || v === undefined) return "";
  if (kind === "date") {
    const s = String(v);
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
  }
  return String(v);
};

function display(v: unknown, kind?: Kind) {
  if (v === null || v === undefined || v === "")
    return <span className="text-gray-300">—</span>;
  switch (kind) {
    case "money":
      return money(v);
    case "date":
      return dateOnly(v);
    case "datetime":
      return dateTime(v);
    case "bool":
      return v ? <Badge tone="green">Yes</Badge> : <Badge>No</Badge>;
    case "number":
      return String(v);
    default:
      return typeof v === "string" && /^[a-z]+(_[a-z]+)+$/.test(v)
        ? humanize(v)
        : String(v);
  }
}

const mask = (v: unknown) => (v ? `•••• ${String(v).slice(-4)}` : "—");

// ── Page ──────────────────────────────────────────────────

export default function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useAsync(
    () => api.getApplication(id),
    [id],
  );

  if (error) return <ErrorBanner message={error} onRetry={reload} />;
  if (!data) return loading ? <LoadingBlock /> : null;
  return (
    <Detail
      app={data.application}
      bv={data.bankVerification}
      audit={data.auditLog}
      reload={reload}
    />
  );
}

function Detail({
  app,
  bv,
  audit,
  reload,
}: {
  app: ApplicationDetail;
  bv: BankVerification | null;
  audit: AuditEntry[];
  reload: () => void;
}) {
  const { can } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const id = app.application_id;
  const canEdit = can("admin", "reviewer");

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [nextStatus, setNextStatus] = useState(app.status);
  const [confirmStatus, setConfirmStatus] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const [revealed, setRevealed] = useState<Record<
    string,
    string | null
  > | null>(null);
  const [revealing, setRevealing] = useState(false);

  const original = useMemo(() => {
    const o: Record<string, string> = {};
    for (const s of SECTIONS)
      for (const f of s.fields)
        if (f.patch !== false) o[f.key] = toInput(app[f.key], f.kind);
    return o;
  }, [app]);

  function startEdit() {
    setForm({ ...original });
    setEditing(true);
  }

  async function save() {
    const body: Record<string, unknown> = {};
    for (const s of SECTIONS)
      for (const f of s.fields) {
        if (f.patch === false) continue;
        if ((form[f.key] ?? "") !== original[f.key])
          body[f.patch ?? f.key] = form[f.key];
      }
    for (const f of SENSITIVE)
      if (form[f.key]?.trim()) body[f.patch] = form[f.key].trim();

    if (!Object.keys(body).length) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await api.updateApplication(id, body);
      toast("Application updated");
      setEditing(false);
      setRevealed(null);
      reload();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function saveStatus() {
    setStatusSaving(true);
    try {
      await api.updateApplication(id, { status: nextStatus });
      toast(`Status set to ${statusLabel(nextStatus)}`);
      setConfirmStatus(false);
      reload();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setStatusSaving(false);
    }
  }

  async function reveal() {
    setRevealing(true);
    try {
      const r = await api.revealSensitive(id);
      setRevealed({
        ssn: r.ssn,
        driverLicense: r.driverLicense,
        accountNumber: r.accountNumber,
      });
      toast("Sensitive data revealed — this access was logged");
      reload();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setRevealing(false);
    }
  }

  async function onDelete() {
    setDeleting(true);
    try {
      await api.deleteApplication(id);
      toast(`Application #${id} deleted`);
      router.replace("/applications");
    } catch (e) {
      toast((e as Error).message, "error");
      setDeleting(false);
    }
  }

  async function onDownload() {
    setDownloading(true);
    try {
      await api.downloadAgreement(id);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
      <Link
        href="/applications"
        className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-gray-500 hover:text-brand-600"
      >
        ← Applications
      </Link>

      {/* Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight">
              {app.first_name} {app.last_name}
            </h1>
            <StatusBadge status={app.status} />
          </div>
          <p className="mt-1 text-sm text-gray-500">
            <span className="font-mono">#{id}</span> · {String(app.email)} ·
            submitted {dateTime(app.created_at)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={onDownload}
            loading={downloading}
          >
            Loan agreement (PDF)
          </Button>
          {/* {canEdit && !editing && (
            <Button variant="secondary" onClick={startEdit}>
              Edit details
            </Button>
          )} */}
          {can("admin") && (
            <Button
              variant="ghost"
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        {/* Left: details */}
        <div className="space-y-6">
          {editing && (
            <div className="sticky top-16 z-10 flex items-center justify-between gap-3 rounded-2xl bg-brand-600 px-5 py-3 text-white shadow-lg shadow-brand-600/20 lg:top-4">
              <p className="text-sm font-semibold">
                Editing details — only changed fields are saved.
              </p>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  className="text-white hover:bg-white/10 hover:text-white"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </Button>
                <Button variant="secondary" loading={saving} onClick={save}>
                  Save changes
                </Button>
              </div>
            </div>
          )}

          {SECTIONS.map((s) => (
            <Card key={s.title}>
              <CardHeader title={s.title} />
              <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
                {s.fields.map((f) => (
                  <div key={f.key} className={f.wide ? "sm:col-span-2" : ""}>
                    {editing && f.patch !== false ? (
                      <Field label={f.label}>
                        <Input
                          type={
                            f.kind === "date"
                              ? "date"
                              : f.kind === "number" || f.kind === "money"
                                ? "number"
                                : "text"
                          }
                          step="any"
                          value={form[f.key] ?? ""}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, [f.key]: e.target.value }))
                          }
                        />
                      </Field>
                    ) : (
                      <>
                        <dt className="text-xs font-bold uppercase tracking-wide text-gray-500">
                          {f.label}
                        </dt>
                        <dd className="mt-1 break-words text-sm font-semibold text-ink">
                          {display(app[f.key], f.kind)}
                        </dd>
                      </>
                    )}
                  </div>
                ))}
              </dl>
            </Card>
          ))}

          {/* Sensitive */}
          <Card className="ring-brand-100">
            <CardHeader
              title="Sensitive identifiers"
              subtitle={
                can("admin", "reviewer")
                  ? "Masked by default. Revealing is recorded in the audit log."
                  : "Masked. Only admins can reveal full values."
              }
              action={
                can("admin", "reviewer") &&
                !editing &&
                (revealed ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setRevealed(null)}
                  >
                    Hide
                  </Button>
                ) : (
                  <Button size="sm" onClick={reveal} loading={revealing}>
                    Reveal
                  </Button>
                ))
              }
            />
            <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
              {SENSITIVE.map((f) => (
                <div key={f.key}>
                  {editing ? (
                    <Field label={f.label} hint="Leave blank to keep">
                      <Input
                        autoComplete="off"
                        value={form[f.key] ?? ""}
                        placeholder={mask(app[f.key])}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, [f.key]: e.target.value }))
                        }
                      />
                    </Field>
                  ) : (
                    <>
                      <dt className="text-xs font-bold uppercase tracking-wide text-gray-500">
                        {f.label}
                      </dt>
                      <dd className="mt-1 font-mono text-sm font-semibold">
                        {revealed && f.reveal
                          ? (revealed[f.reveal] ?? "—")
                          : revealed && !f.reveal
                            ? String(app[f.key] ?? "—")
                            : mask(app[f.key])}
                      </dd>
                    </>
                  )}
                </div>
              ))}
            </dl>
          </Card>
        </div>

        {/* Right rail */}
        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Status"
              subtitle={
                app.reviewed_at
                  ? `Last reviewed ${dateTime(app.reviewed_at)}`
                  : "Not yet reviewed"
              }
            />
            <div className="space-y-3 p-5">
              <Select
                value={nextStatus}
                disabled={!canEdit}
                onChange={(e) => setNextStatus(e.target.value)}
                aria-label="Status"
              >
                {APPLICATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {statusLabel(s)}
                  </option>
                ))}
              </Select>
              {canEdit ? (
                <Button
                  className="w-full"
                  disabled={nextStatus === app.status}
                  onClick={() => setConfirmStatus(true)}
                >
                  Update status
                </Button>
              ) : (
                <p className="text-xs text-gray-500">
                  Viewers can't change status.
                </p>
              )}
            </div>
          </Card>

          <BankVerificationCard
            id={id}
            bv={bv}
            canEdit={canEdit}
            canSeeSecrets={can("admin")}
            onSaved={reload}
          />

          <Card>
            <CardHeader
              title="Activity"
              subtitle={`${audit.length} event${audit.length === 1 ? "" : "s"}`}
            />
            {audit.length === 0 ? (
              <p className="p-5 text-sm text-gray-400">No activity yet.</p>
            ) : (
              <ol className="max-h-[480px] space-y-4 overflow-y-auto p-5">
                {audit.map((e) => (
                  <li
                    key={e.id}
                    className="relative border-l-2 border-brand-100 pl-4"
                  >
                    <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-brand-500" />
                    <p className="text-sm font-bold">
                      {humanize(e.action.toLowerCase())}
                    </p>
                    <AuditDetails details={e.details} />
                    <p className="mt-0.5 text-xs text-gray-500">
                      {e.performed_by} · {dateTime(e.created_at)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>

      <ConfirmModal
        open={confirmStatus}
        onClose={() => setConfirmStatus(false)}
        onConfirm={saveStatus}
        loading={statusSaving}
        title="Change status?"
        confirmLabel="Update status"
        body={
          <>
            Move <b>#{id}</b> from <b>{statusLabel(app.status)}</b> to{" "}
            <b>{statusLabel(nextStatus)}</b>. The applicant will be emailed
            about the change.
          </>
        }
      />
      <ConfirmModal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={onDelete}
        loading={deleting}
        danger
        title="Delete application?"
        confirmLabel="Delete permanently"
        body={
          <>
            This permanently deletes application <b>#{id}</b> for{" "}
            {app.first_name} {app.last_name}. This can't be undone.
          </>
        }
      />
    </>
  );
}

function AuditDetails({
  details,
}: {
  details: Record<string, unknown> | null;
}) {
  if (!details || typeof details !== "object") return null;
  const entries = Object.entries(details).filter(
    ([, v]) => v !== null && v !== undefined && v !== "",
  );
  if (!entries.length) return null;
  return (
    <p className="mt-0.5 break-words text-xs text-gray-600">
      {entries
        .slice(0, 4)
        .map(
          ([k, v]) =>
            `${humanize(k)}: ${Array.isArray(v) ? v.join(", ") : typeof v === "object" ? JSON.stringify(v) : String(v)}`,
        )
        .join(" · ")}
    </p>
  );
}

// ── Bank verification ─────────────────────────────────────

function BankVerificationCard({
  id,
  bv,
  canEdit,
  canSeeSecrets,
  onSaved,
}: {
  id: string;
  bv: BankVerification | null;
  canEdit: boolean;
  canSeeSecrets: boolean;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    verification_status: "",
    online_banking_username: "",
    online_banking_password: "",
  });

  if (!bv) {
    return (
      <Card>
        <CardHeader title="Bank verification" />
        <p className="p-5 text-sm text-gray-400">
          The applicant hasn't submitted bank verification yet.
        </p>
      </Card>
    );
  }

  async function save() {
    const body: Record<string, string> = {};
    if (
      form.verification_status &&
      form.verification_status !== bv!.verification_status
    )
      body.verification_status = form.verification_status;
    if (form.online_banking_username.trim())
      body.online_banking_username = form.online_banking_username.trim();
    if (form.online_banking_password)
      body.online_banking_password = form.online_banking_password;
    if (!Object.keys(body).length) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await api.updateApplication(id, { bankVerification: body });
      toast("Bank verification updated");
      setEditing(false);
      onSaved();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  const row = (label: string, value: React.ReactNode) => (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );

  return (
    <Card>
      <CardHeader
        title="Bank verification"
        subtitle={`Submitted ${dateTime(bv.created_at)}`}
        action={
          canEdit &&
          editing && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setForm({
                  verification_status: bv.verification_status,
                  online_banking_username: "",
                  online_banking_password: "",
                });
                setEditing(true);
              }}
            >
              Edit
            </Button>
          )
        }
      />
      {editing ? (
        <div className="space-y-3 p-5">
          <Field label="Verification status">
            <Select
              value={form.verification_status}
              onChange={(e) =>
                setForm((f) => ({ ...f, verification_status: e.target.value }))
              }
            >
              {VERIFICATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {humanize(s)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Online banking username" hint="Leave blank to keep">
            <Input
              autoComplete="off"
              value={form.online_banking_username}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  online_banking_username: e.target.value,
                }))
              }
            />
          </Field>
          <Field label="Online banking password" hint="Leave blank to keep">
            <Input
              type="password"
              autoComplete="new-password"
              value={form.online_banking_password}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  online_banking_password: e.target.value,
                }))
              }
            />
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button loading={saving} onClick={save}>
              Save
            </Button>
          </div>
        </div>
      ) : (
        <dl className="divide-y divide-gray-100 px-5 py-2">
          {row(
            "Status",
            <Badge
              tone={
                bv.verification_status === "verified" ||
                bv.verification_status === "bank_verification_completed"
                  ? "green"
                  : bv.verification_status === "failed"
                    ? "red"
                    : "brand"
              }
            >
              {humanize(bv.verification_status)}
            </Badge>,
          )}
          {row("Name", bv.full_name ?? "—")}
          {row("Email", bv.email ?? "—")}
          {row("Bank", bv.bank_name ?? "—")}
          {row("Account type", humanize(bv.account_type))}
          {row(
            "Username",
            <span className="font-mono">
              {/* {canSeeSecrets && show
                ? (bv.online_banking_username ?? "—")
                : mask(bv.online_banking_username)} */}
              {bv.online_banking_username}
            </span>,
          )}
          {row(
            "Password",
            <span className="font-mono">
              {/* {canSeeSecrets && show
                ? (bv.online_banking_password ?? "—")
                : bv.online_banking_password
                  ? "••••••••"
                  : "—"} */}
              {bv.online_banking_password}
            </span>,
          )}
          {canSeeSecrets && (
            <div className="py-2 text-right">
              <button
                onClick={() => setShow((s) => !s)}
                className="text-xs font-bold text-brand-600 hover:text-brand-700"
              >
                {show ? "Hide credentials" : "Show credentials"}
              </button>
            </div>
          )}
        </dl>
      )}
    </Card>
  );
}
