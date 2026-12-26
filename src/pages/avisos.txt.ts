import type { APIRoute } from 'astro';
import notices from '../../THIRD-PARTY-NOTICES.md?raw';

export const GET: APIRoute = () => new Response(notices);
