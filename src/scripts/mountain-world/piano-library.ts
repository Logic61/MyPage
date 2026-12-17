import { mozart, type Bar } from './mozart-k265';
import { classicalStudies } from './classical-studies';
import { expandedStudies } from './expanded-studies';
import { originalPopStudy } from './original-pop-study';

export interface StudyPart {
  readonly title:string;
  readonly titleEn:string;
  readonly ticksPerBar:number;
  readonly meter?:string;
  readonly note?:string;
  readonly noteEn?:string;
  readonly bars:readonly Bar[];
}
export type ScoreCategory='classical'|'folk'|'modern';
export type ScoreLevel='easy'|'steady'|'advanced';
export interface PianoStudy {
  readonly id:string;
  readonly composer:string;
  readonly composerEn?:string;
  readonly title:string;
  readonly titleEn:string;
  readonly source?:string;
  readonly category?:ScoreCategory;
  readonly difficulty?:ScoreLevel;
  readonly midiFile?:string;
  readonly demoOnly?:boolean;
  readonly demoSource?:string;
  readonly sourceLabel?:string;
  readonly sourceLabelEn?:string;
  readonly parts:readonly StudyPart[];
}

const twinkle:PianoStudy={
  id:'mozart',composer:'莫扎特 · K. 265',composerEn:'Mozart · K. 265',
  title:'小星星变奏曲',titleEn:'Twinkle Variations',difficulty:'steady',
  source:'https://dme.mozarteum.at/DME/objs/pdf/nma_199_49_57.pdf',sourceLabel:'Neue Mozart-Ausgabe',
  parts:[
    {title:'主题',titleEn:'Theme',ticksPerBar:8,bars:mozart[0]},
    {title:'变奏一',titleEn:'Variation I',ticksPerBar:8,bars:mozart[1]}
  ]
};

const fullFiles:Record<string,{midiFile:string;demoSource:string}>={
  'beethoven-fur-elise':{midiFile:'beethoven-fur-elise.mid',demoSource:'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=931'},
  'joplin-entertainer':{midiFile:'joplin-entertainer.mid',demoSource:'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=263'}
};
const prelude:PianoStudy={
  id:'bach-bwv846',title:'平均律 · C 大调前奏曲',titleEn:'Well-Tempered Clavier · Prelude in C',
  composer:'巴赫 · BWV 846',composerEn:'Bach · BWV 846',difficulty:'steady',
  demoOnly:true,midiFile:'bach-bwv846.mid',demoSource:'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=5',parts:[]
};
const levels:Record<string,ScoreLevel>={'mozart-k525':'steady','mozart-k545':'steady','beethoven-5':'steady','beethoven-9':'easy'};
export const studies:readonly PianoStudy[]=[
  twinkle,...classicalStudies.map(piece=>({...piece,difficulty:levels[piece.id]})),...expandedStudies.map(piece=>({...piece,...fullFiles[piece.id],category:piece.category==='modern'?'folk' as const:piece.category})),prelude,
  {...originalPopStudy,composer:'留云阁',composerEn:'Liuyun Pavilion',category:'modern',difficulty:'easy',midiFile:'after-the-rain.mid'}
];
type Card = {
  id:string; title:string; titleEn:string; composer:string; composerEn:string;
  category:ScoreCategory; kind:'study'|'print'|'demo'; difficulty:ScoreLevel;
};
export const cards:Card[]=[
  {id:'revolutionary',title:'革命练习曲',titleEn:'Revolutionary Étude',composer:'肖邦 · Op. 10 No. 12',
    composerEn:'Chopin · Op. 10 No. 12',category:'classical',kind:'print',difficulty:'advanced'},
  ...studies.filter(piece=>piece.parts.length>0||piece.demoOnly).map(piece=>({id:piece.id,title:piece.title,titleEn:piece.titleEn,
    composer:piece.composer,composerEn:piece.composerEn??piece.composer,category:piece.category??'classical' as const,
    kind:piece.demoOnly?'demo' as const:'study' as const,difficulty:piece.difficulty??'steady' as const})),
];
