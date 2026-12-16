import { createNavigation } from 'next-intl/navigation';
import { createElement, type ComponentProps } from 'react';

import { routing } from './routing';

const navigation = createNavigation(routing);

export const { redirect, usePathname, useRouter, getPathname } = navigation;

// No prefetch, for the reason given in components/ui/link.
export const Link = (props: ComponentProps<typeof navigation.Link>) =>
  createElement(navigation.Link, { prefetch: false, ...props });
