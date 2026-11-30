// LahmacunTube Role, Moderator & Granular Permission System.
// Shared between Server Components, API routes, Client UI, and unit tests (no Next imports).

export const FOUNDER_USERNAME = "gekdake";

export const ROLES = ["owner", "admin", "moderator", "vip", "user"] as const;
export type UserRole = (typeof ROLES)[number];

export const PERMISSIONS = [
  "manage_roles",
  "verify_channels",
  "moderate_videos",
  "feature_videos",
  "moderate_comments",
  "ban_users",
  "mute_users",
  "manage_words",
  "send_announcements",
  "manage_flags",
] as const;
export type PermissionKey = (typeof PERMISSIONS)[number];

export const PERMISSION_LABELS: Record<PermissionKey, { title: string; desc: string }> = {
  manage_roles: {
    title: "Rol & Yetki Verme",
    desc: "Başkalarını Moderatör, Admin veya VIP yapabilir; özel yetki kutucuklarını değiştirebilir.",
  },
  verify_channels: {
    title: "Kanal Doğrulama (Tik ✓)",
    desc: "Kanallara resmi LahmacunTube onay rozeti verebilir veya kaldırabilir.",
  },
  moderate_videos: {
    title: "Video Moderasyonu",
    desc: "Kuralları ihlal eden videoları kaldırabilir, inceleyebilir ve itirazları onaylayabilir.",
  },
  feature_videos: {
    title: "Vitrine Video Sabitleme",
    desc: "Videoları Ana Sayfada 'Editörün Seçimi / Öne Çıkan' olarak sabitleyebilir.",
  },
  moderate_comments: {
    title: "Yorum Moderasyonu",
    desc: "Herhangi bir videodaki uygunsuz yorumları silebilir veya sabitleyebilir.",
  },
  ban_users: {
    title: "Ban & Kanal Askıya Alma",
    desc: "Kullanıcıları yasaklayabilir (ban), kanalları askıya alabilir ve uyarı (strike) verebilir.",
  },
  mute_users: {
    title: "Kullanıcı Susturma (Mute)",
    desc: "Kullanıcıların süreli veya süresiz olarak yorum yazmasını engelleyebilir.",
  },
  manage_words: {
    title: "Yasaklı Kelime Filtresi",
    desc: "Otomatik moderasyon kelime listesine kelime ekleyip çıkarabilir.",
  },
  send_announcements: {
    title: "Site Geneli Duyuru",
    desc: "Tüm kullanıcıların üst barda göreceği canlı duyuru banner'ı yayınlayabilir.",
  },
  manage_flags: {
    title: "Sistem & Özellik Bayrakları",
    desc: "Site özelliklerini (Feature Flags) ve bakım modunu açıp kapatabilir.",
  },
};

export const ROLE_META: Record<
  UserRole,
  { label: string; short: string; rank: number; color: string; bg: string }
> = {
  owner: {
    label: "Kurucu (Süper Admin)",
    short: "KURUCU",
    rank: 100,
    color: "#d9480f",
    bg: "rgba(217, 72, 15, 0.14)",
  },
  admin: {
    label: "Yönetici (Admin)",
    short: "ADMİN",
    rank: 80,
    color: "#c92a2a",
    bg: "rgba(201, 42, 42, 0.14)",
  },
  moderator: {
    label: "Moderatör",
    short: "MOD",
    rank: 50,
    color: "#0b7285",
    bg: "rgba(11, 114, 133, 0.14)",
  },
  vip: {
    label: "VIP Üye",
    short: "VIP",
    rank: 20,
    color: "#b45309",
    bg: "rgba(180, 83, 9, 0.14)",
  },
  user: {
    label: "Üye",
    short: "ÜYE",
    rank: 10,
    color: "#606060",
    bg: "rgba(96, 96, 96, 0.12)",
  },
};

