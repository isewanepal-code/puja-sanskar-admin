// Ticking anything in an area also ticks seeing it, and unticking "see" clears the whole area,
// which is what the API would save anyway.
export function toggle(chosen: readonly string[], permission: string, on: boolean, all: string[]) {
  const next = new Set(chosen);
  const [area, action] = permission.split(':');
  const read = `${area}:read`;
  if (on) {
    next.add(permission);
    if (all.includes(read)) next.add(read);
  } else if (action === 'read') {
    for (const other of all) if (other.startsWith(`${area}:`)) next.delete(other);
  } else {
    next.delete(permission);
  }
  return [...next];
}
