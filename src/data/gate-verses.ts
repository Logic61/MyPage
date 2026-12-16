interface SignedText { id:string; body?:string; data:{title:string} }

/** These short passages keep the published line breaks. If the author edits
 * or unpublishes a source, withdraw the corresponding plate at build time. */
const leaves = [
  ['seeds','种子',['我将故事的种子寄予风','时间将使之发芽。'],
    ['I entrust the seeds of stories to the wind.', 'Time will make them sprout.']],
  ['snow','雪词',['岸柳发疏，','苍松白头。'],
    ['The willows on the bank are thinning;', 'the old pines have gone white.']],
  ['rose','残句',['何方仙子','制此胭脂','付与天云施？'],
    ['What fairy', 'from what far place made this rouge', 'and gave it to the clouds to wear?']],
  ['moon','临江仙闻有灯光秀在湖畔',['争如清月下，听人笑语流。'],
    ['Better to stand in the clear moonlight', 'and listen to the laughter drift by.']],
  ['sky','六月十五日奇景',['谁人布此绝伦画，幕取青天染云烟。'],
    ['Who laid out a painting so far beyond compare,', 'took the blue sky for a screen, and dyed it with cloud and mist?']],
  ['brooks','种子',['掠过暴怒不息的太阳，','沐浴温婉清丽的月亮，'],
    ['They skim past the sun in its unceasing rage,', 'bathe in the gentle, clear light of the moon,']],
] as const;

export function gateVerses(posts: readonly SignedText[], en:boolean) {
  const available = new Map(posts.map(post=>[post.id,post]));
  return leaves.flatMap(([key,slug,zh,english])=>{
    const published=available.get('诗词/'+slug);
    const text=(en?english:zh).join('\n');
    if(!published?.body?.replaceAll(/\s+/g,' ').includes(text.replaceAll('\n',' ')))return [];
    return [{key, text, title:published.data.title}];
  });
}
