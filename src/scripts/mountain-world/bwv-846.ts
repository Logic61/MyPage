import type { Cut } from './piano-roll';

/** Johann Sebastian Bach, WTC I, C major prelude. The 35-bar version
 * typeset by Tobias Erbsland (Mutopia-2011/09/12-5, public domain).
 * Each cell holds the two left-hand voices then the right-hand figure.
 * Articulation, dynamics and timing here are for the pavilion. */
const figures=[
  [60,64,67,72,76], [60,62,69,74,77], [59,62,67,74,77], [60,64,67,72,76],
  [60,64,69,76,81], [60,62,66,69,74], [59,62,67,74,79], [59,60,64,67,72],
  [57,60,64,67,72], [50,57,62,66,72], [55,59,62,67,71], [55,58,64,67,73],
  [53,57,62,69,74], [53,56,62,65,71], [52,55,60,67,72], [52,53,57,60,65],
  [50,53,57,60,65], [43,50,55,59,65], [48,52,55,60,64], [48,55,58,60,64],
  [41,53,57,60,64], [42,48,57,60,63], [44,53,59,60,62], [43,53,55,59,62],
  [43,52,55,60,64], [43,50,55,60,65], [43,50,55,59,65], [43,51,57,60,66],
  [43,52,55,60,67], [43,50,55,60,65], [43,50,55,59,65], [36,48,55,58,64],
];
const cadence=[
  [36,48,53,57,60,65,60,57,60,57,53,57,53,50,53,50],
  [36,47,67,71,74,77,74,71,74,71,67,71,62,65,64,62],
];
const stress=[.78,.66,.69,.72,.81,.68,.71,.74];

export function prelude() {
  const cuts:Cut[]=[], bars:number[]=[];
  let clock=0;
  function note(pitch:number,start:number,end:number,force:number){
    const at=Math.round(start),up=Math.round(end);
    cuts.push({pitch,at,up,end:up,force});
  }
  for(let n=0;n<34;n++){
    const barStart=clock;
    bars.push(Math.round(barStart));
    const strong=n<4?.91:n<11?.965:n<19?.93:n<25?1.02:n<30?1.09:.96;
    const breaths=[3,10,18,30,31,32].includes(n);
    const unit=250*(n===0?1.022:n===33?1.05:n>=21&&n<=28?.964:1);
    const figure=figures[n];
    const pitches=figure?[...figure,...figure.slice(2),...figure,...figure.slice(2)]:cadence[n-32];
    const ticks=[clock];
    for(let j=0;j<16;j++){
      // Slight lengthening at the joins. Keep both bass voices sustained
      // until the next half-bar (a full bar on the final tonic pedal).
      const breath=n===33?.47*Math.max(0,(j-8)/7)**2:(breaths&&j>=13?.028*(j-12):0);
      clock+=unit*(1+breath+(j%8===0?.024:j%8===1?-.012:j%8===3?-.012:0));
      ticks.push(clock);
    }
    for(let j=0;j<16;j++){
      const i=figure?j%8:j;
      const end=i<2?ticks[figure?j-i+8:16]-38:ticks[j+1]+(i===7?-16:9);
      const touch=stress[j%8]*strong*(j>=8?.947:1);
      note(pitches[j],ticks[j],end,touch);
    }
  }
  bars.push(Math.round(clock));
  // Roll the five-note chord upwards, and let it ring under the fermata.
  [36,48,64,67,72].forEach((pitch,i)=>note(pitch,clock+42*i,clock+4610+i*17,.72-.012*i));
  return {cuts,bars};
}
