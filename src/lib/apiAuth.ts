import { auth } from '../firebase';

/**
 * Retrieves the current verified Firebase user's ID token for authenticating backend /api/* and protected download requests.
 */
export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  try {
    if (!auth.currentUser && typeof (auth as { authStateReady?: () => Promise<void> }).authStateReady === 'function') {
      await (auth as { authStateReady: () => Promise<void> }).authStateReady();
    }
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function getAuthHeaders(extra?: Record<string, string>): Promise<Record<string, string>> {
  const token = await getFirebaseIdToken();
  return {
    ...(extra || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}
