// client/src/utils/routines.js
export const puedeGestionarRutinas = (user) => {
  if (!user) return false;
  if (["admin", "superadmin"].includes(user.role)) return true;
  if (["trainer", "employee", "maintenance"].includes(user.role)) {
    return Boolean(user.permissions?.canCreateRoutines);
  }
  return false;
};
