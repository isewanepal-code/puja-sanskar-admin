import type { PreferenceName } from '@/lib/session/preferences';

// Asks the server to remember a choice (the cookie is HttpOnly: the page cannot write it). Resolves
// once it is stored, so whatever reads it next (a refresh, a reload) sees the new value.
export async function savePreference(name: PreferenceName, value: string): Promise<void> {
  const response = await fetch('/api/preferences', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, value }),
    credentials: 'same-origin',
  });
  if (!response.ok) throw new Error(`Could not save ${name} (${response.status})`);
}
