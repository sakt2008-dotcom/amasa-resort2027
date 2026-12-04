import { Coordinator, Guard, Marketer, UserAccount } from '../types';

export const OWNER_EMAIL = 'sakt2008@gmail.com';

export interface StaffListsForReconcile {
  marketers: Marketer[];
  coordinators: Coordinator[];
  guardsList: Guard[];
}

export function isAccountLinkedToActiveStaff(
  acc: UserAccount,
  staff: StaffListsForReconcile
): { linked: boolean; matchedId?: string; matchedName?: string } {
  const emailNorm = (acc?.email || '').trim().toLowerCase();
  if (!emailNorm || !emailNorm.includes('@')) return { linked: false };
  if (emailNorm === OWNER_EMAIL) return { linked: true, matchedId: acc.id, matchedName: acc.name };

  if (acc.role === 'admin') {
    if (acc.marketerId) {
      const m = staff.marketers.find((item) => item?.email?.trim().toLowerCase() === emailNorm);
      return m ? { linked: true, matchedId: m.id, matchedName: m.name } : { linked: false };
    }
    if (acc.coordinatorId) {
      const c = staff.coordinators.find((item) => item?.email?.trim().toLowerCase() === emailNorm);
      return c ? { linked: true, matchedId: c.id, matchedName: c.name } : { linked: false };
    }
    if (acc.guardId) {
      const g = staff.guardsList.find((item) => item?.email?.trim().toLowerCase() === emailNorm);
      return g ? { linked: true, matchedId: g.id, matchedName: g.name } : { linked: false };
    }
    return Boolean(acc.name && acc.name.trim().length > 0)
      ? { linked: true, matchedId: acc.id, matchedName: acc.name }
      : { linked: false };
  }

  if (acc.role === 'marketer') {
    const m = staff.marketers.find((item) => item?.email?.trim().toLowerCase() === emailNorm);
    return m ? { linked: true, matchedId: m.id, matchedName: m.name } : { linked: false };
  }

  if (acc.role === 'coordinator') {
    const c = staff.coordinators.find((item) => item?.email?.trim().toLowerCase() === emailNorm);
    return c ? { linked: true, matchedId: c.id, matchedName: c.name } : { linked: false };
  }

  if (acc.role === 'guard') {
    const g = staff.guardsList.find((item) => item?.email?.trim().toLowerCase() === emailNorm);
    return g ? { linked: true, matchedId: g.id, matchedName: g.name } : { linked: false };
  }

  return { linked: false };
}

export function reconcileUserAccountsWithStaff(
  accounts: UserAccount[],
  staff: StaffListsForReconcile
): { accounts: UserAccount[]; removedEmails: string[]; changed: boolean } {
  const seen = new Set<string>();
  const valid: UserAccount[] = [];
  const removedEmails: string[] = [];
  let changed = false;

  for (const acc of accounts) {
    if (!acc || !acc.email) {
      changed = true;
      continue;
    }
    const emailNorm = acc.email.trim().toLowerCase();
    if (seen.has(emailNorm)) {
      changed = true;
      continue;
    }
    const link = isAccountLinkedToActiveStaff(acc, staff);
    if (!link.linked) {
      removedEmails.push(emailNorm);
      changed = true;
      continue;
    }
    seen.add(emailNorm);
    const nextAcc: UserAccount = { ...acc, email: emailNorm };
    if (acc.role === 'marketer' || (acc.role === 'admin' && acc.marketerId)) {
      if (link.matchedId && nextAcc.marketerId !== link.matchedId) {
        nextAcc.marketerId = link.matchedId;
        changed = true;
      }
      if (link.matchedName && nextAcc.name !== link.matchedName) {
        nextAcc.name = link.matchedName;
        changed = true;
      }
    } else if (acc.role === 'coordinator') {
      if (link.matchedId && nextAcc.coordinatorId !== link.matchedId) {
        nextAcc.coordinatorId = link.matchedId;
        changed = true;
      }
      if (link.matchedName && nextAcc.name !== link.matchedName) {
        nextAcc.name = link.matchedName;
        changed = true;
      }
    } else if (acc.role === 'guard') {
      if (link.matchedId && nextAcc.guardId !== link.matchedId) {
        nextAcc.guardId = link.matchedId;
        changed = true;
      }
      if (link.matchedName && nextAcc.name !== link.matchedName) {
        nextAcc.name = link.matchedName;
        changed = true;
      }
    }
    valid.push(nextAcc);
  }

  return { accounts: valid, removedEmails, changed };
}
