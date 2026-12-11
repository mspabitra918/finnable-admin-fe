"use client";

import { useState } from "react";
import { money, num } from "@/lib/format";
import type { AnalyticsPoint } from "@/lib/types";

// ── Helpers ───────────────────────────────────────────────

/** "Nice" axis maximum and 4 evenly-spaced ticks (including 0). */
function niceTicks(max: number): number[] {
  if (max <= 0) return [0, 1, 2, 3];
  const raw = max / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  return [0, step, step * 2, step * 3];
}

/** Buckets are Pacific local time without a zone ("YYYY-MM-DDTHH:MM:SS"). */
export function bucketLabel(bucket: string, unit: "hour" | "day" | "month", long = false) {
  const [d, t = "00:00:00"] = bucket.split("T");
  const [y, m, day] = d.split("-").map(Number);
  const hour = Number(t.slice(0, 2));
  const date = new Date(Date.UTC(y, m - 1, day, hour));
  const fmt = (o: Intl.DateTimeFormatOptions) => date.toLocaleString("en-US", { ...o, timeZone: "UTC" });
  if (unit === "hour") return long ? fmt({ month: "short", day: "numeric", hour: "numeric" }) : fmt({ hour: "numeric" });
  if (unit === "month") return fmt({ month: "short", year: long ? "numeric" : "2-digit" });
  return fmt({ month: "short", day: "numeric", ...(long ? { weekday: "short" } : {}) });
}

// ── Column chart: applications per bucket ─────────────────

export function ApplicationsChart({ series, unit }: { series: AnalyticsPoint[]; unit: "hour" | "day" | "month" }) {
  const [hover, setHover] = useState<number | null>(null);
  const ticks = niceTicks(Math.max(0, ...series.map((p) => p.total)));
  const top = ticks[ticks.length - 1];
  const gap = series.length > 60 ? "gap-px" : series.length > 20 ? "gap-0.5" : "gap-1.5";
  const labelEvery = Math.ceil(series.length / 7);
  const h = hover === null ? null : series[hover];

  return (
    <div>
      <div className="relative h-64 pl-10">
        {/* gridlines + y labels */}
        {ticks.map((t) => (
          <div key={t} className="absolute left-10 right-0 border-t border-gray-100" style={{ bottom: `${(t / top) * 100}%` }}>
            <span className="absolute -left-10 -top-2 w-8 text-right text-[11px] tabular-nums text-gray-400">{num(t)}</span>
          </div>
        ))}

        {/* bars */}
        <div className={`relative flex h-full items-end ${gap}`} onMouseLeave={() => setHover(null)}>
          {series.map((p, i) => (
            <div
              key={p.bucket}
              className="group relative flex h-full flex-1 cursor-default items-end"
              onMouseEnter={() => setHover(i)}
              aria-label={`${bucketLabel(p.bucket, unit, true)}: ${p.total} applications`}
            >
              <div
                className={`w-full rounded-t-[4px] transition-colors ${hover === i ? "bg-brand-700" : "bg-brand-500"}`}
                style={{ height: p.total ? `max(${(p.total / top) * 100}%, 2px)` : 0 }}
              />
            </div>
          ))}
        </div>

        {/* tooltip */}
        {h && hover !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 w-48 -translate-x-1/2 rounded-xl bg-white p-3 text-xs shadow-lg ring-1 ring-gray-200"
            style={{ left: `calc(2.5rem + (100% - 2.5rem) * ${(hover + 0.5) / series.length})` }}
          >
            <p className="mb-1.5 font-bold text-ink">{bucketLabel(h.bucket, unit, true)}</p>
            <Row label="Applications" value={num(h.total)} strong />
            <Row label="Requested" value={money(h.amount)} />
            <Row label="Funded" value={`${num(h.funded)} · ${money(h.funded_amount)}`} />
            <Row label="Bank verified" value={num(h.verified)} />
            <Row label="In progress" value={num(h.in_progress)} />
            <Row label="Declined" value={num(h.declined)} />
          </div>
        )}
      </div>

      {/* x labels */}
      <div className="mt-2 flex pl-10">
        {series.map((p, i) => (
          <div key={p.bucket} className="relative flex-1">
            {i % labelEvery === 0 && (
              <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] text-gray-400">{bucketLabel(p.bucket, unit)}</span>
            )}
          </div>
        ))}
      </div>
      <div className="h-4" />
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3 py-0.5">
      <span className="text-gray-500">{label}</span>
      <span className={`tabular-nums ${strong ? "font-bold text-ink" : "text-gray-700"}`}>{value}</span>
    </div>
  );
}

// ── Horizontal bar list (ranked categories) ───────────────

export function BarList({ rows, emptyText = "No data for this period" }: { rows: { label: string; count: number; amount: number }[]; emptyText?: string }) {
  if (!rows.length) return <p className="py-8 text-center text-sm text-gray-400">{emptyText}</p>;
  const max = Math.max(...rows.map((r) => r.count));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${num(r.count)} applications, ${money(r.amount)} requested`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-semibold text-ink">{r.label}</span>
            <span className="shrink-0 tabular-nums text-gray-500">
              <b className="text-ink">{num(r.count)}</b> · {money(r.amount)}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-gray-100">
            <div className="h-full rounded-full bg-brand-500" style={{ width: `${(r.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
