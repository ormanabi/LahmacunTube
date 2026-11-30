"use client";

import { useState } from "react";
import {
  DEFAULT_PERMISSIONS_BY_ROLE,
  effectivePermissions,
  effectiveRole,
  isFounderUsername,
  PERMISSIONS,
  PERMISSION_LABELS,
  ROLE_META,
  type PermissionKey,
  type UserRole,
} from "@/lib/roles/rules";
import { card } from "./AdminShell";

export type ManagedUser = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: string;
  permissions: string[];
  verified: boolean;
  customTitle: string;
  bannedAt: string | null;
  mutedUntil: string | null;
  channelHandle: string | null;
};

const ASSIGNABLE_ROLES: UserRole[] = ["admin", "moderator", "vip", "user"];

export function AdminUsersManager({
  initialUsers,
  preview,
}: {
  initialUsers: ManagedUser[];
  preview?: boolean;
}) {
  const [users, setUsers] = useState<ManagedUser[]>(initialUsers);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<string | null>(initialUsers[1]?.id ?? initialUsers[0]?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const filtered = users.filter((u) => {
    const r = effectiveRole(u.username, u.role);
    if (roleFilter !== "all" && r !== roleFilter) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      u.username.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q) ||
      (u.customTitle || "").toLowerCase().includes(q)
    );
  });

  const selected = users.find((u) => u.id === selectedId) ?? null;

  async function saveUser(next: ManagedUser, reason = "Yetki guncellemesi") {
    if (isFounderUsername(next.username)) {
      setNotice("Kurucu Gekdake hesabi korumali oldugu icin degistirilemez.");
      return;
    }
    setUsers((prev) => prev.map((x) => (x.id === next.id ? next : x)));
    if (preview) {
      setNotice(`@${next.username} yetkileri guncellendi (Onizleme modu).`);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/roles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: "set_role",
          targetUser: next.id,
          targetUsername: next.username,
          targetCurrentRole: selected?.role ?? "user",
          role: next.role,
          permissions: next.permissions,
          verified: next.verified,
          customTitle: next.customTitle,
          reason,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      setNotice(data.ok ? `@${next.username} basariyla guncellendi.` : `Hata: ${data.error ?? "islem basarisiz"}`);
    } catch {
      setNotice("Baglanti hatasi olustu.");
    } finally {
      setBusy(false);
    }
  }

  async function muteUser(target: ManagedUser, minutes: number) {
    if (isFounderUsername(target.username)) return;
    const mutedUntil = minutes > 0 ? new Date(Date.now() + minutes * 60_000).toISOString() : null;
    setUsers((prev) => prev.map((x) => (x.id === target.id ? { ...x, mutedUntil } : x)));
    if (preview) {
      setNotice(minutes > 0 ? `@${target.username} ${minutes} dk susturuldu.` : `@${target.username} susturmasi kaldirildi.`);
      return;
    }
    setBusy(true);
    try {
      await fetch("/api/admin/roles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "mute", targetUser: target.id, minutes }),
      });
      setNotice(minutes > 0 ? `@${target.username} ${minutes} dk susturuldu.` : `@${target.username} susturmasi kaldirildi.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className={`${card} p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-medium text-text">Kurucu &amp; Yetki Ozeti</h2>
            <p className="text-[13px] text-text-2">
              <strong>@Gekdake</strong> kalici Kurucu (Super Admin) olarak tanimlidir. Diger uyeleri tek tikla Moderator, Admin veya VIP yapabilir ve 10 farkli ozel yetki verebilirsiniz.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[12px] font-medium">
            <span className="rounded px-2.5 py-1" style={{ background: ROLE_META.owner.bg, color: ROLE_META.owner.color }}>
              Kurucu: {users.filter((u) => effectiveRole(u.username, u.role) === "owner").length}
            </span>
            <span className="rounded px-2.5 py-1" style={{ background: ROLE_META.admin.bg, color: ROLE_META.admin.color }}>
              Admin: {users.filter((u) => effectiveRole(u.username, u.role) === "admin").length}
            </span>
            <span className="rounded px-2.5 py-1" style={{ background: ROLE_META.moderator.bg, color: ROLE_META.moderator.color }}>
              Moderator: {users.filter((u) => effectiveRole(u.username, u.role) === "moderator").length}
            </span>
            <span className="rounded px-2.5 py-1" style={{ background: ROLE_META.vip.bg, color: ROLE_META.vip.color }}>
              VIP: {users.filter((u) => effectiveRole(u.username, u.role) === "vip").length}
            </span>
          </div>
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-[2px] border border-[var(--mark)] bg-[var(--mark)]/10 px-4 py-2.5 text-[13px] font-medium text-text">
          {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.25fr]">
        <div className={`${card} p-4`}>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Kullanici ara (@kullanici, isim, unvan)..."
              className="h-9 flex-1 rounded-[2px] border border-divider bg-transparent px-3 text-[13px] text-text outline-none focus:border-[var(--studio-accent)]"
            />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="h-9 rounded-[2px] border border-divider bg-surface px-2.5 text-[13px] text-text outline-none"
            >
              <option value="all">Tum Roller</option>
              <option value="owner">Kurucu</option>
              <option value="admin">Admin</option>
              <option value="moderator">Moderator</option>
              <option value="vip">VIP</option>
              <option value="user">Uye</option>
            </select>
          </div>

          <ul className="mt-3 max-h-[520px] divide-y divide-divider overflow-y-auto">
            {filtered.map((u) => {
              const r = effectiveRole(u.username, u.role);
              const meta = ROLE_META[r];
              const active = u.id === selectedId;
              return (
                <li key={u.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(u.id)}
                    className={`flex w-full items-center justify-between gap-3 px-3 py-3 text-left transition ${
                      active ? "bg-hover" : "hover:bg-hover/60"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[14px] font-medium text-text">{u.displayName}</span>
                        {u.verified && (
                          <span title="Dogrulanmis Kanal" className="inline-grid h-4 w-4 place-items-center rounded-full bg-[var(--mark)] text-[10px] font-bold text-white">
                            ✓
                          </span>
                        )}
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase"
                          style={{ color: meta.color, backgroundColor: meta.bg }}
                        >
                          {meta.short}
                        </span>
                        {u.customTitle && (
                          <span className="rounded bg-hover px-1.5 py-0.5 text-[10px] text-text-2">
                            {u.customTitle}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[12px] text-text-2">
                        @{u.username}
                        {u.mutedUntil ? " · Susturuldu" : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-[12px] text-[var(--link)]">Duzenle</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className={`${card} p-5`}>
          {!selected ? (
            <p className="text-[14px] text-text-2">Yetki duzenlemek icin soldan bir kullanici secin.</p>
          ) : (
            <SelectedUserEditor
              key={selected.id}
              user={selected}
              busy={busy}
              onSave={saveUser}
              onMute={muteUser}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function SelectedUserEditor({
  user,
  busy,
  onSave,
  onMute,
}: {
  user: ManagedUser;
  busy: boolean;
  onSave: (u: ManagedUser, reason?: string) => void;
  onMute: (u: ManagedUser, mins: number) => void;
}) {
  const founder = isFounderUsername(user.username);
  const currentRole = effectiveRole(user.username, user.role);
  const [role, setRole] = useState<UserRole>(currentRole);
  const [perms, setPerms] = useState<PermissionKey[]>(
    effectivePermissions(user.username, user.role, user.permissions),
  );
  const [verified, setVerified] = useState<boolean>(user.verified || founder);
  const [customTitle, setCustomTitle] = useState<string>(user.customTitle);

  function pickRole(nextRole: UserRole) {
    setRole(nextRole);
    setPerms([...DEFAULT_PERMISSIONS_BY_ROLE[nextRole]]);
  }

  function togglePerm(p: PermissionKey) {
    setPerms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-divider pb-4">
        <div>
          <h3 className="text-[18px] font-medium text-text">
            {user.displayName} <span className="text-[14px] font-normal text-text-2">@{user.username}</span>
          </h3>
          <p className="mt-0.5 text-[13px] text-text-2">
            Mevcut Rol: <strong>{ROLE_META[currentRole].label}</strong>
          </p>
        </div>
        {founder && (
          <span className="rounded bg-[var(--mark)]/15 px-3 py-1 text-[12px] font-bold text-[var(--mark)]">
            KURUCU KORUMASI AKTIF
          </span>
        )}
      </div>

      {founder ? (
        <p className="rounded bg-hover p-4 text-[13px] text-text-2">
          <strong>@Gekdake</strong> LahmacunTube Kurucu Admin hesabidir. Tum 10 yonetim ve moderasyon yetkisi kalici olarak aciktir; hicbir yonetici bu hesabin yetkisini alamaz veya engelleyemez.
        </p>
      ) : (
        <>
          <div>
            <p className="mb-2 text-[13px] font-medium text-text">Hizli Rol Ata</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ASSIGNABLE_ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  disabled={busy}
                  onClick={() => pickRole(r)}
                  className={`rounded-[2px] border px-3 py-2 text-[13px] font-medium transition ${
                    role === r
                      ? "border-[var(--mark)] bg-[var(--mark)]/12 text-[var(--mark)]"
                      : "border-divider text-text hover:bg-hover"
                  }`}
                >
                  {ROLE_META[r].short} Yap
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex items-center gap-2.5 rounded-[2px] border border-divider p-3 text-[13px] text-text">
              <input
                type="checkbox"
                checked={verified}
                onChange={(e) => setVerified(e.target.checked)}
                className="h-4 w-4 accent-[var(--mark)]"
              />
              <span>Dogrulanmis Kanal Rozeti (✓)</span>
            </label>
            <input
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              maxLength={40}
              placeholder="Ozel Unvan (orn: Bas Moderator, GeceNobetcisi)"
              className="h-11 rounded-[2px] border border-divider bg-transparent px-3 text-[13px] text-text outline-none focus:border-[var(--studio-accent)]"
            />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[13px] font-medium text-text">Kisiye Ozel Yetki Kutucuklari ({perms.length}/{PERMISSIONS.length})</p>
              <div className="flex gap-2 text-[12px]">
                <button type="button" onClick={() => setPerms([...PERMISSIONS])} className="text-[var(--link)] hover:underline">
                  Tumunu Sec
                </button>
                <button type="button" onClick={() => setPerms([])} className="text-text-2 hover:underline">
                  Temizle
                </button>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {PERMISSIONS.map((p) => {
                const checked = role === "admin" || perms.includes(p);
                return (
                  <label
                    key={p}
                    className="flex cursor-pointer items-start gap-2.5 rounded-[2px] border border-divider p-2.5 hover:bg-hover/50"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={role === "admin"}
                      onChange={() => togglePerm(p)}
                      className="mt-0.5 h-4 w-4 accent-[var(--mark)]"
                    />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium text-text">{PERMISSION_LABELS[p].title}</span>
                      <span className="block text-[11px] leading-4 text-text-2">{PERMISSION_LABELS[p].desc}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-divider pt-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[12px] text-text-2">Sustur:</span>
              {[
                { label: "15 dk", mins: 15 },
                { label: "1 saat", mins: 60 },
                { label: "24 saat", mins: 1440 },
                { label: "Kaldir", mins: 0 },
              ].map((m) => (
                <button
                  key={m.label}
                  type="button"
                  disabled={busy}
                  onClick={() => onMute(user, m.mins)}
                  className="rounded border border-divider px-2 py-1 text-[12px] text-text hover:bg-hover"
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onSave({
                  ...user,
                  role,
                  permissions: role === "admin" ? [...PERMISSIONS] : perms,
                  verified,
                  customTitle: customTitle.trim(),
                })
              }
              className="h-9 rounded-[2px] bg-[var(--mark)] px-5 text-[13px] font-medium uppercase text-white hover:opacity-90 disabled:opacity-50"
            >
              Yetkileri Kaydet
            </button>
          </div>
        </>
      )}
    </div>
  );
}
