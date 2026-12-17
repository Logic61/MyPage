import { mozart, type Bar } from './mozart-k265';
import { classicalStudies } from './classical-studies';

export interface StudyPart {
  readonly title:string;
  readonly titleEn:string;
  readonly ticksPerBar:number;
  readonly meter?:string;
  readonly note?:string;
  readonly noteEn?:string;
  readonly bars:readonly Bar[];
}
export interface PianoStudy {
  readonly id:string;
  readonly composer:string;
  readonly composerEn?:string;
  readonly title:string;
  readonly titleEn:string;
  readonly source?:string;
  readonly sourceLabel?:string;
  readonly sourceLabelEn?:string;
  readonly parts:readonly StudyPart[];
}

const twinkle:PianoStudy={
  id:'mozart',composer:'莫扎特 · K. 265',composerEn:'Mozart · K. 265',
  title:'小星星变奏曲',titleEn:'Twinkle Variations',
  source:'https://dme.mozarteum.at/DME/objs/pdf/nma_199_49_57.pdf',sourceLabel:'Neue Mozart-Ausgabe',
  parts:[
    {title:'主题',titleEn:'Theme',ticksPerBar:8,bars:mozart[0]},
    {title:'变奏一',titleEn:'Variation I',ticksPerBar:8,bars:mozart[1]}
  ]
};

export const studies:readonly PianoStudy[]=[twinkle,...classicalStudies];

export const popular=[
  {title:'打上花火', titleEn:'Uchiage Hanabi', artist:'DAOKO × 米津玄師', score:'https://www.print-gakufu.com/score/detail/420945/', label:'Yamaha'},
  {title:'only my railgun',artist:'fripSide',score:'https://www.print-gakufu.com/score/detail/86528/',label:'Yamaha'},
  {title:'unravel',artist:'TK from 凛として時雨',score:'https://www.print-gakufu.com/score/detail/472684/',label:'Yamaha'},
  {title:'雨爱',titleEn:'Rainie Love',artist:'杨丞琳 · Rainie Yang',score:'https://www.mymusic5.com/zh-hans/song/rain-love-rainie-yang',label:'MyMusicSheet',listen:'https://www.youtube.com/watch?v=oec9R5ypf-o'},
  {title:'只因你太美',artist:'SWIN-S',listen:'https://www.kugou.com/mixsong/vjjt936.html'},
  {title:'念张师',artist:'娱人、myvo、LeonW · Spotify',listen:'https://open.spotify.com/track/2myyq8dc9cKNm2VIkMAlyG'}
] as const;
