export type AppRole = 'super_admin' | 'consultant' | 'business_owner' | 'staff';
export const roleLabels: Record<AppRole,string> = {super_admin:'Супер админ',consultant:'Зөвлөх',business_owner:'Бизнес эзэмшигч',staff:'Ажилтан'};
// Presentation only. Server handlers and database policies enforce every action.
export function navigationPermissions(roles: readonly AppRole[]) {
 return {admin:roles.includes('super_admin'),consulting:roles.includes('super_admin')||roles.includes('consultant'),register:roles.includes('super_admin')||roles.includes('business_owner')&&!roles.includes('consultant')&&!roles.includes('staff')};
}