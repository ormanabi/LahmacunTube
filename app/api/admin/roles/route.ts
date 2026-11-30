import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { canModifyUser, cleanPermissions, hasPermission, isRole, type UserRole } from "@/lib/roles/rules";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "not_signed_in" }, { status: 401 });

  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "no_db" }, { status: 503 });

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }

  const kind = String(body.kind ?? "set_role");
  const targetUser = String(body.targetUser ?? "");
  const targetUsername = String(body.targetUsername ?? "");
  const targetCurrentRole = String(body.targetCurrentRole ?? "user");
  const reason = String(body.reason ?? "").slice(0, 300);

  if (!targetUser) return NextResponse.json({ error: "bad_target" }, { status: 400 });

  if (kind === "mute") {
    if (!hasPermission(user, "mute_users")) {
      return NextResponse.json({ error: "not_allowed" }, { status: 403 });
    }
    const minutes = Number(body.minutes ?? 0);
    const { error } = await supabase.rpc("admin_mute_user", {
      target_user: targetUser,
      minutes: Number.isFinite(minutes) ? Math.trunc(minutes) : 0,
      reason,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  const newRoleRaw = String(body.role ?? "user");
  if (!isRole(newRoleRaw) || newRoleRaw === "owner") {
    return NextResponse.json({ error: "bad_role" }, { status: 400 });
  }
  const newRole: UserRole = newRoleRaw;
  const check = canModifyUser(user, { id: targetUser, username: targetUsername, role: targetCurrentRole }, newRole);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 403 });
  }

  const perms = cleanPermissions(body.permissions);
  const verified = Boolean(body.verified);
  const badgeTitle = String(body.customTitle ?? "").slice(0, 40);

  const { error } = await supabase.rpc("admin_set_user_role", {
    target_user: targetUser,
    new_role: newRole,
    new_permissions: perms,
    is_verified: verified,
    badge_title: badgeTitle,
    reason,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
