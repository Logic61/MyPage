import { load } from 'cheerio';
import type { APIRoute } from 'astro';
import { getBlogPosts } from '../../utils/posts';
import { passageBlocks } from '../../scripts/mountain-world/folio-finder';

/** Use the published collection and its rendered text, never the source
 * Markdown, comments, raw front matter, attributes or MathJax paths. */
export const GET:APIRoute=async ({url})=>{
  const posts=await getBlogPosts(url.pathname.endsWith('/en/api/passages.json'));
  const result=posts.map(post=>{
    const html=post.rendered?.html;
    if(html===undefined)throw new Error('Missing rendered manuscript '+post.id);
    const $=load(html.replace(/<mjx-container\b[^>]*>[\s\S]*?<\/mjx-container>/gi,' '),{},false);
    $('script,style,template,svg,math,noscript,iframe,form,object,[hidden],[aria-hidden=true],.ink-figure details').remove();
    $('br').replaceWith('\n');
    const lines=new Set<string>();
    $(passageBlocks).each((_,el)=>{
      const item=$(el);
      if(item.is('li,blockquote')&&item.children('p').length)return;
      const s=item.text().replace(/\s+/g,' ').trim();
      if(s)lines.add(s);
    });
    return [post.id,[...lines]];
  });
  return Response.json(result);
};
