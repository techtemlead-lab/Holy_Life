export function isDoctorOnlyUser(user: {
  isSuperAdmin: boolean;
  roles: ReadonlyArray<{ code: string }>;
}): boolean {
  if (user.isSuperAdmin || user.roles.length === 0) {
    return false;
  }
  return user.roles.every((role) => role.code === "DOCTOR");
}

export function hidesMemberWorkspace(user: {
  isSuperAdmin: boolean;
  roles: ReadonlyArray<{ code: string }>;
}): boolean {
  return user.isSuperAdmin || isDoctorOnlyUser(user);
}
