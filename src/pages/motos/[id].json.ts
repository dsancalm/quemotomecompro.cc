import type { APIRoute } from 'astro';
import { indexed } from '~/catalog';

/** Los datos de cada moto por separado, para abrir una comparativa sin esperar a todo el catálogo. */
export const getStaticPaths = () =>
  indexed.map((bike) => ({ params: { id: bike.id }, props: { bike } }));

export const GET: APIRoute = ({ props }) =>
  new Response(JSON.stringify(props.bike), {
    headers: { 'Content-Type': 'application/json' },
  });
