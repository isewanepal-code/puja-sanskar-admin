import NextLink from 'next/link';
import type { ComponentProps } from 'react';

// No prefetch: every panel page is rendered per request, and fetching each linked page ahead
// (one per row of a list) slowed the server for the page actually being read.
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
