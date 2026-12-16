/** A position is always the nine cells in reading order. "_" marks the
 * empty square and never contributes to the inversion count. */
export const tileEssay = '数学随笔/数学随笔12';
export const autumnMoon = '诗词/秋月人间';
export const letters = 'abcdefgh';
export const layouts = [letters + '_', 'abcdefhg_'] as const;
export const tileKey = 'cloud-court:two-trays';
export const tileChange = 'courtyard-sliding-tiles';

export function inversions(board:string) {
  const sequence = board.replace('_','');
  let n = 0;
  for (let i = 1; i < sequence.length; i++)
    for (let j = 0; j < i; j++) if (sequence[j] > sequence[i]) n++;
  return n;
}

export function available(board:string, index:number) {
  if (index < 0 || index > 8 || !Number.isInteger(index)) return false;
  const gap = board.indexOf('_');
  return Math.abs(index - gap) === 3 ||
    (Math.abs(index - gap) === 1 && Math.floor(index / 3) === Math.floor(gap / 3));
}

export function slide(board:string, tile:string) {
  if (tile.length !== 1 || !letters.includes(tile)) return;
  const from = board.indexOf(tile);
  if (!available(board,from)) return;
  const to = board.indexOf('_');
  const cells = [...board];
  cells[to] = tile;
  cells[from] = '_';
  const result = cells.join('');
  const passed = board.slice(Math.min(from,to)+1, Math.max(from,to));
  // Each crossed pair changes its order. The two changes can also cancel.
  const pairs = [...passed].map(other => ({
    pair: (other > tile ? other + tile : tile + other),
    added: (other > tile) === (from < to),
  }));
  return { board:result, tile, from, to, passed, pairs, before:inversions(board), after:inversions(result) };
}

export type Step = NonNullable<ReturnType<typeof slide>>;
export type Trays = { active:0|1; boards:[string,string] };
function belongs(s:unknown, tray:number):s is string {
  return typeof s === 'string' && s.length === 9 && [...s].sort().join('') === '_' + letters &&
    inversions(s) % 2 === tray;
}
export function decodeTrays(raw?:string|null):Trays {
  const fresh:Trays = {active:0, boards:[...layouts]};
  try {
    const saved = JSON.parse(raw || 'null');
    if (Array.isArray(saved?.boards)) {
      fresh.active = saved.active === 1 ? 1 : 0;
      for (const i of [0,1] as const) if (belongs(saved.boards[i],i)) fresh.boards[i] = saved.boards[i];
    }
  } catch { /* Incomplete session data starts with the two printed positions. */ }
  return fresh;
}
export function readTrays() {
  try { return decodeTrays(sessionStorage.getItem(tileKey)); } catch { return decodeTrays(); }
}
export function writeTrays(state:Trays) {
  try { sessionStorage.setItem(tileKey,JSON.stringify(state)); } catch { /* The live board still moves. */ }
}
