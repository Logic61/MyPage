import type { APIRoute } from 'astro';
import { printRun, packPrint } from '../../../utils/court-prints.mjs';

export function getStaticPaths() {
  return printRun.map(({plate}) => ({params:{plate}}));
}

export const GET: APIRoute = async ({params}) => new Response(
  new Uint8Array(await packPrint(params.plate)), {
    headers: {'Content-Type':'image/webp'},
  },
);
