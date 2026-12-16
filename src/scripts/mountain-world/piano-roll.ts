/** Punched events carry no microphone, name, keystroke or wall-clock data.
 * "up" is liftoff for the moving key. "end" also accounts for the pedal. */
export type Cut={ pitch:number; at:number; up:number; end:number; force:number };
export const limitMs=45_000, limitCuts=256;
export const rollKey='cloud-court:piano-roll-v1';

export function decodeRoll(encoded:string|null):Cut[] {
  if(!encoded || encoded.length>28000)return [];
  try {
    const events:Cut[]=JSON.parse(encoded);
    if(!Array.isArray(events)||events.length>limitCuts)return [];
    let head=0;
    const result:Cut[]=[];
    for(const {pitch,at,up,end,force} of events){
      if(![pitch,at,up,end].every(Number.isInteger)||!Number.isFinite(force)||
        pitch<21||pitch>108||at<head||at>=limitMs||up<=at||end<up||end>limitMs||force<.1||force>1)return [];
      result.push({pitch,at,up,end,force});head=at;
    }
    return result;
  }catch{return [];}
}

export function rollDuration(cuts:readonly Cut[]) {
  return cuts.reduce((end,cut)=>Math.max(end,cut.end),0);
}

/** The clock begins at first contact. Repeated notes and overlapping chords
 * retain independent lengths, even if two fingers share one key. */
export class PaperRoll {
  readonly cuts:Cut[]=[];
  private readonly held=new Map<string,Cut>();
  private readonly ringing=new Set<Cut>();
  private epoch?:number;
  elapsed(now:number){return this.epoch===undefined?0:Math.min(limitMs,Math.max(0,Math.round(now-this.epoch)));}
  get full(){return this.cuts.length>=limitCuts;}
  strike(which:string,pitch:number,force:number,now:number){
    if(this.full)return;
    this.epoch??=now;
    const at=this.elapsed(now);
    if(at>=limitMs)return;
    this.lift(which,false,now);
    const cut:Cut={pitch,at,up:at+1,end:at+1,force:Math.round(force*100)/100};
    this.cuts.push(cut);
    this.held.set(which,cut);
  }
  lift(which:string,pedal:boolean,now:number){
    const cut=this.held.get(which);
    if(!cut)return;
    this.held.delete(which);
    cut.end=cut.up=Math.max(cut.up,this.elapsed(now));
    if(pedal)this.ringing.add(cut);
  }
  damp(now:number){
    for(const cut of this.ringing)cut.end=Math.max(cut.up,this.elapsed(now));
    this.ringing.clear();
  }
  finish(now:number) {
    for(const key of this.held.keys())this.lift(key,false,now);
    this.damp(now);
    return this.cuts;
  }
}

/** A few milliseconds at each end keep the physical key from snapping. */
export function travel(cut:Cut,ms:number):number {
  const pressed=Math.min(cut.up,ms)-cut.at;
  if(pressed<0 || ms>=cut.up+85)return 0;
  return (1-Math.exp(-pressed*.13))*Math.max(0,1-Math.max(0,ms-cut.up)/85)**2;
}
