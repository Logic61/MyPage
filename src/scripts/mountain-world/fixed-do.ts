/** Fixed C reference independent of key signature and transposition.
 * These labels overlay the grid; they aren't an edition of the sheet music. */
const number=['1','♯1','2','♯2','3','4','♯4','5','♯5','6','♯6','7'];
export function fixedDo(midi:number){
  const octave=Math.floor(midi/12)-5;
  return {label:number[midi%12],octave};
}
