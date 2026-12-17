/** Same physical columns in all three registers. Use code, not key: IME,
 * case and a non-US character on a key cap must not reorder the notes. */
const naturals = [0,2,4,5,7,9,11,12,14,16];
const punctuation:Record<string,string> = {',':'Comma','.':'Period','/':'Slash',';':'Semicolon'};
const bindings = new Map<string, number>();
const labels = new Map<number,string>();
for (const [i, row] of ['ZXCVBNM,./','ASDFGHJKL;','QWERTYUIOP','1234567890'].entries()) {
  const root = [48,60,72,60][i];
  for (const [j,letter] of [...row].entries()) {
    const note = root + naturals[j];
    bindings.set(punctuation[letter] ?? (i===3?'Digit':'Key')+letter, note);
    // At a crossing, label the first seven keys of the new row. The old
    // row's last three keys are still available for a continuous scale.
    if (i!==3) {
      labels.set(note,letter);
      if (naturals[j]%12!==4 && naturals[j]!==11) labels.set(note+1,'⇧'+letter);
    }
  }
}
export function pianoPitch(code:string, sharp:boolean, transpose=0) {
  const note=bindings.get(code);
  if(note===undefined)return;
  return note+transpose+(sharp&&note%12!==4&&note%12!==11?1:0);
}
export function pianoLabel(midi:number,transpose=0) { return labels.get(midi-transpose)??''; }
