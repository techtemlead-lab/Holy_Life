export function isDoctorOnlyUser(user: {
  isSuperAdmin: boolean;
  roles: ReadonlyArray<{ code: string }>;
}): boolean {
  if (user.isSuperAdmin || user.roles.length === 0) {
    return false;
  }
  return user.roles.every((role) => role.code === "DOCTOR");
}

export function isDoctorUser(user: {
  isSuperAdmin: boolean;
  roles: ReadonlyArray<{ code: string; isMasterAdmin?: boolean }>;
}): boolean {
  if (user.isSuperAdmin || user.roles.length === 0) {
    return false;
  }
  if (user.roles.some((role) => role.isMasterAdmin || role.code === "MASTER_ADMIN")) {
    return false;
  }
  return user.roles.some((role) => role.code === "DOCTOR");
}

export function hidesMemberWorkspace(user: {
  isSuperAdmin: boolean;
  roles: ReadonlyArray<{ code: string; isMasterAdmin?: boolean }>;
}): boolean {
  return user.isSuperAdmin || isDoctorUser(user);
}
