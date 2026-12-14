// "use client";

// import Link from "next/link";
// import { useState } from "react";
// import { ApplicationsChart, BarList } from "@/components/charts";
// import { Card, CardHeader, ErrorBanner, LoadingBlock, PageHeader, statusLabel } from "@/components/ui";
// import { api } from "@/lib/api";
// import { useAuth } from "@/lib/auth";
// import { humanize, money, moneyCompact, num, relative } from "@/lib/format";
// import { ANALYTICS_RANGES, type AnalyticsRange } from "@/lib/types";
// import { useAsync } from "@/lib/useAsync";

// const RANGE_LABEL: Record<AnalyticsRange, string> = { "1d": "Today", "7d": "7 days", "30d": "30 days", "90d": "90 days", "1y": "12 months" };
// const PREV_LABEL: Record<AnalyticsRange, string> = { "1d": "yesterday", "7d": "prior 7 days", "30d": "prior 30 days", "90d": "prior 90 days", "1y": "prior 12 months" };

// export default function DashboardPage() {
//   const { user } = useAuth();
//   const [range, setRange] = useState<AnalyticsRange>("30d");
//   const stats = useAsync(() => api.stats(), []);
//   const analytics = useAsync(() => api.analytics(range), [range]);
//   const a = analytics.data?.analytics;
//   const s = stats.data?.stats;

//   return (
//     <>
//       <PageHeader
//         title={`Welcome back${user?.name ? `, ${user.name.split(" ")[0]}` : ""}`}
//         subtitle={a ? `Updated ${relative(a.generatedAt)} · all times Pacific` : "Loading the latest numbers…"}
//         actions={
//           <div className="inline-flex rounded-xl bg-white p-1 ring-1 ring-gray-200" role="tablist" aria-label="Date range">
//             {ANALYTICS_RANGES.map((r) => (
//               <button
//                 key={r}
//                 role="tab"
//                 aria-selected={range === r}
//                 onClick={() => setRange(r)}
//                 className={`rounded-lg px-3 py-1.5 text-sm font-bold transition ${range === r ? "bg-brand-600 text-white" : "text-gray-600 hover:text-ink"}`}
//               >
//                 {RANGE_LABEL[r]}
//               </button>
//             ))}
//           </div>
//         }
//       />

//       {/* All-time headline counts (/stats) */}
//       {stats.error ? (
//         <div className="mb-6">
//           <ErrorBanner message={stats.error} onRetry={stats.reload} />
//         </div>
//       ) : (
//         <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
//           <MiniStat label="All applications" value={s && num(s.total)} />
//           <MiniStat label="Total requested" value={s && moneyCompact(s.totalLoanAmount)} />
//           <MiniStat label="Avg. loan" value={s && money(s.averageLoanAmount)} />
//           <MiniStat label="Verification pending" value={s && num(s.bank_verification_pending)} href="/applications?status=bank_verification_pending" />
//           <MiniStat label="Bank verified" value={s && num(s.bank_verification_completed)} href="/applications?status=bank_verification_completed" />
//           <MiniStat label="Funded" value={s && num(s.funded)} href="/applications?status=funded" />
//         </div>
//       )}

//       {analytics.error && <ErrorBanner message={analytics.error} onRetry={analytics.reload} />}

//       {!a && analytics.loading && <LoadingBlock />}

//       {a && (
//         <div className={`space-y-6 transition-opacity ${analytics.loading ? "opacity-60" : ""}`}>
//           {/* Period KPIs vs previous period (/analytics) */}
//           <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
//             <Kpi label="Applications" value={num(a.current.total)} cur={a.current.total} prev={a.previous.total} prevLabel={PREV_LABEL[range]} />
//             <Kpi label="Amount requested" value={money(a.current.amount)} cur={a.current.amount} prev={a.previous.amount} prevLabel={PREV_LABEL[range]} />
//             <Kpi label="Funded" value={num(a.current.funded)} sub={money(a.current.funded_amount)} cur={a.current.funded} prev={a.previous.funded} prevLabel={PREV_LABEL[range]} />
//             <Kpi label="Declined" value={num(a.current.declined)} cur={a.current.declined} prev={a.previous.declined} prevLabel={PREV_LABEL[range]} invert />
//           </div>

//           <Card>
//             <CardHeader
//               title="Applications over time"
//               subtitle={`Per ${a.unit} · ${RANGE_LABEL[range].toLowerCase()} · hover a bar for the breakdown`}
//             />
//             <div className="px-5 pb-2 pt-5">
//               <ApplicationsChart series={a.series} unit={a.unit} />
//             </div>
//           </Card>

//           <div className="grid gap-6 lg:grid-cols-3">
//             <Card>
//               <CardHeader title="By status" subtitle="Applications in this period" />
//               <div className="p-5">
//                 <BarList rows={a.statusBreakdown.map((r) => ({ label: statusLabel(r.status), count: r.count, amount: r.amount }))} />
//               </div>
//             </Card>
//             <Card>
//               <CardHeader title="Top states" />
//               <div className="p-5">
//                 <BarList rows={a.topStates.map((r) => ({ label: r.state || "Unknown", count: r.count, amount: r.amount }))} />
//               </div>
//             </Card>
//             <Card>
//               <CardHeader title="Loan purposes" />
//               <div className="p-5">
//                 <BarList rows={a.purposes.map((r) => ({ label: humanize(r.purpose || "Unknown"), count: r.count, amount: r.amount }))} />
//               </div>
//             </Card>
//           </div>
//         </div>
//       )}
//     </>
//   );
// }

// function MiniStat({ label, value, href }: { label: string; value?: string; href?: string }) {
//   const body = (
//     <>
//       <p className="text-xs font-bold uppercase tracking-wide text-gray-500">{label}</p>
//       <p className="mt-1 text-xl font-extrabold tabular-nums text-ink">{value ?? <span className="inline-block h-6 w-16 animate-pulse rounded bg-gray-100" />}</p>
//     </>
//   );
//   const cls = "block rounded-2xl bg-white px-4 py-3.5 ring-1 ring-gray-100 shadow-sm";
//   return href ? (
//     <Link href={href} className={`${cls} transition hover:ring-brand-200`}>
//       {body}
//     </Link>
//   ) : (
//     <div className={cls}>{body}</div>
//   );
// }

// function Kpi({ label, value, sub, cur, prev, prevLabel, invert }: { label: string; value: string; sub?: string; cur: number; prev: number; prevLabel: string; invert?: boolean }) {
//   const pct = prev > 0 ? ((cur - prev) / prev) * 100 : null;
//   const up = cur > prev;
//   const flat = cur === prev;
//   const good = flat ? null : invert ? !up : up;
//   return (
//     <Card className="p-5">
//       <p className="text-sm font-semibold text-gray-500">{label}</p>
//       <p className="mt-1 text-3xl font-extrabold tabular-nums tracking-tight">{value}</p>
//       {sub && <p className="text-sm font-semibold text-gray-500">{sub}</p>}
//       <p className="mt-2 text-xs text-gray-500">
//         <span className={`font-bold ${good === null ? "text-gray-500" : good ? "text-emerald-700" : "text-red-700"}`}>
//           {flat ? "No change" : `${up ? "▲" : "▼"} ${pct === null ? "new" : `${Math.abs(pct).toFixed(pct !== 0 && Math.abs(pct) < 10 ? 1 : 0)}%`}`}
//         </span>{" "}
//         vs {prevLabel}
//       </p>
//     </Card>
//   );
// }

// app/page.tsx
import { redirect } from "next/navigation";

export default function HomePage() {
  redirect("/applications");
}