export const DEFAULT_PERMISSIONS_BY_ROLE: Record<UserRole, readonly PermissionKey[]> = {
  owner: PERMISSIONS,
  admin: PERMISSIONS,
  moderator: [
    "moderate_videos",
    "moderate_comments",
    "mute_users",
    "manage_words",
  ],
  vip: [],
  user: [],
};

export function isRole(v: unknown): v is UserRole {
  return typeof v === "string" && (ROLES as readonly string[]).includes(v);
}

export function isPermission(v: unknown): v is PermissionKey {
  return typeof v === "string" && (PERMISSIONS as readonly string[]).includes(v);
}

export function cleanPermissions(list: unknown): PermissionKey[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<PermissionKey>();
  for (const item of list) {
    if (isPermission(item)) seen.add(item);
  }
  return [...seen];
}

/** True when username belongs to Gekdake (case-insensitive). */
export function isFounderUsername(username: string | null | undefined): boolean {
  return typeof username === "string" && username.trim().toLowerCase() === FOUNDER_USERNAME;
}

/** Effective role: Gekdake is always promoted to 'owner' regardless of stored role. */
export function effectiveRole(username: string | null | undefined, storedRole?: string | null): UserRole {
  if (isFounderUsername(username)) return "owner";
  if (isRole(storedRole)) return storedRole;
  return "user";
}

/** Effective permissions combining role defaults + explicit per-user permissions. */
export function effectivePermissions(
  username: string | null | undefined,
  storedRole?: string | null,
  customPermissions?: readonly string[] | null,
): PermissionKey[] {
  const role = effectiveRole(username, storedRole);
  if (role === "owner" || role === "admin") return [...PERMISSIONS];
  const merged = new Set<PermissionKey>(DEFAULT_PERMISSIONS_BY_ROLE[role]);
  if (Array.isArray(customPermissions)) {
    for (const p of customPermissions) {
      if (isPermission(p)) merged.add(p);
    }
  }
  return [...merged];
}

export function hasPermission(
  actor: { username?: string | null; role?: string | null; permissions?: readonly string[] | null } | null | undefined,
  perm: PermissionKey,
): boolean {
  if (!actor) return false;
  return effectivePermissions(actor.username, actor.role, actor.permissions).includes(perm);
}

export function isStaffUser(
  actor: { username?: string | null; role?: string | null; permissions?: readonly string[] | null } | null | undefined,
): boolean {
  if (!actor) return false;
  const role = effectiveRole(actor.username, actor.role);
  if (role === "owner" || role === "admin" || role === "moderator") return true;
  return effectivePermissions(actor.username, actor.role, actor.permissions).length > 0;
}

/** Hierarchy check: nobody can modify Gekdake, and you can only modify people strictly below your rank (except owner). */
export function canModifyUser(
  actor: { id?: string; username?: string | null; role?: string | null; permissions?: readonly string[] | null },
  target: { id?: string; username?: string | null; role?: string | null },
  desiredRole?: UserRole,
): { ok: true } | { ok: false; error: string } {
  if (isFounderUsername(target.username)) {
    return { ok: false, error: "founder_protected" };
  }
  const actorRole = effectiveRole(actor.username, actor.role);
  const targetRole = effectiveRole(target.username, target.role);
  if (actorRole === "owner") {
    if (desiredRole === "owner") return { ok: false, error: "single_founder" };
    return { ok: true };
  }
  if (!hasPermission(actor, "manage_roles")) {
    return { ok: false, error: "missing_permission" };
  }
  const actorRank = ROLE_META[actorRole].rank;
  const targetRank = ROLE_META[targetRole].rank;
  if (targetRank >= actorRank) {
    return { ok: false, error: "higher_or_equal_rank" };
  }
  if (desiredRole && ROLE_META[desiredRole].rank >= actorRank) {
    return { ok: false, error: "cannot_grant_equal_or_higher" };
  }
  return { ok: true };
}
