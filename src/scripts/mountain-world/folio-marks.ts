// Pair original IDs, so a translated edition always resolves its own titles and URLs.
// A missing translation or retired article simply removes that particular thread.
const threads = [
  ['诗词/六月十五日奇景', '诗词/残句', '两次晚霞，同一个两百字门槛', 'Two sunsets and a two-hundred-character minimum'],
  ['诗词/雪词', '诗词/种子', '相隔四年的十二月十四日', 'Two Decembers, four years apart'],
  ['诗词/秋月人间', '诗词/临江仙闻有灯光秀在湖畔', '隔着五年看月亮', 'The moon, five years apart'],
  ['游记/骑往海边', '游记/骑行与园博苑', '第二天，又骑车出门了', 'Back on the bike the next day'],
  ['游记/余姚', '游记/杭州', '沿着八月的行程', 'On the August itinerary'],
  ['小说/梦影其一', '小说/梦影其二', '梦的另一截', 'Another fragment of a dream'],
  ['离散/2图论i', '离散/4通信网络', '从顶点着色到网络选路', 'From vertex colouring to routing'],
  ['高数/13级数-iv--幂级数与泰勒级数', '高数/14级数-v--傅里叶级数', '逼近同一个函数，换一组基', 'Approximating a function in another basis'],
  ['信息科学中的数学/高维空间与高维球的体积', '离散/哈斯图超立方体与sperner定理', '高维的球与立方体', 'Spheres and cubes in higher dimensions'],
] as const;

export function companionFor(id: string, isEn: boolean) {
  const thread = threads.find(([a, b]) => a === id || b === id);
  if (!thread) return;
  return { id: thread[0] === id ? thread[1] : thread[0], caption: thread[isEn ? 3 : 2] };
}

interface Bookmark {
  key: string;
  top: number;
  paragraph?: number;
  offset?: number;
  // Version 1 counted the hidden shared MathJax font as a paragraph.
  version?: 2;
}

/** The ordinary blog and the scroll in the pavilion share a short, local-only
 * reading history. Merge on write so that two open articles don't lose marks. */
function bookmarkShelf(prefix: string) {
  const storage = 'cloud-court:marks:' + prefix;
  const marks = new Map<string, Bookmark>();
  let localOnly = false;
  function refresh() {
    if (localOnly) return;
    try {
      const saved = JSON.parse(localStorage.getItem(storage) || '[]');
      if (!Array.isArray(saved)) return;
      marks.clear();
      for (const mark of saved.slice(-12)) {
        if (typeof mark?.key === 'string' && Number.isFinite(mark.top)) marks.set(mark.key, mark);
      }
    } catch { localOnly = true; }
  }
  function put(mark: Bookmark) {
    refresh();
    marks.delete(mark.key);
    marks.set(mark.key, mark);
    if (marks.size > 12) marks.delete(marks.keys().next().value!);
    try { localStorage.setItem(storage, JSON.stringify(Array.from(marks.values()))); }
    catch { localOnly = true; }
  }
  refresh();
  return { put, get(key: string) { refresh(); return marks.get(key); }, recent: Array.from(marks.keys()).reverse() };
}

function hasParagraph(mark?: Bookmark): mark is Bookmark & { paragraph: number; offset: number } {
  return !!mark && Number.isInteger(mark.paragraph) && mark.paragraph! >= 0 && Number.isFinite(mark.offset);
}

