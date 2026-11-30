import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PERMISSIONS,
  canModifyUser,
  effectivePermissions,
  effectiveRole,
  hasPermission,
  isFounderUsername,
  isStaffUser,
} from "../lib/roles/rules.ts";

test("Gekdake is always recognised as founder owner regardless of casing or stored role", () => {
  assert.ok(isFounderUsername("Gekdake"));
  assert.ok(isFounderUsername("gekdake"));
  assert.ok(isFounderUsername("  GEKDAKE "));
  assert.ok(!isFounderUsername("someone_else"));

  assert.equal(effectiveRole("Gekdake", "user"), "owner");
  assert.deepEqual(effectivePermissions("Gekdake", "user", []), [...PERMISSIONS]);
  assert.ok(hasPermission({ username: "Gekdake", role: "user" }, "manage_roles"));
  assert.ok(hasPermission({ username: "Gekdake", role: "user" }, "ban_users"));
});

test("nobody can demote or modify Gekdake", () => {
  const res = canModifyUser(
    { username: "other_admin", role: "admin", permissions: [...PERMISSIONS] },
    { username: "Gekdake", role: "owner" },
    "user",
  );
  assert.deepEqual(res, { ok: false, error: "founder_protected" });
});

test("Gekdake can promote users to moderator, admin, or vip and grant granular permissions", () => {
  const founder = { username: "Gekdake", role: "owner" };
  assert.deepEqual(canModifyUser(founder, { username: "ali", role: "user" }, "moderator"), { ok: true });
  assert.deepEqual(canModifyUser(founder, { username: "ayse", role: "moderator" }, "admin"), { ok: true });
  assert.deepEqual(canModifyUser(founder, { username: "mehmet", role: "admin" }, "user"), { ok: true });

  // Custom permission on a normal user makes them staff for that capability
  const helper = { username: "veli", role: "user", permissions: ["verify_channels", "feature_videos"] };
  assert.ok(isStaffUser(helper));
  assert.ok(hasPermission(helper, "verify_channels"));
  assert.ok(hasPermission(helper, "feature_videos"));
  assert.ok(!hasPermission(helper, "ban_users"));
});

test("moderators have default moderation permissions and cannot modify admins", () => {
  const mod = { username: "mod_efe", role: "moderator", permissions: ["manage_roles"] };
  assert.ok(hasPermission(mod, "moderate_comments"));
  assert.ok(hasPermission(mod, "mute_users"));
  assert.deepEqual(canModifyUser(mod, { username: "admin_can", role: "admin" }, "user"), {
    ok: false,
    error: "higher_or_equal_rank",
  });
  assert.deepEqual(canModifyUser(mod, { username: "normal_uye", role: "user" }, "vip"), { ok: true });
});
