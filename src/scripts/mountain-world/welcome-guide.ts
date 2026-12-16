import { hasSeenWelcome, loadWelcomeImages, rememberWelcome } from './welcome-visit';

export function createWelcomeGuide(dialog: HTMLDialogElement, signal: AbortSignal, resume: (requestMouse: boolean) => void) {
  const pages = [...dialog.querySelectorAll<HTMLElement>('[data-welcome-page]')];
  const back = dialog.querySelector<HTMLButtonElement>('[data-welcome-back]')!;
  const next = dialog.querySelector<HTMLButtonElement>('[data-welcome-next]')!;
  const nextLabel = next.querySelector<HTMLElement>('[data-welcome-next-label]')!;
  const nextTitle = nextLabel.textContent;
  const labels = dialog.querySelector<HTMLInputElement>('[data-welcome-labels]')!;
  const marks = document.querySelector<HTMLInputElement>('[data-world-guide-labels]')!;
  let current = 0;
  const done = dialog.querySelector<HTMLButtonElement>('[data-welcome-done]')!;
  const progress = dialog.querySelector<HTMLElement>('[data-welcome-progress]')!;
  const scroll = dialog.querySelector<HTMLElement>('[data-welcome-scroll]')!;

  function showPage(index: number) {
    current = index;
    dialog.dataset.opening = String(index === 0);
    nextLabel.textContent = index === 0 ? next.dataset.first! : nextTitle;
    for (const [i, page] of pages.entries()) page.hidden = i !== index;
    const page = pages[index];
    loadWelcomeImages(page);
    const lastPage = index === pages.length - 1;
    back.hidden = index === 0;
    next.hidden = lastPage;
    done.hidden = !lastPage && index !== 0;
    progress.textContent = `${index + 1} / ${pages.length}`;
    scroll.scrollTop = 0;
    page.querySelector<HTMLElement>('[data-welcome-heading]')?.focus({ preventScroll: true });
  }
  function dismiss(requestMouse: boolean) {
    if (!dialog.open) return;
    dialog.close();
    resume(requestMouse);
  }
  // A missing photograph must not prevent reaching the instructions.
  back.addEventListener('click', () => showPage(Math.max(0,current-1)), { signal });
  next.addEventListener('click', () => showPage(Math.min(pages.length-1,current+1)), { signal });
  labels.addEventListener('change',()=>{
    marks.checked=labels.checked;
    marks.dispatchEvent(new Event('change'));
  },{signal});
  done.addEventListener('click', () => dismiss(true), { signal });
  dialog.querySelector('[data-welcome-close]')!.addEventListener('click', () => dismiss(true), { signal });
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(false); }, { signal });
  signal.addEventListener('abort', () => { if (dialog.open) dialog.close(); }, { once: true });
  function show() {
    labels.checked=marks.checked;
    dialog.showModal();
    showPage(0);
    rememberWelcome();
    loadWelcomeImages(dialog,'low');
  }
  return {
    show,
    showIfNew() {
      if (hasSeenWelcome()) return false;
      show();
      return true;
    },
  };
}
