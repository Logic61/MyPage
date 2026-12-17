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

/** Prefer the physical position. Some on-screen/remote keyboards omit code;
 * the actual characters are an intentional fallback, not the main mapping.
 * Uppercase alone never indicates Shift (Caps Lock is not a sharp modifier). */
export function pianoCode(event:Pick<KeyboardEvent,'code'|'key'>) {
  if(event.code&&event.code!=='Unidentified')return event.code;
  const key=event.key??'';
  if(/^[a-z]$/i.test(key))return 'Key'+key.toUpperCase();
  if(/^[0-9]$/.test(key))return 'Digit'+key;
  const digit='!@#$%^&*()'.indexOf(key);
  if(key.length===1&&digit>=0)return 'Digit'+(digit+1)%10;
  return punctuation[key]??({'<':'Comma','>':'Period','?':'Slash',':':'Semicolon'} as Record<string,string>)[key]??'';
}

/** Resolve a note on keydown only. Both the modifier and focused widget can
 * change before keyup; use the same physical id to release the original voice. */
export function pianoInput() {
  const shifts=new Set<string>();
  return {
    update(event:KeyboardEvent){
      const code=pianoCode(event);
      const shift=code==='ShiftLeft'||code==='ShiftRight'||event.key==='Shift';
      if(shift){
        const id=code||'Shift';
        if(event.type==='keyup')shifts.delete(id);
        else shifts.add(id);
      }else if(event.type==='keydown'&&!event.shiftKey&&event.getModifierState&&!event.getModifierState('Shift')){
        // Resynchronize after a browser/system intercepts a modifier keyup.
        shifts.clear();
      }
      return {code,shift,sharp:event.shiftKey||event.getModifierState?.('Shift')||shifts.size>0};
    },
    clear(){shifts.clear();}
  };
}
