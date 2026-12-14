"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import type { Role } from "@/lib/types";

const ICONS = {
  dashboard: "M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z",
  applications:
    "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm-1 7V3.5L18.5 9H13ZM8 13h8v2H8v-2Zm0 4h5v2H8v-2Z",
  users:
    "M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5C15 14.17 10.33 13 8 13Zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5Z",
  messages:
    "M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 4-8 5-8-5V6l8 5 8-5v2Z",
  account:
    "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4Z",
};

const NAV: {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  roles?: Role[];
}[] = [
  // { href: "/", label: "Dashboard", icon: "dashboard" },
  { href: "/applications", label: "Applications", icon: "applications" },
  { href: "/messages", label: "Messages", icon: "messages" },
  { href: "/users", label: "Team", icon: "users", roles: ["admin"] },
];

export default function Sidebar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const { user, can } = useAuth();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-ink/30 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-gray-100 bg-white transition-transform lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center gap-2 px-6">
          <span className="text-[26px] font-extrabold lowercase tracking-tight text-brand-600">
            finnable
          </span>
          <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-brand-700">
            Admin
          </span>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV.filter((n) => !n.roles || can(...n.roles)).map((n) => {
            const active = isActive(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                onClick={onClose}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold transition ${
                  active
                    ? "bg-brand-50 text-brand-700"
                    : "text-gray-600 hover:bg-gray-50 hover:text-ink"
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className={`h-5 w-5 ${active ? "text-brand-600" : "text-gray-400"}`}
                  fill="currentColor"
                  aria-hidden
                >
                  <path d={ICONS[n.icon]} />
                </svg>
                {n.label}
              </Link>
            );
          })}
        </nav>

        {user && <UserMenu onNavigate={onClose} />}
      </aside>
    </>
  );
}

/** Bottom-of-sidebar profile button; opens a small menu above it. */
function UserMenu({ onNavigate }: { onNavigate: () => void }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on route change, outside click, or Escape.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;
  const onAccount = pathname.startsWith("/account");

  return (
    <div ref={ref} className="relative border-t border-gray-100 p-3">
      {open && (
        <div
          role="menu"
          className="absolute bottom-full left-3 right-3 mb-2 overflow-hidden rounded-2xl bg-white py-1.5 shadow-xl ring-1 ring-gray-200"
        >
          <div className="border-b border-gray-100 px-4 pb-2.5 pt-1.5">
            <p className="truncate text-sm font-bold">{user.name}</p>
            <p className="truncate text-xs text-gray-500">{user.email}</p>
          </div>
          <Link
            href="/account"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onNavigate();
            }}
            className={`mx-1.5 mt-1.5 flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition ${
              onAccount
                ? "bg-brand-50 text-brand-700"
                : "text-gray-700 hover:bg-gray-50 hover:text-ink"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className={`h-5 w-5 ${onAccount ? "text-brand-600" : "text-gray-400"}`}
              fill="currentColor"
              aria-hidden
            >
              <path d={ICONS.account} />
            </svg>
            My account
          </Link>
          <button
            role="menuitem"
            onClick={logout}
            className="mx-1.5 mb-0.5 flex w-[calc(100%-0.75rem)] items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-gray-700 transition hover:bg-red-50 hover:text-red-700"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 text-gray-400"
              fill="currentColor"
              aria-hidden
            >
              <path d="M10 17v-3H3v-4h7V7l5 5-5 5Zm3-14h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6v-2h6V5h-6V3Z" />
            </svg>
            Sign out
          </button>
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex w-full items-center gap-3 rounded-xl p-2 text-left transition ${open || onAccount ? "bg-brand-50" : "hover:bg-gray-50"}`}
      >
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-extrabold uppercase text-brand-700">
          {user.name?.[0] ?? user.email[0]}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{user.name}</p>
          <p className="truncate text-xs capitalize text-gray-500">
            {user.role}
          </p>
        </div>
        <svg
          viewBox="0 0 20 20"
          className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
          fill="currentColor"
          aria-hidden
        >
          <path
            fillRule="evenodd"
            d="M14.77 12.79a.75.75 0 0 1-1.06-.02L10 8.83l-3.71 3.94a.75.75 0 1 1-1.08-1.04l4.25-4.5a.75.75 0 0 1 1.08 0l4.25 4.5a.75.75 0 0 1-.02 1.06Z"
            clipRule="evenodd"
          />
        </svg>
      </button>
    </div>
  );
}
