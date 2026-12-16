import { getImage } from 'astro:assets';
import { tripKey } from '../data/reading-paths';
import { getBlogPosts, postSlug, type BlogPostEntry } from './posts';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');
const images = import.meta.glob<{default: ImageMetadata}>('../content/blog/游记/images/**/*.{webp,jpeg,jpg,png,avif}');
// Two later diaries have no published English manuscript yet. Keep the
// original Chinese captions in that edition and describe the prints here.
const englishPrints:Record<string,string>={
  'museum-vessel':'Antiquities in a display case at the hotel',
  'river-bridge':'A stone arch bridge over the Yao River',
  'old-shop':'An old-fashioned corner shop in the historic quarter',
  'old-town-lane':'A flagstone lane between white walls in Yangming Old Town',
  'liangnong-cakes':'Two Liangnong cakes stamped with the characters 吉 and 祥',
  'longquan-hill':'The pavilion on Longquan Hill',
  'memorial-arch':'The stone arch outside Wang Yangming’s former residence',
  'river-from-train':'Clouds over a river and the skylines on both banks, from a train window',
  'hostel-keycard':'A green key card from the hostel',
  'stone-steps':'Stone steps between white walls in the old streets of Hangzhou',
  'quiet-lane':'A hillside lane with vines trailing down one side',
  'red-spider-lilies':'Red spider lilies under the trees',
  'golden-spider-lilies':'A patch of golden spider lilies in the grass',
  'lakeside-walkway':'A boardwalk on West Lake under an overcast sky',
  'pond-pavilion':'A covered walkway and a pavilion over a pond by West Lake',
  'pavilion-by-water':'A stone balustrade leading to a lakeside pavilion',
  'rain-over-west-lake':'Distant hills and water seen through a fine rain',
  'lakeside-bridge':'Walkers on a small arched bridge over West Lake',
  'garden-path':'A garden path between trees and grass',
  'qinghefang-at-night':'Qinghefang after dark',
  'lit-facade':'A building lit up on a street corner',
  'night-street':'Moonlight and street lamps at a junction in Hangzhou',
  'lake-after-dark':'A line of lights following the shore in the dark',
};
// These photos were published with empty or generic alt text. Key the
// descriptions to the files so that a new photograph can be inserted safely.
const details:Record<string,[string,string]>={
  '58659a':['树影上方透出的日光','Sunlight breaking through the trees'],
  a8fe47:['草地与远处的高楼','Long grass with towers in the distance'],
  a2cdd8:['海滨公路与绿道','The seafront road and cycle lane'],
  '8b1a3e':['往海边去的弯道','A path curving towards the shore'],
  bd1bb5:['海堤下的滩地','A strip of shore below the sea wall'],
  b81e02:['隔海相望的城市与流云','Clouds over the city across the water'],
  c8f58e:['归途遇见的牛','Cattle on the way back'],
  '651a7f':['水岸高楼的倒影','A tower reflected in still water'],
  ead735:['湖上白云与远岸','Clouds above the far shore'],
  '18c159':['展向远处的绿地','A stretch of green beside the lake'],
  d830c6:['天桥上望见的酒店','A hotel seen from the footbridge'],
  '810af4':['海边的红砖路与栏杆','A red path beside the water'],
  '92c6b6':['高架桥下的绿荫','Shade beneath the viaduct'],
  '322f1b':['湖岸的花和对岸的楼','Flowers in front of the skyline'],
  '162732':['荷叶与水榭','Lotus leaves and a waterside pavilion'],
  '965c05':['木门框住的庭院','A courtyard framed in a doorway'],
  '279e8f':['柳树下的白石栏','Stone railings under the willows'],
  '350567':['垂柳与小石桥','Willows and a stone bridge'],
  '96bb02':['池边的白墙与绿篱','Garden wall and hedge by the pond'],
  fa740d:['屋檐和树木映在水中','Eaves and trees reflected in the pond'],
  '5d55c2':['从柳条间落下的光，荷叶上的薄雾','Sunlight and mist over the lotus leaves'],
};
const journeys: Record<string, { en: string; taken: string; line: string; enLine: string }> = {
  '游记/骑往海边': {
    en: 'By bike to the sea', taken: '2026.07.07',
    line: '几分钟车程，过去十几年竟然一次都没去过。', enLine: 'All those years and I’d never made the few minutes’ ride.',
  },
  '游记/骑行与园博苑': {
    en: 'Cycling to the gardens', taken: '2026.07.08',
    line: '回来之后似乎整个人更活了，肖邦的奏鸣曲忽而涌上心头，似乎在撺掇我去开谱玩玩，但那太难，还是算了。', enLine: 'On my return a Chopin sonata came to mind, almost daring me to open the score.',
  },
  '游记/余姚': {
    en: 'Yuyao', taken: '2026.08.25–27',
    line: '这时我倒是没想到，后来几天我会数次吃到它。', enLine: 'Little did I know I’d be eating these cakes several more times in the days ahead.',
  },
  '游记/杭州': {
    en: 'Hangzhou', taken: '2026.08.28',
    line: '逛着逛着，看到向上的台阶，便沿上。', enLine: 'I came upon a flight of steps and took it.',
  },
};

