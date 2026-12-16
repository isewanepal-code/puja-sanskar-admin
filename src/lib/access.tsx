'use client';

import { createContext, useCallback, useContext, type ReactNode } from 'react';

export type RouteAccess = { method: string; path: string; permissions: string[] };

// Whether the signed-in person may send this change. The routes and what each asks for come from
// the API, so a role made or altered in the panel is followed without a list kept here.
export function allows(
  routes: readonly RouteAccess[],
  granted: readonly string[],
  method: string,
  path: string,
) {
  const parts = path.replace(/^\/+|\/+$/g, '').split('/');
  const fits = routes.filter((route) => {
    const wanted = route.path.split('/');
    return (
      route.method === method &&
      wanted.length === parts.length &&
      wanted.every((part, i) => part === ':' || part === parts[i])
    );
  });
  // A route that is not listed is left to the API to answer.
  const route = fits.find((item) => !item.path.includes(':')) ?? fits[0];
  return !route || route.permissions.every((permission) => granted.includes(permission));
}

const Access = createContext<{ routes: RouteAccess[]; permissions: string[] }>({
  routes: [],
  permissions: [],
});

export function AccessProvider({
  routes,
  permissions,
  children,
}: {
  routes: RouteAccess[];
  permissions: string[];
  children: ReactNode;
}) {
  return <Access value={{ routes, permissions }}>{children}</Access>;
}

export function useAllowed() {
  const { routes, permissions } = useContext(Access);
  return useCallback(
    (method: string, path: string) => allows(routes, permissions, method, path),
    [routes, permissions],
  );
}
