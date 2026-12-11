"use client";

import { useState } from "react";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, CardHeader, Input, Modal, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { dateTime } from "@/lib/format";

export default function AccountPage() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  async function deactivate() {
    setBusy(true);
    try {
      await api.deactivateSelf();
      toast("Your account has been deactivated");
      logout();
    } catch (e) {
      toast((e as Error).message, "error");
      setBusy(false);
    }
  }

  const row = (label: string, value: React.ReactNode) => (
    <div className="grid grid-cols-3 gap-4 py-3 text-sm">
      <dt className="text-gray-500">{label}</dt>
      <dd className="col-span-2 font-semibold">{value}</dd>
    </div>
  );

  return (
    <>
      <PageHeader title="My account" />
      <div className="max-w-2xl space-y-6">
        <Card>
          <CardHeader title="Profile" />
          <dl className="divide-y divide-gray-100 px-5">
            {row("Name", user.name)}
            {row("Email", user.email)}
            {row("Role", <Badge tone={user.role === "admin" ? "brand" : "gray"}>{user.role}</Badge>)}
            {row("Last sign-in", user.last_login ? dateTime(user.last_login) : "—")}
            {row("Member since", dateTime(user.created_at))}
          </dl>
        </Card>

        <Card className="ring-red-100">
          <CardHeader title="Deactivate account" subtitle="You'll be signed out immediately. An admin can reactivate you later." />
          <div className="flex justify-end p-5">
            <Button variant="danger" onClick={() => setConfirming(true)}>
              Deactivate my account
            </Button>
          </div>
        </Card>
      </div>

      <Modal
        open={confirming}
        onClose={() => {
          setConfirming(false);
          setTyped("");
        }}
        title="Deactivate your account?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy} disabled={typed.trim().toLowerCase() !== user.email.toLowerCase()} onClick={deactivate}>
              Deactivate
            </Button>
          </>
        }
      >
        <p className="mb-3 text-sm text-gray-600">
          You won&apos;t be able to sign in until another admin reactivates you. Type <b>{user.email}</b> to confirm.
        </p>
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={user.email} autoComplete="off" />
      </Modal>
    </>
  );
}
