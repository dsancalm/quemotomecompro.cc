import type { Bike } from '~/catalog/schema';

/** La que da la cara por una marca: la más matriculada de las que tienen foto. */
export const iconOf = (bikes: Bike[]) =>
  bikes
    .filter(({ photo }) => photo)
    .sort((a, b) => (b.registrations ?? 0) - (a.registrations ?? 0))[0];
