/** These requests begin with the entrance gesture, independently of the 3D module. */
export function decodePainting(url: string, priority: 'high' | 'auto' = 'auto'): Promise<HTMLImageElement | null> {
  const image = new Image();
  image.fetchPriority = priority;
  image.decoding = 'async';
  image.src = url;
  return image.decode().then(() => image, () => null);
}

export function prepareEntryArt(base: string) {
  const panorama = decodePainting(base + '/world/immortal-mountains-panorama.webp', 'high');
  const sky = decodePainting(base + '/world/cloud-court-sky.webp');
  // Canvas paints its labels once. Wait for the same faces on the desk,
  // both pavilions and the paper labels, even after a direct English link.
  const fonts = document.fonts && Promise.all(['Courtyard Lettering', 'Courtyard Entry', 'Cloudrest Inscription']
    .map(name => document.fonts.load('400 48px "' + name + '"').catch(() => {})));
  return { panorama, sky, fonts };
}

export type EntryArt = ReturnType<typeof prepareEntryArt>;
