import type { APIRoute } from 'astro';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { windowPrint } from '../../../data/window-leaves';
import { getBlogPosts } from '../../../utils/posts';

// Keep the plates out of /public. Rebuild the list from the same approved
// posts as the two catalogues. Drafts and superseded excerpts disappear
// from the static export even if their old blocks remain in the studio.
export async function getStaticPaths() {
  const paths=[];
  for(const en of [false,true]){
    for(const post of await getBlogPosts(en)){
      const leaf=windowPrint(post,en);
      if(leaf)paths.push({params:{file:leaf.file},props:{plate:leaf.file}});
    }
  }
  return paths;
}

export const GET:APIRoute=async({props})=>{
  const buffer=await readFile(join(process.cwd(),'src/assets/window',props.plate));
  return new Response(new Uint8Array(buffer),{headers:{'Content-Type':'image/webp'}});
};
