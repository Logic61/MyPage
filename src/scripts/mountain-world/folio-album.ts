/** Reuse the photographs embedded in each travel note. Keep the reader's
 * scroll position and load only the selected full-size view. */
export function createAlbum(album: HTMLDialogElement, body: HTMLElement, signal: AbortSignal, isEn: boolean) {
  const image = album.querySelector<HTMLImageElement>('[data-album-photo]')!;
  const caption = album.querySelector<HTMLElement>('[data-album-caption]')!;
  const count = album.querySelector<HTMLElement>('[data-album-count]')!;
  const previous = album.querySelector<HTMLButtonElement>('[data-album-prev]')!;
  const next = album.querySelector<HTMLButtonElement>('[data-album-next]')!;
  let photos: HTMLImageElement[] = [], current = 0;

  function display(index: number) {
    if (!photos.length) return;
    current = (index + photos.length) % photos.length;
    const source = photos[current];
    image.src = source.currentSrc || source.src;
    image.alt = source.alt === 'alt text' ? '' : source.alt;
    caption.textContent = image.alt;
    count.textContent = (current + 1) + ' / ' + photos.length;
    previous.hidden = next.hidden = photos.length === 1;
  }
  function prepare(title: string) {
    album.querySelector('[data-album-title]')!.textContent = title;
    photos = [...body.querySelectorAll<HTMLImageElement>('img')].filter(photo => !photo.closest('a'));
    photos.forEach((photo, i) => {
      if (photo.closest('button')) return;
      const button = document.createElement('button');
      button.className = 'folio-photo';
      button.type = 'button';
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-label', (isEn ? 'View photograph ' : '查看照片 ') + (i + 1) +
        (photo.alt && photo.alt !== 'alt text' ? ' · ' + photo.alt : ''));
      photo.replaceWith(button);
      button.append(photo);
    });
  }
  body.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const photo = event.target.closest('button.folio-photo')?.querySelector('img');
    if (!photo || !photos.includes(photo)) return;
    display(photos.indexOf(photo));
    album.showModal();
  }, { signal });
  previous.addEventListener('click', () => display(current - 1), { signal });
  next.addEventListener('click', () => display(current + 1), { signal });
  album.querySelector('[data-album-close]')!.addEventListener('click', () => album.close(), { signal });
  album.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') display(current + 1);
    if (event.key === 'ArrowLeft') display(current - 1);
  }, { signal });
  let start: Touch | undefined;
  album.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : undefined;
  }, { signal, passive: true });
  album.addEventListener('touchend', event => {
    if (!start || event.touches.length) return;
    const end = event.changedTouches[0], dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.6 * Math.abs(dy)) display(current - Math.sign(dx));
    start = undefined;
  }, { signal, passive: true });
  album.addEventListener('close', () => { if (!album.open) image.removeAttribute('src'); }, { signal });
  function dismiss() { if (album.open) album.close(); }
  return { prepare, dismiss, clear() { dismiss(); photos = []; } };
}
