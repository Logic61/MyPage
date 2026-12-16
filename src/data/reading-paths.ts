import { COVARIANCE_ID, NORMAL_ID, SPERNER_ID } from '../scripts/mountain-world/cabinet-maths';

import { tileEssay, autumnMoon } from '../scripts/mountain-world/sliding-tiles';

const itinerary:Record<string,string> = {
  '游记/骑往海边':'sea', '游记/骑行与园博苑':'garden', '游记/余姚':'yuyao', '游记/杭州':'hangzhou',
};
export const tripKey=(id:string)=>itinerary[id]??id.slice('游记/'.length);
type Path={page:'walk'|'album'|'study'|'letters'|'piano'|'projector';focus?:string;title:string};

/** Resolve by the original article ID so a translated title cannot break a link. */
export function readingPaths(id:string,en:boolean):Path[] {
  const t=(zh:string,english:string)=>en?english:zh;
  if(id===NORMAL_ID||id===COVARIANCE_ID)return [
    {page:'study',focus:'normal',title:t('在图板上改变相关系数','Change the correlation on the drawing board')},
  ];
  if(id===tileEssay)return [
    {page:'study',focus:'tiles',title:t('试一试棋亭里的八枚字块','Slide the eight tiles in the Go pavilion')},
  ];
  if(id==='随笔/读诗小记')return [
    {page:'walk',focus:'pillow',title:t('去西窗翻一页枕边书','Read by the west window')},
  ];
  if(id==='诗词/雪词')return [
    {page:'walk',focus:'snow',title:t('到茶榭坐看一场雪','Sit in the snow at the tea pavilion')},
  ];
  if(id===autumnMoon)return [
    {page:'study',focus:'moon',title:t('棋匣底下的月亮','The moon inside the wooden box')},
  ];
  if(id===SPERNER_ID)return [
    {page:'study',focus:'sperner',title:t('在哈斯图上选一组反链','Choose an antichain in the diagram')},
  ];
  if(id==='离散/2图论i'||id==='离散/4通信网络')return [
    {page:'study',focus:'sperner',title:t('到工作案翻看离散数学图纸','Other diagrams on the workbench')},
  ];
  if(id==='诗词/种子')return [{page:'letters',title:t('茶榭的来客簿','The guestbook in the tea pavilion')}];
  if(id==='小说/幻梦')return [
    {page:'piano',focus:'dream',title:t('试一试莫羽的羽管键琴','Play the harpsichord Mo Yu found')},
  ];
  if(id.startsWith('游记/')&&itinerary[id]){
    const links:Path[]=[{page:'album',focus:tripKey(id),title:t('翻看沿途照片','Browse the photographs')}];
    if(tripKey(id)==='garden')links.push(
      {page:'piano',title:t('到琴前坐坐','Sit at the piano')},
      {page:'projector',title:t('听一段肖邦','A little Chopin')});
    return links;
  }
  return [];
}

export function pathHref(prefix:string,path:Path) {
  if(path.page==='walk')return prefix+'/#walk/'+path.focus;
  return prefix+'/studio/#cabinet/'+path.page+(path.focus?'/'+encodeURIComponent(path.focus):'');
}