export function postLink(post: BlogPostEntry) {
  return base + (post.collection === 'blogEn' ? '/en' : '') + '/blog/' + postSlug(post);
}

// Always resolve against published articles, including work that has only a Chinese edition.
export async function library(isEn: boolean) {
  const zh = await getBlogPosts();
  const posts = (isEn ? await getBlogPosts(true) : [...zh]).sort((a, b) => +b.data.pubDate - +a.data.pubDate);
  const originals = new Map(zh.map(p => [p.id, p]));
  const entries = new Map([...originals, ...posts.map(p => [p.id, p] as const)]);
  const find = (id: string) => entries.get(id);
  const album = await Promise.all(zh.filter(p => p.id.startsWith('游记/')).sort((a, b) => +a.data.pubDate - +b.data.pubDate).map(async source => {
    const ref = find(source.id)!;
    const info = journeys[source.id];
    const key = tripKey(source.id);
    const extract = (post: BlogPostEntry) => Array.from((post.body || '').matchAll(/!\[(.*?)\]\((?:\.\/)?(images\/[^)]+)\)/g));
    const translation = extract(ref);
    const shots = await Promise.all(extract(source).map(async ([, alt, path], index) => {
      const load = images['../content/blog/游记/' + path];
      if (!load) throw new Error('Missing published travel photograph in ' + source.id + ' · ' + path);
      const image = (await load()).default;
      const full = await getImage({ src: image, width: Math.min(image.width, 1800), format: 'webp', quality: 87 });
      const thumb = await getImage({ src: image, width: Math.min(image.width, 320), format: 'webp', quality: 78 });
      const name = path.slice(path.lastIndexOf('/')+1);
      const edition = translation.find(([, , file])=>file===path)?.[1] || translation[index]?.[1];
      const fallback = isEn && ref.collection==='blog' ? englishPrints[name.replace(/\.[^.]+$/,'')] : '';
      const description = details[name.slice(0,6)]?.[+isEn] || fallback || edition || alt;
      // The date and the minute are printed in the photograph. Only bind
      // the reverse to that original, never to a numeric album position.
      const line=isEn?"A pity it wasn't time for the lotuses yet. It would have been even lovelier.":'可惜荷花尚未到时候，否则应该更美。';
      const poolLine=key==='garden'&&name==='5d55c2d86f53c3369462e74577d2ece3.jpeg'&&ref.body?.includes(line)
        ?line.replaceAll("'","’"):undefined;
      return { src: full.src, thumb:thumb.src, alt:description, path, poolLine, width:image.width, height:image.height, image };
    }));
    return {
      key, id:source.id, shots, href: postLink(ref), title: isEn && info ? info.en : ref.data.title,
      original: isEn && ref.collection === 'blog',
      date: info?.taken || (isEn ? 'Published ' : '刊于 ') + source.data.pubDate.toISOString().slice(0,10),
      pub: source.data.pubDate.toISOString().slice(0,10), quote: info ? isEn ? info.enLine : (source.body?.includes(info.line) ? info.line : '') : '',
    };
  }));
  const trips = album.filter(j => j.shots.length);
  const prints = await Promise.all(trips.map(async trip => {
    const favourite = trip.shots.findIndex(s => /8b1a3e|5d55c2|river-bridge|stone-steps/.test(s.path));
    const index = Math.max(0, favourite);
    const shot = trip.shots[index];
    const preview = await getImage({ src: shot.image, width: Math.min(shot.image.width, 960), format: 'webp', quality: 83 });
    return { key: trip.key, index, src: preview.src, title: trip.title, date:trip.date };
  }));
  return { find, originals, posts, trips:trips.map(trip=>({
    ...trip, shots:trip.shots.map(({image:_img,path:_path,...photo})=>photo)
  })), prints };
}
export type Library = Awaited<ReturnType<typeof library>>;
