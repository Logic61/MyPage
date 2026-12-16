import type { APIRoute } from 'astro';
import { courtPacks, packCourtModel } from '../../../../utils/court-packs.mjs';

export function getStaticPaths() {
  return courtPacks.map(({part}) => ({params:{part}}));
}

export const GET:APIRoute = ({params}) => new Response(
  new Uint8Array(packCourtModel(params.part)), {
    headers: {'Content-Type':'application/octet-stream'},
  },
);
