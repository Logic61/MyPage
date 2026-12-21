import { companionFor, readingMarks } from './folio-marks';
import { discussions } from './folio-discussions';
import { createAlbum } from './folio-album';
import { createFinder } from './folio-finder';
import { readingPaths, pathHref } from '../../data/reading-paths';
import { depth } from '../../data/map-scale';
import { readableMath } from '../../utils/readable-math';
import { typesetPage } from '../reading-tools';

type Section = 'blog' | 'projects' | 'cv' | 'map';
interface ReadingOptions {
  entry?: HTMLAnchorElement;
  passage?: string;
  anchor?: string;
  catalogue?: boolean;
  fromHistory?: boolean;
  fromTrail?: boolean;
}
interface FolioOptions {
  isEn: boolean;
  prefix: string;
  signal: AbortSignal;
  getPose: () => { x: number; z: number; yaw: number } | null;
  onReadingChange: (open: boolean, map: boolean) => void;
}

const fragments = { blog: '.article-body', projects: '.project-list', cv: '.cv-document' } as const;

function pathKey(url: URL) {
  try { return decodeURIComponent(url.pathname).replace(/\/+$/, ''); }
  catch { return url.pathname; }
}

function sanitizeContent(container: Element, pageURL: URL) {
  container.querySelectorAll('script,style,link,base,iframe,object,embed,form,.article-return-links,.mobile-toc,.study-prelude,.study-return,.project-index,.workbench-directory').forEach(element => element.remove());
  container.querySelectorAll<HTMLElement>('*').forEach(element => {
    [...element.attributes].forEach(attribute => {
      if (/^on/i.test(attribute.name) || attribute.name === 'srcdoc') element.removeAttribute(attribute.name);
    });
    for (const attribute of ['href', 'src', 'poster', 'xlink:href']) {
      const value = element.getAttribute(attribute);
      if (!value || value.startsWith('#') || (attribute !== 'href' && value.startsWith('data:image/'))) continue;
      try {
        const url = new URL(value, pageURL);
        if (!['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) element.removeAttribute(attribute);
        else element.setAttribute(attribute, url.href);
      } catch { element.removeAttribute(attribute); }
    }
    const srcset = element.getAttribute('srcset');
    if (srcset) {
      const resolved = srcset.split(',').map(part => {
        const [url, ...size] = part.trim().split(/\s+/);
        try { return `${new URL(url, pageURL).href} ${size.join(' ')}`.trim(); } catch { return ''; }
      }).filter(Boolean).join(', ');
      element.setAttribute('srcset', resolved);
    }
    if (element instanceof HTMLAnchorElement && element.target === '_blank') element.rel = 'noopener noreferrer';
  });
}

async function readManuscript(section: keyof typeof fragments, url: URL, signal: AbortSignal, manuscript?: string, priority: RequestPriority = 'high') {
  const response = await fetch(manuscript || url, { signal, credentials: 'same-origin', priority });
  if (!response.ok) throw new Error('Unavailable manuscript');
  const html = await response.text();
  signal.throwIfAborted();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const content = doc.querySelector(fragments[section]);
  if (!content) throw new Error('Missing manuscript');
  if (!(manuscript && new URL(response.url).origin === location.origin && content.getAttribute('data-folio-ready') === '1')) {
    for (const use of content.querySelectorAll('svg[data-icon] use[href^="#"]')) {
      const symbol = doc.getElementById(use.getAttribute('href')!.slice(1));
      if (symbol && !content.contains(symbol) && !content.querySelector(`[id="${CSS.escape(symbol.id)}"]`)) use.before(symbol.cloneNode(true));
    }
    sanitizeContent(content, url);
  }
  content.removeAttribute('class');
  return content;
}

/** The Meridian folio keeps the index, each manuscript and the visitor's place independent. */
export function createFolio(dialog: HTMLDialogElement, options: FolioOptions) {
  const { signal, prefix } = options;
  const t = (zh: string, en: string) => options.isEn ? en : zh;
  const el = <T extends Element = HTMLElement>(selector: string) => dialog.querySelector<T>(selector)!;
  const reading = el('#folio-reading'), body = el('#folio-body'), manuscript = el('.manuscript');
  const documentPane = el('#folio-document'), mapPane = el('#folio-map'), status = el('[data-reader-status]');
  const atlas = el('[data-atlas]'), plan = el('[data-plan]');
  const views = [...mapPane.querySelectorAll<HTMLButtonElement>('[data-map-view]')];
  const plate = el<SVGImageElement>('[data-ink-plate]');
  function switchPlate(mode: string) {
    for (const button of views) button.setAttribute('aria-pressed', String(mode === button.dataset.mapView));
    atlas.hidden = mode === 'plan';
    plan.hidden = !atlas.hidden;
  }
  for (const button of views) button.addEventListener('click', () => switchPlate(button.dataset.mapView!), { signal });
  plate.addEventListener('error', () => {
    switchPlate('plan');
    views[0].disabled = true;
  }, { signal });
  const search = el<HTMLInputElement>('#find-writing');
  const contents = el<HTMLButtonElement>('#show-contents'), closeButton = el<HTMLButtonElement>('#close');
  const original = el<HTMLAnchorElement>('[data-reader-original]');
  const rows = [...dialog.querySelectorAll<HTMLAnchorElement>('[data-world-article]')];
  const finder=createFinder(dialog,rows,prefix,options.isEn,t,signal);
  const byPath = new Map(rows.map(row => [pathKey(new URL(row.href)), row]));
  for (const row of rows) if (row.dataset.alias) byPath.set(pathKey(new URL(row.dataset.alias, location.href)), row);
  const byId = new Map(rows.map(row => [row.dataset.postId!, row]));
  const marks = readingMarks(reading, body, prefix);
  let releasePage: (()=>void)|undefined;
  const album = createAlbum(el<HTMLDialogElement>('.folio-album'), body, signal, options.isEn);
  const cache = new Map<string, Element>();
  const chapters = el('#folio-chapters'), toggle = el<HTMLButtonElement>('[data-chapters-toggle]');
  const back = el<HTMLButtonElement>('[data-trail-back]'), progress = el('.folio-progress');
  const random = el<HTMLButtonElement>('[data-random-page]'), share = el<HTMLButtonElement>('[data-share]');
  const companion = el('[data-companion]'), comments = el<HTMLAnchorElement>('[data-legacy-comments]');
  const letters = el('[data-letterbox]');
  const paths = el('[data-paper-paths]');
  const trail: HTMLAnchorElement[] = [];
  const initialShare = share.textContent;
  let copyTimer = 0;
  const pending = new Map<string, { controller: AbortController; result: Promise<Element> }>();
  const lastReading = marks.recent.map(key => byPath.get(key)).find(Boolean);
  let selected = lastReading ?? rows[0], activeKey = '', loaded = false;
  // The room may finish loading after a deep-linked article has opened.
  // Only publish an entry to the writing desk after a successful page load.
  if (lastReading) dialog.dataset.lastPage=lastReading.dataset.postId;
  let view = 0, hoverTimer: number | undefined, opener: HTMLElement | null = null, closeHandled=true;

  function stopOtherRequests(keep?: string) {
    window.clearTimeout(hoverTimer);
    for (const [key, request] of pending) {
      if (key === keep) continue;
      request.controller.abort();
      pending.delete(key);
    }
  }
  function obtain(section: keyof typeof fragments, url: URL, fragment?: string, priority: RequestPriority = 'high') {
    const key = pathKey(url), existing = pending.get(key);
    if (existing) return existing.result;
    const controller = new AbortController();
    const result = readManuscript(section, url, controller.signal, fragment, priority).catch(error => {
      if (!fragment || controller.signal.aborted) throw error;
      return readManuscript(section, url, controller.signal, undefined, priority);
    }).then(content => {
      controller.signal.throwIfAborted();
      cache.set(key, content);
      if (cache.size > 3) cache.delete(cache.keys().next().value!);
      return content;
    }).finally(() => {
      if (pending.get(key)?.controller === controller) pending.delete(key);
    });
    pending.set(key, { controller, result });
    return result;
  }
  function prefetch(row?: HTMLAnchorElement) {
    if (!row || signal.aborted || (navigator as Navigator & { connection?: { saveData: boolean } }).connection?.saveData) return;
    const url = new URL(row.href), key = pathKey(url);
    // Keep a visitor's in-progress read ahead of any speculative request.
    if (cache.has(key) || pending.has(key) || (dialog.open && !loaded)) return;
    stopOtherRequests();
    void obtain('blog', url, row.dataset.manuscript, 'low').catch(() => {});
  }

  function catalogue(open: boolean, focus = false) {
    if (open) outline(false);
    manuscript.dataset.catalogue = open ? 'open' : 'closed';
    contents.setAttribute('aria-expanded', String(open));
    if (focus) (open ? search : reading).focus({ preventScroll: true });
  }
  function remember() {
    if (dialog.open && activeKey && loaded && dialog.dataset.tab !== 'map') marks.save(activeKey);
  }
  function outline(open: boolean) {
    chapters.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) chapters.querySelector('button')?.focus({ preventScroll: true });
  }
  function createOutline() {
    const headings = [...body.querySelectorAll<HTMLElement>('h1[id],h2[id],h3[id],h4[id]')];
    const top = Math.min(...headings.map(node => Number(node.tagName.slice(1))));
    const entries = headings.map(heading => {
      const label = heading.cloneNode(true) as HTMLElement;
      for (const svg of label.querySelectorAll('svg')) svg.replaceWith(readableMath(svg.getAttribute('aria-label') || ''));
      const item = document.createElement('button');
      item.type = 'button';
      item.style.paddingInlineStart = (Number(heading.tagName.slice(1)) - top + 1) + 'em';
      item.textContent = label.textContent?.trim() || heading.id;
      item.onclick = () => { outline(false); jump('#' + encodeURIComponent(heading.id)); reading.focus({ preventScroll: true }); };
      return item;
    });
    chapters.replaceChildren(...entries);
    toggle.hidden = !entries.length;
  }
  function updateProgress() {
    if (!dialog.open || !reading.clientHeight || dialog.dataset.tab !== 'blog') return;
    const distance = reading.scrollHeight - reading.clientHeight;
    progress.style.transform = 'scaleX(' + (distance > 0 ? Math.min(1, Math.max(0, reading.scrollTop / distance)) : 0) + ')';
  }
  function jump(hash?: string) {
    if (!hash) return;
    try {
      const id = decodeURIComponent(hash.replace(/^#/, ''));
      const entry = body.querySelector(`[id="${CSS.escape(id)}"]`);
      if (entry) reading.scrollTop += entry.getBoundingClientRect().top - reading.getBoundingClientRect().top - 20;
    } catch { /* Malformed author anchors do not interrupt reading. */ }
  }
  function neighbours() {
    const entries = rows;
    const index = entries.indexOf(selected), previous = entries[index - 1], next = entries[index + 1];
    for (const [id, target, label] of [['#newer', previous, t('下一篇','Newer')], ['#older', next, t('上一篇','Older')]] as const) {
      const button = el<HTMLButtonElement>(id);
      button.hidden = !target;
      button.textContent = target ? label + ' · ' + target.textContent!.trim() : '';
      button.onclick = target ? () => { void show('blog', { entry: target }); reading.focus({ preventScroll: true }); } : null;
    }
    el('#reading-neighbours').hidden = !previous && !next;
    const pair = companionFor(selected.dataset.postId!, options.isEn), row = pair && byId.get(pair.id);
    companion.hidden = !row;
    if (pair && row) {
      const caption = document.createElement('span'), link = document.createElement('a');
      caption.textContent = pair.caption;
      link.href = row.href;
      link.textContent = row.textContent;
      companion.replaceChildren(caption, link);
    }
    const path = discussions[selected.dataset.postId!];
    if(paths){
      const pointers=readingPaths(selected.dataset.postId!,options.isEn);
      const leaf=selected.dataset.windowLeaf;
      paths.hidden=!leaf&&!pointers.length;
      paths.replaceChildren(...pointers.map(pointer=>{
        const a=document.createElement('a');
        if(pointer.page==='walk')a.dataset.worldDestination=pointer.focus;
        else a.dataset.cabinetLink=pointer.page;
        if(pointer.focus)a.dataset.focus=pointer.focus;
        a.href=pathHref(prefix,pointer);
        a.textContent=pointer.title+' →';
        return a;
      }));
      if(leaf){
        const a=document.createElement('a');
        a.download=leaf.split('/').pop()!;
        a.href=leaf;a.dataset.versePrint='';
        a.textContent=options.isEn?'Save the illustrated leaf ↓':'收一张诗笺 ↓';
        paths.prepend(a);
      }
    }
    if (letters && letters.dataset.entry!==selected.dataset.postId) letters.dataset.entry=selected.dataset.postId;
    if (letters?.hidden) letters.hidden=false;
    comments.hidden = !path;
    if (path) comments.href = 'https://logic61.github.io' + path + '#giscus-container';
  }
  function setAddress(section: Section, opening: boolean) {
    const hash = '#folio/' + section + (section === 'blog' ? '/' + encodeURIComponent(selected.dataset.slug!) : '');
    if (hash === location.hash) return;
    try {
      if (opening) history.pushState({ ...history.state, courtFolio: true }, '', hash);
      else history.replaceState(history.state, '', hash);
    } catch { /* The reader also works without the History API. */ }
  }
  async function show(section: Section, opts: ReadingOptions = {}) {
    const opening = !dialog.open, wasMap = dialog.dataset.tab==='map';
    const hadHiddenText = !opening && !reading.clientHeight;
    const changed = section !== dialog.dataset.tab || (section === 'blog' && opts.entry && opts.entry !== selected);
    if (!opening && changed) remember();
    if (!opening && section === 'blog' && dialog.dataset.tab === 'blog' && changed && !opts.fromTrail) {
      trail.push(selected);
      if (trail.length > 24) trail.shift();
    }
    back.hidden = !trail.length;
    back.title = trail.at(-1)?.textContent ?? '';
    outline(false);
    share.textContent = initialShare;
    if (section === 'blog') {
      if (opts.entry) selected = opts.entry;
      if (!selected) section = 'map';
      el('[data-catalogue-title]').textContent = t('藏书目录', 'Contents');
    }
    if (opening) {
      closeHandled=false;
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      // Set the world's reading mode before a modal transition can release
      // native pointer lock, so a map opened while walking returns to walking.
      options.onReadingChange(true,section==='map');
      dialog.showModal();
      closeButton.focus({ preventScroll: true });
    }
    if (!opts.fromHistory) setAddress(section, opening);
    catalogue(Boolean(opts.catalogue));
    const url = new URL(section === 'blog' ? selected.href : `${prefix}/${section}/`, location.href);
    const key = pathKey(url);
    dialog.dataset.tab = section;
    if(!opening&&wasMap!==(section==='map'))options.onReadingChange(true,section==='map');
    for (const tab of dialog.querySelectorAll<HTMLElement>('.folio-bar [data-section-link]')) {
      if (tab.dataset.sectionLink === section) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
    if (section === 'map') {
      if (!plate.hasAttribute('href')) plate.setAttribute('href',plate.dataset.inkPlate!);
      const pose = options.getPose(), marker = el<SVGElement>('#map-player');
      const pointer = el<SVGElement>('[data-atlas-player]');
      pointer.setAttribute('visibility',pose?'visible':'hidden');
      marker.style.display = pose ? '' : 'none';
      mapPane.toggleAttribute('data-map-live',!!pose);
      el('[data-map-travel-status]').textContent='';
      el('[data-map-travel-help]').textContent=pose
        ? t('点地名或可落脚的地面直接传送。红点是你现在的位置。','Select a named place or open ground to travel there. The red mark is you.')
        : t('进入云庭后，点游图可传送。','Enter the courtyard to travel with this map.');
      if (pose) {
        marker.setAttribute('transform', `translate(${pose.x} ${pose.z}) rotate(${-pose.yaw * 180 / Math.PI}) scale(.17)`);
        const angle=Math.atan2(-Math.sin(pose.yaw),Math.cos(pose.yaw)*depth)*180/Math.PI;
        pointer.setAttribute('transform',`translate(${pose.x} ${pose.z * depth}) rotate(${angle})`);
      }
    }
    if (activeKey === key && loaded) {
      if ((opening || hadHiddenText) && section !== 'map') marks.restore(key,!opts.anchor&&!opts.passage);
      if (section === 'blog') neighbours();
      if(opts.passage)finder.reveal(opts.passage);
      else if(opts.entry)finder.clear();
      jump(opts.anchor);
      updateProgress();
      return;
    }
    const currentView = ++view;
    finder.clear();
    album.clear();
    stopOtherRequests(key);
    activeKey = key; loaded = false;
    reading.scrollTop = 0;
    documentPane.hidden = section === 'map'; mapPane.hidden = section !== 'map';
    releasePage?.();releasePage=undefined;
    body.replaceChildren(); status.hidden = true;
    toggle.hidden = companion.hidden = comments.hidden = true;
    if (letters) letters.hidden=true;
    if (paths) paths.hidden=true;
    chapters.replaceChildren();
    progress.style.transform = 'scaleX(0)';
    documentPane.toggleAttribute('data-verse', section === 'blog' && selected.dataset.category === t('诗词', 'Poetry'));
    el('#reading-neighbours').hidden = true;
    if (section === 'map') { loaded = true; reading.removeAttribute('aria-busy'); return; }

    const blog = section === 'blog';
    el('#rubric').textContent = blog ? selected.dataset.category! : section === 'cv' ? t('北厅东壁','North hall') : t('工作案','The workbench');
    el('#reading-title').textContent = blog ? selected.textContent!.trim() : section === 'cv' ? t('简历','CV') : t('项目','Projects');
    el('#byline').textContent = blog ? [selected.dataset.author, selected.dataset.date].filter(Boolean).join('  ·  ') : '';
    if (blog) for (const row of rows) {
      if (row === selected) row.setAttribute('aria-current','page'); else row.removeAttribute('aria-current');
    }
    original.href = url.href;
    const commentsLink = dialog.querySelector<HTMLAnchorElement>('[data-reader-comments]');
    if (commentsLink) {
      commentsLink.hidden = section === 'cv';
      commentsLink.href = `${url.href}#comments`;
    }
    reading.setAttribute('aria-busy','true');
    const cached = cache.get(key);
    if (cached) { cache.delete(key); cache.set(key, cached); }
    const showStatus = cached ? undefined : window.setTimeout(() => {
      if (view !== currentView || !dialog.open) return;
      status.textContent = t('正在展开手稿…','Unrolling the manuscript…'); status.hidden = false;
    }, 150);
    try {
      const content = cached ?? await obtain(section, url, blog ? selected.dataset.manuscript : undefined);
      if (currentView !== view || !dialog.open) return;
      body.replaceChildren(content); status.hidden = true;
      if (blog) {
        releasePage=typesetPage(body,options.isEn,reading);
        dialog.dataset.lastPage=selected.dataset.postId;
        dialog.dispatchEvent(new Event('page-unfolded'));
        neighbours();
        createOutline();
        if (selected.dataset.category === t('游记', 'Travel Notes')) album.prepare(selected.textContent!.trim());
        if (selected.getClientRects().length) selected.scrollIntoView({ block:'nearest' });
      }
      loaded = true;
      marks.restore(key,!opts.anchor&&!opts.passage);
      if(opts.passage)finder.reveal(opts.passage);
      jump(opts.anchor);
      updateProgress();
    } catch {
      if (currentView !== view || !dialog.open) return;
      const retry = document.createElement('button');
      retry.type = 'button'; retry.textContent = t('重新展开','Try again');
      retry.onclick = () => void show(section, opts);
      status.replaceChildren(document.createTextNode(t('这份手稿暂时没有载入。','This manuscript could not be loaded. ')), retry);
      status.hidden = false;
    } finally {
      window.clearTimeout(showStatus);
      if (currentView === view) reading.removeAttribute('aria-busy');
    }
  }
  function close() {
    if (dialog.open) {
      const map=dialog.dataset.tab==='map';
      album.dismiss(); remember(); dialog.close();
      // A map opens while the scene clock is frozen. Resume in this
      // gesture, not in a renderer-dependent deferred dialog event.
      if(map)finishClose();
    }
  }
  function openPost(id: string, anchor?:string) {
    const entry = byId.get(id);
    if (entry) {
      void show('blog', { entry,anchor });
      reading.focus({ preventScroll: true });
    }
  }
  function fromAddress() {
    const match = location.hash.match(/^#folio\/(blog|projects|cv|map)(?:\/(.*))?$/);
    if (!match) { close(); return; }
    let slug = '';
    try { slug = decodeURIComponent(match[2] || ''); } catch { /* Start at the last selected writing. */ }
    void show(match[1] as Section, { entry: rows.find(row => row.dataset.slug === slug) ?? byId.get(slug), fromHistory: true });
  }
  dialog.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0 || !(event.target instanceof Element)) return;
    if (!toggle.contains(event.target) && !chapters.contains(event.target)) outline(false);
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close();
      return;
    }
    const tab = event.target.closest<HTMLElement>('[data-section-link]');
    if (tab) { event.preventDefault(); void show(tab.dataset.sectionLink as Section); return; }
    const clip=event.target.closest('.found-excerpt');
    const link = clip?clip.parentElement?.querySelector<HTMLAnchorElement>('[data-world-article]'):
      event.target.closest<HTMLAnchorElement>('a[href]');
    if (!(link instanceof HTMLAnchorElement) || link.target === '_blank' || link.hasAttribute('download')) return;
    const href = link.getAttribute('href')!;
    if (body.contains(link) && href.startsWith('#')) { event.preventDefault(); jump(href); return; }
    const target = new URL(link.href);
    if (target.origin !== location.origin) return;
    const entry = byPath.get(pathKey(target));
    if (entry) {
      event.preventDefault();
      void show('blog', { entry, anchor: target.hash, passage:link===entry?finder.term(entry):undefined });
      reading.focus({ preventScroll: true });
    } else if (body.contains(link)) {
      const section = (['blog','cv','projects'] as const).find(id => pathKey(target) === `${prefix}/${id}`);
      if (section) { event.preventDefault(); void show(section, { anchor: target.hash }); }
    }
  }, { signal });
  dialog.addEventListener('keydown',event=>{
    if(event.key!=='/'||event.isComposing||event.altKey||event.ctrlKey||event.metaKey||
      dialog.dataset.tab!=='blog'||event.target instanceof HTMLInputElement||event.target instanceof HTMLSelectElement)return;
    event.preventDefault();remember();catalogue(true,true);search.select();
  },{signal});
  random.addEventListener('click', () => {
    const visible = rows.filter(row => !row.parentElement!.hidden);
    const other = visible.length > 1 ? visible.filter(row => row !== selected) : visible;
    const target = other[Math.floor(Math.random() * other.length)];
    if (target) openPost(target.dataset.postId!);
  }, { signal });
  toggle.addEventListener('click', () => outline(chapters.hidden), { signal });
  el('[data-to-start]').addEventListener('click', () => {
    reading.scrollTop = 0;
    reading.focus({ preventScroll: true });
  }, { signal });
  back.addEventListener('click', () => {
    const entry = trail.pop();
    if (entry) void show('blog', { entry, fromTrail: true });
    reading.focus({ preventScroll: true });
  }, { signal });
  share.addEventListener('click', async () => {
    const page = view, href = original.href;
    try {
      await navigator.clipboard.writeText(href);
      if (page !== view || !dialog.open) return;
      el('[data-copy-status]').textContent = share.textContent = t('已复制', 'Copied');
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        share.textContent = initialShare;
        el('[data-copy-status]').textContent = '';
      }, 1800);
    } catch {
      if (page === view && dialog.open) window.prompt(t('复制文章链接', 'Copy the article link'), href);
    }
  }, { signal });
  reading.addEventListener('scroll', updateProgress, { signal, passive: true });
  const resize = new ResizeObserver(updateProgress);
  resize.observe(documentPane);
  window.addEventListener('pagehide', remember, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) remember(); }, { signal });
  function intendedRow(event: Event) {
    return event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('[data-world-article]') ?? undefined : undefined;
  }
  dialog.addEventListener('pointerover', event => {
    window.clearTimeout(hoverTimer);
    const row = intendedRow(event);
    if (row) hoverTimer = window.setTimeout(() => prefetch(row), 100);
  }, { signal });
  dialog.addEventListener('pointerout', () => window.clearTimeout(hoverTimer), { signal });
  dialog.addEventListener('focusin', event => prefetch(intendedRow(event)), { signal });
  contents.addEventListener('click', () => { remember(); catalogue(true, true); }, { signal });
  el('#hide-contents').addEventListener('click', () => { catalogue(false, true); marks.restore(activeKey); }, { signal });
  dialog.addEventListener('cancel', event => {
    if(dialog.dataset.tab==='map'){event.preventDefault();close();return;}
    if (!chapters.hidden) { event.preventDefault(); outline(false); toggle.focus(); }
    else if (manuscript.dataset.catalogue === 'open' && !reading.clientHeight) {
      event.preventDefault(); catalogue(false, true); marks.restore(activeKey);
    } else remember();
  }, { signal });
  function finishClose() {
    if (dialog.open||closeHandled) return;
    closeHandled=true;
    const map=dialog.dataset.tab==='map';
    if(map){
      opener?.focus({preventScroll:true});
      options.onReadingChange(false,true);
    }
    ++view; stopOtherRequests(); catalogue(false);finder.clear();
    reading.removeAttribute('aria-busy');
    if(!map){
      opener?.focus({preventScroll:true});
      options.onReadingChange(false,false);
    }
    if (location.hash.startsWith('#folio/')) {
      if (history.state?.courtFolio) history.back();
      else history.replaceState(history.state, '', location.pathname + location.search);
    }
  }
  dialog.addEventListener('close', finishClose, { signal });
  window.addEventListener('hashchange', fromAddress, { signal });
  if (location.hash.startsWith('#folio/')) fromAddress();
  // Opening the mountain does not imply a request for the entire latest
  // manuscript. Pointer intent and keyboard focus still prefetch a page.
  return {
    show,
    openPost,
    close,
    dispose() { remember(); releasePage?.(); album.clear(); ++view; window.clearTimeout(copyTimer); resize.disconnect(); stopOtherRequests(); if (dialog.open) dialog.close(); cache.clear(); }
  };
}
