"use client";

import { useEffect, useState } from "react";
import { Badge, Card, EmptyState, ErrorBanner, LoadingBlock, PageHeader, Pagination, SearchInput } from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { useAsync, useDebounced } from "@/lib/useAsync";

export default function MessagesPage() {
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState("");
  const search = useDebounced(searchText.trim(), 350);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => setPage(1), [search]);

  const list = useAsync(() => api.listMessages({ page, limit: 20, search: search || undefined }), [page, search]);
  const d = list.data;

  return (
    <>
      <PageHeader title="Messages" subtitle="Submissions from the website contact form" />

      <Card className="mb-4 p-3">
        <SearchInput value={searchText} onChange={setSearchText} placeholder="Search name, email or subject" />
      </Card>

      {list.error && (
        <div className="mb-4">
          <ErrorBanner message={list.error} onRetry={list.reload} />
        </div>
      )}

      <Card className="overflow-hidden">
        {!d && list.loading ? (
          <LoadingBlock />
        ) : d && d.messages.length === 0 ? (
          <EmptyState title="No messages" body={search ? "Nothing matches that search." : "Contact-form submissions will show up here."} />
        ) : d ? (
          <ul className={`divide-y divide-gray-100 ${list.loading ? "opacity-60" : ""}`}>
            {d.messages.map((m) => {
              const open = openId === m.id;
              return (
                <li key={m.id}>
                  <button onClick={() => setOpenId(open ? null : m.id)} aria-expanded={open} className="flex w-full items-start gap-4 px-5 py-4 text-left transition hover:bg-brand-50/40">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-extrabold uppercase text-brand-700">{m.name?.[0] ?? "?"}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-bold">{m.name}</span>
                        <span className="text-sm text-gray-500">{m.email}</span>
                        {m.replied_at ? <Badge tone="green">Replied</Badge> : !m.is_read ? <Badge tone="brand">New</Badge> : null}
                      </div>
                      <p className="mt-0.5 truncate text-sm font-semibold text-ink">{m.subject || "(no subject)"}</p>
                      {!open && <p className="truncate text-sm text-gray-500">{m.message}</p>}
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-xs text-gray-400">{dateTime(m.created_at)}</span>
                  </button>
                  {open && (
                    <div className="px-5 pb-5 pl-[4.25rem]">
                      <p className="whitespace-pre-wrap rounded-xl bg-gray-50 p-4 text-sm leading-relaxed text-gray-700">{m.message}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-gray-500">
                        <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject ?? ""}`)}`} className="font-bold text-brand-600 hover:text-brand-700">
                          Reply by email →
                        </a>
                        {m.replied_at && <span>Replied {dateTime(m.replied_at)}</span>}
                        {m.ip_address && <span>IP {m.ip_address}</span>}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}
        {d && <Pagination page={d.page} totalPages={d.totalPages} total={d.total} onPage={setPage} />}
      </Card>
    </>
  );
}