/** A paragraph and its offset survive reflow better than a pixel count. */
export function readingMarks(reading: HTMLElement, body: HTMLElement, prefix: string) {
  const shelf = bookmarkShelf(prefix);
  const blocks = (legacy = false) => body.querySelectorAll<HTMLElement>(
    ':scope > div > :not(.folio-passage)' + (legacy ? '' : ':not([data-folio-glyphs])') + ', :scope > div > .folio-passage > *'
  );
  let revision = 0;
  function capture(key: string) {
    const mark: Bookmark = { key, top: reading.scrollTop, version: 2 };
    if (mark.top <= 0) return mark;
    const { top, left, width } = reading.getBoundingClientRect();
    // Hit test only the visible line. Avoid measuring the many unrendered MathJax passages.
    let hit: Element | null = null;
    for (const y of [28, 52, 8, 88]) {
      hit = document.elementFromPoint(left + width / 2, top + y);
      if (hit && body.contains(hit) && hit !== body && hit !== body.firstElementChild &&
          !hit.classList?.contains('folio-passage')) break;
      hit = null;
    }
    if (!hit) return mark;
    while (hit.parentElement && hit.parentElement !== body.firstElementChild && !hit.parentElement.classList.contains('folio-passage')) {
      hit = hit.parentElement;
    }
    const index = Array.prototype.indexOf.call(blocks(), hit);
    if (index >= 0) {
      mark.paragraph = index;
      mark.offset = hit.getBoundingClientRect().top - top;
    }
    return mark;
  }
  function save(key: string) {
    ++revision;
    if (reading.clientHeight) shelf.put(capture(key));
  }
  function restore(key: string, settle = true) {
    const request = ++revision;
    const mark = shelf.get(key);
    if (hasParagraph(mark)) {
      const block = blocks(mark.version !== 2)[mark.paragraph];
      if (block) {
        const align = () => {
          reading.scrollTop += block.getBoundingClientRect().top - reading.getBoundingClientRect().top - mark.offset;
        };
        align();
        // Only the first visible formula groups acquire their real heights
        // on the next paint. Respect any scroll, search or later page change.
        if (settle && block.isConnected) {
          const top = reading.scrollTop;
          requestAnimationFrame(() => requestAnimationFrame(() => {
            if (revision === request && block.isConnected && reading.clientHeight && reading.scrollTop === top) align();
          }));
        }
        return;
      }
    }
    reading.scrollTop = mark?.top ?? 0;
  }
  return { save, restore, recent: shelf.recent };
}

/** Shared articles always open normally at the requested URL, including deep
 * links. A bookmark offers a jump instead of moving the page on someone. */
export function articleBookmark(body: HTMLElement, prefix: string, key: string, resume: HTMLButtonElement) {
  const shelf = bookmarkShelf(prefix);
  const blocks = Array.from(body.children);
  const target = () => {
    const mark = shelf.get(key);
    if (!hasParagraph(mark) || mark.version !== 2 || mark.top <= 0) return;
    const block = blocks[mark.paragraph];
    if (block) return { block, offset: mark.offset };
  };
  function update() { resume.hidden = !target(); }
  update();
  window.addEventListener('pageshow', update);
  window.addEventListener('storage', update);
  resume.addEventListener('click', () => {
    const place = target();
    if (!place) return;
    const { block, offset } = place;
    const box = block.getBoundingClientRect();
    const top = window.scrollY + box.top - Math.max(-box.height + 24, Math.min(96, offset));
    window.scrollTo({ top, behavior: 'instant' });
    if (block instanceof HTMLElement) {
      if (!block.hasAttribute('tabindex')) {
        block.tabIndex = -1;
        block.addEventListener('blur', () => block.removeAttribute('tabindex'), { once: true });
      }
      block.focus({ preventScroll: true });
    }
  });
  let dirty = false, pending = 0;
  function save() {
    clearTimeout(pending);
    if (!dirty || !window.scrollY || !blocks.length) return;
    dirty = false;
    const rect = body.getBoundingClientRect();
    if (rect.top > 28 || rect.bottom < 28) return;
    // Static articles are fully laid out. Find the first visible block even
    // when the reading line falls into the margin between two paragraphs.
    let lo = 0, hi = blocks.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (blocks[mid].getBoundingClientRect().bottom < 28) lo = mid + 1;
      else hi = mid;
    }
    shelf.put({ key, top: window.scrollY, version: 2, paragraph: lo, offset: blocks[lo].getBoundingClientRect().top });
    resume.hidden = false;
  }
  window.addEventListener('scroll', () => {
    dirty = true;
    clearTimeout(pending);
    pending = window.setTimeout(save, 520);
  }, { passive: true });
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
}
