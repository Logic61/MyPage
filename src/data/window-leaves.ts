// The seven leaves are excerpts, not newly attributed verses. Keep the
// selection and both editions together. For wide lines the press breaks at
// punctuation, retaining the text used for the publication check below.
type Leaf = {
  key:string;
  id:string;
  date:string;
  title:[string,string];
  zh:string[];
  en:string[];
};
export const windowLeaves:Leaf[]=[
  {
    key:'plantain',id:'诗词/秋月人间',date:'2020-10-14',
    title:['秋月·人间','Autumn Moon, the World Below'],
    zh:['诵《芣苢》与月','邀明月共游意趣田园'],
    en:['I recite “Plantain” to the moon','and invite her to wander these fields with me.'],
  },
  {
    key:'willow',id:'诗词/六月十五日奇景',date:'2021-06-15',
    title:['六月十五日奇景','A Wondrous Sight on June Fifteenth'],
    zh:['风拂舞柳浓兴越，','冉冉粉纱罩坤乾。'],
    en:['The wind brushed the dancing willows, and my spirits rose;','slowly, a veil of rose gauze spread over earth and sky.'],
  },
  {
    key:'seed',id:'诗词/种子',date:'2021-12-14',
    title:['种子','Seeds'],
    zh:['残花将故事的种子寄予风，','时间将因其发芽。'],
    en:['The spent flowers entrust the seeds of stories to the wind.','Because of them, time will sprout.'],
  },
  {
    key:'duet',id:'诗词/诗二首',date:'2022-09-11',
    title:['诗二首','Two Poems'],
    zh:['青春无疑是奇特的复调','婉转与华丽','悲戚与欢欣'],
    en:['Youth is surely a strange polyphony:','tenderness and brilliance,','grief and delight,'],
  },
  {
    key:'rouge',id:'诗词/残句',date:'2023-10-25',
    title:['残句','A Fragment'],
    zh:['何方仙子','制此胭脂','付与天云施？'],
    en:['What fairy','from what far place made this rouge','and gave it to the clouds to wear?'],
  },
  {
    key:'crow',id:'诗词/雪词',date:'2025-12-14',
    title:['雪词','A Song of Snow'],
    zh:['寒鸦嘲哳盘旋久，','应疑瘦枝，','负雪堪栖否。'],
    en:['The winter crows circle and call, and will not settle.','They must be wondering whether the slender boughs,','with all that snow to bear, can bear them too.'],
  },
  {
    key:'light',id:'诗词/临江仙闻有灯光秀在湖畔',date:'2025-12-31',
    title:['临江仙·闻有灯光秀在湖畔','To the Tune of Riverside Immortal: Hearing of a Light Show by the Lake'],
    zh:['争如清月下，听人笑语流。'],
    en:['Better to stand in the clear moonlight','and listen to the laughter drift by.'],
  },
];

export type LeafSource={id:string;body?:string;data:{title:string;pubDate:Date;draft?:boolean}};

export function windowPrint(post:LeafSource,en:boolean) {
  const leaf=windowLeaves.find(item=>post.id===item.id);
  if(!leaf||post.data.draft||post.data.title!==leaf.title[en?1:0]||
     post.data.pubDate.toISOString().slice(0,10)!==leaf.date)return;
  const text=(en?leaf.en:leaf.zh).join(en?' ':'');
  if(!post.body?.replaceAll(/\s+/g,en?' ':'').includes(text))return;
  return {file:leaf.key+(en?'-en':'')+'.webp',key:leaf.key,text};
}
