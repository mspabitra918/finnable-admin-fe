"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useToast } from "@/components/toast";
import { Button, Card, EmptyState, ErrorBanner, Input, LoadingBlock, PageHeader, Pagination, SearchInput, Select, StatusBadge, Td, Th, statusLabel } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { dateTime, humanize, money, pacificToday } from "@/lib/format";
import { APPLICATION_STATUSES } from "@/lib/types";
import { useAsync, useDebounced } from "@/lib/useAsync";

type Preset = "today" | "7d" | "30d" | "all" | "custom";
const PRESETS: { key: Preset; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "all", label: "All time" },
  { key: "custom", label: "Custom" },
];

type SortKey = "created_at" | "loan_amount" | "status" | "first_name";

function ApplicationsInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { can } = useAuth();
  const toast = useToast();

  // URL is the source of truth so filters survive refresh / back navigation.
  const status = params.get("status") ?? "";
  const preset = (params.get("range") as Preset) ?? (status ? "all" : "today");
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const page = Number(params.get("page") ?? 1);
  const sortBy = (params.get("sort") as SortKey) ?? "created_at";
  const sortOrder = (params.get("order") as "asc" | "desc") ?? "desc";

  const [searchText, setSearchText] = useState(params.get("q") ?? "");
  const search = useDebounced(searchText.trim(), 350);
  const [exporting, setExporting] = useState(false);

  const setParams = (patch: Record<string, string | number | null>, resetPage = true) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, String(v));
    }
    if (resetPage) next.delete("page");
    router.replace(`/applications?${next.toString()}`, { scroll: false });
  };

  useEffect(() => {
    if (search !== (params.get("q") ?? "")) setParams({ q: search || null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // Translate the preset into the backend's date params. With no date params
  // and no search, the backend defaults to "today" — so "all" sends all=1.
  const range = (() => {
    switch (preset) {
      case "today":
        return { dateFrom: pacificToday(), dateTo: pacificToday() };
      case "7d":
        return { dateFrom: pacificToday(-6), dateTo: pacificToday() };
      case "30d":
        return { dateFrom: pacificToday(-29), dateTo: pacificToday() };
      case "custom":
        return from || to ? { dateFrom: from || undefined, dateTo: to || undefined } : { all: true };
      default:
        return { all: true };
    }
  })();

  const list = useAsync(
    () => api.listApplications({ page, limit: 20, status: status || undefined, search: search || undefined, sortBy, sortOrder, ...range }),
    [page, status, search, sortBy, sortOrder, preset, from, to],
  );

  const toggleSort = (key: SortKey) => {
    const order = sortBy === key && sortOrder === "desc" ? "asc" : "desc";
    setParams({ sort: key, order });
  };

  async function onExport() {
    setExporting(true);
    try {
      await api.exportApplications();
      toast("CSV export downloaded");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setExporting(false);
    }
  }

  const d = list.data;

  return (
    <>
      <PageHeader
        title="Applications"
        subtitle={d ? `${d.total.toLocaleString()} matching application${d.total === 1 ? "" : "s"}` : " "}
        actions={
          can("admin", "reviewer") && (
            <Button variant="secondary" onClick={onExport} loading={exporting}>
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden>
                <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.69L6.28 8.47a.75.75 0 0 0-1.06 1.06l4.25 4.25a.75.75 0 0 0 1.06 0l4.25-4.25a.75.75 0 1 0-1.06-1.06l-2.97 2.97V2.75Z" />
                <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
              </svg>
              Export all (CSV)
            </Button>
          )
        }
      />

      {/* Filters — one row above the table */}
      <Card className="mb-4 flex flex-wrap items-center gap-3 p-3">
        <SearchInput value={searchText} onChange={setSearchText} placeholder="Name, email, phone, SSN or app ID" />
        <Select className="w-auto" value={status} onChange={(e) => setParams({ status: e.target.value || null })} aria-label="Status">
          <option value="">All statuses</option>
          {APPLICATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusLabel(s)}
            </option>
          ))}
        </Select>
        <div className="inline-flex rounded-xl bg-gray-50 p-1 ring-1 ring-gray-200">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              onClick={() => setParams({ range: p.key, ...(p.key !== "custom" ? { from: null, to: null } : {}) })}
              className={`rounded-lg px-3 py-1.5 text-sm font-bold transition ${preset === p.key ? "bg-white text-brand-700 shadow-sm ring-1 ring-gray-200" : "text-gray-500 hover:text-ink"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {preset === "custom" && (
          <div className="flex items-center gap-2">
            <Input type="date" className="w-auto" value={from} max={to || undefined} onChange={(e) => setParams({ from: e.target.value || null })} aria-label="From" />
            <span className="text-gray-400">–</span>
            <Input type="date" className="w-auto" value={to} min={from || undefined} onChange={(e) => setParams({ to: e.target.value || null })} aria-label="To" />
          </div>
        )}
        {search && preset !== "all" && <p className="text-xs text-gray-500">Search covers the selected dates only.</p>}
      </Card>

      {list.error && (
        <div className="mb-4">
          <ErrorBanner message={list.error} onRetry={list.reload} />
        </div>
      )}

      <Card className="overflow-hidden">
        {!d && list.loading ? (
          <LoadingBlock />
        ) : d && d.applications.length === 0 ? (
          <EmptyState title="No applications found" body="Try a wider date range or clear the filters." />
        ) : d ? (
          <div className={`overflow-x-auto transition-opacity ${list.loading ? "opacity-60" : ""}`}>
            <table className="w-full text-sm">
              <thead className="border-b border-gray-100 bg-gray-50/60">
                <tr>
                  <Th>ID</Th>
                  <SortTh label="Applicant" k="first_name" sortBy={sortBy} order={sortOrder} onSort={toggleSort} />
                  <SortTh label="Amount" k="loan_amount" sortBy={sortBy} order={sortOrder} onSort={toggleSort} />
                  <Th>Purpose</Th>
                  <Th>Location</Th>
                  <SortTh label="Status" k="status" sortBy={sortBy} order={sortOrder} onSort={toggleSort} />
                  <SortTh label="Submitted" k="created_at" sortBy={sortBy} order={sortOrder} onSort={toggleSort} />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {d.applications.map((app) => (
                  <tr key={app.application_id} className="cursor-pointer transition hover:bg-brand-50/40" onClick={() => router.push(`/applications/${app.application_id}`)}>
                    <Td className="font-mono text-xs text-gray-500">
                      <Link href={`/applications/${app.application_id}`} onClick={(e) => e.stopPropagation()} className="hover:text-brand-600">
                        #{app.application_id}
                      </Link>
                    </Td>
                    <Td>
                      <p className="font-bold text-ink">
                        {app.first_name} {app.last_name}
                      </p>
                      <p className="text-xs text-gray-500">{app.email}</p>
                    </Td>
                    <Td className="font-bold tabular-nums">
                      {money(app.loan_amount)}
                      {app.loan_term ? <span className="ml-1 text-xs font-normal text-gray-400">/ {app.loan_term} mo</span> : null}
                    </Td>
                    <Td className="text-gray-600">{humanize(app.loan_purpose)}</Td>
                    <Td className="whitespace-nowrap text-gray-600">{[app.city, app.state].filter(Boolean).join(", ") || "—"}</Td>
                    <Td>
                      <StatusBadge status={app.status} />
                    </Td>
                    <Td className="whitespace-nowrap text-gray-500">{dateTime(app.created_at)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {d && <Pagination page={d.page} totalPages={d.totalPages} total={d.total} onPage={(p) => setParams({ page: p }, false)} />}
      </Card>
    </>
  );
}

function SortTh({ label, k, sortBy, order, onSort }: { label: string; k: SortKey; sortBy: string; order: string; onSort: (k: SortKey) => void }) {
  const active = sortBy === k;
  return (
    <Th>
      <button onClick={() => onSort(k)} className={`inline-flex items-center gap-1 uppercase ${active ? "text-brand-700" : "hover:text-ink"}`}>
        {label}
        <span aria-hidden className={active ? "" : "opacity-30"}>
          {active && order === "asc" ? "↑" : "↓"}
        </span>
      </button>
    </Th>
  );
}

export default function ApplicationsPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <ApplicationsInner />
    </Suspense>
  );
}
