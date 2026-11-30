import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminError, AdminShell } from "@/components/admin/AdminShell";
import { AdminUsersManager, type ManagedUser } from "@/components/admin/AdminUsersManager";
import { adminGate } from "@/lib/moderation/server";
import { PERMISSIONS } from "@/lib/roles/rules";

export const metadata = { title: "Yetkiler & Modlar | LahmacunTube Admin", robots: { index: false } };

const PREVIEW_USERS: ManagedUser[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    username: "gekdake",
    displayName: "Gekdake",
    avatarUrl: null,
    role: "owner",
    permissions: [...PERMISSIONS],
    verified: true,
    customTitle: "Kurucu",
    bannedAt: null,
    mutedUntil: null,
    channelHandle: "gekdake",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    username: "usta_asci",
    displayName: "Usta Asci",
    avatarUrl: null,
    role: "moderator",
    permissions: ["moderate_videos", "moderate_comments", "mute_users", "verify_channels"],
    verified: true,
    customTitle: "Bas Moderator",
    bannedAt: null,
    mutedUntil: null,
    channelHandle: "usta_asci",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    username: "citir_izleyici",
    displayName: "Citir Izleyici",
    avatarUrl: null,
    role: "vip",
    permissions: [],
    verified: false,
    customTitle: "Ilk Destekci",
    bannedAt: null,
    mutedUntil: null,
    channelHandle: "citir_izleyici",
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    username: "yeni_kanal",
    displayName: "Yeni Kanal",
    avatarUrl: null,
    role: "user",
    permissions: [],
    verified: false,
    customTitle: "",
    bannedAt: null,
    mutedUntil: null,
    channelHandle: "yeni_kanal",
  },
];

async function UsersBody() {
  const gate = await adminGate();
  if (gate.kind === "hidden") notFound();

  if (gate.kind === "preview") {
    return (
      <AdminShell
        tab="users"
        title="Yetkiler, Moderatorler & Kullanicilar"
        hint="Baskalarini Moderator, Admin veya VIP yapin; kisiye ozel yetki kutucuklarini yonetin."
        preview
      >
        <AdminUsersManager initialUsers={PREVIEW_USERS} preview />
      </AdminShell>
    );
  }

  const { data, error } = await gate.supabase.rpc("admin_list_users", { q: "", role_filter: "", lim: 200 });
  if (error) {
    return (
      <AdminShell tab="users" title="Yetkiler, Moderatorler & Kullanicilar">
        <AdminError code="not_set_up" />
      </AdminShell>
    );
  }

  const rows: ManagedUser[] = (Array.isArray(data) ? data : []).map((r: Record<string, unknown>) => ({
    id: String(r.id ?? ""),
    username: String(r.username ?? ""),
    displayName: String(r.display_name || r.username || ""),
    avatarUrl: (r.avatar_url as string | null) ?? null,
    role: String(r.role ?? "user"),
    permissions: Array.isArray(r.permissions) ? (r.permissions as string[]) : [],
    verified: Boolean(r.verified),
    customTitle: String(r.custom_title ?? ""),
    bannedAt: (r.banned_at as string | null) ?? null,
    mutedUntil: (r.muted_until as string | null) ?? null,
    channelHandle: (r.channel_handle as string | null) ?? null,
  }));

  return (
    <AdminShell
      tab="users"
      title="Yetkiler, Moderatorler & Kullanicilar"
      hint="Baskalarini Moderator, Admin veya VIP yapin; kisiye ozel yetki kutucuklarini yonetin."
    >
      <AdminUsersManager initialUsers={rows} />
    </AdminShell>
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<div className="p-8 text-[14px] text-text-2">Yukleniyor...</div>}>
      <UsersBody />
    </Suspense>
  );
}
