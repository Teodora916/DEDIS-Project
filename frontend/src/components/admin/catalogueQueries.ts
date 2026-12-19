import type { QueryClient } from '@tanstack/react-query';

/** After a catalogue change: admin lists, the dashboard's low-stock list and the shop's cached pages. */
export function invalidateCatalogue(queryClient: QueryClient) {
  return Promise.all(
    [['admin', 'products'], ['admin', 'product'], ['admin', 'categories'], ['admin', 'dashboard'], ['products'], ['product'], ['categories']].map(
      (queryKey) => queryClient.invalidateQueries({ queryKey }),
    ),
  );
}
