const files = {
  hall: 'hall-roofs.glb',
  settle: 'craft-settle.glb',
  tea: 'craft-tea.glb',
  go: 'craft-go.glb',
} as const;

export type ModelName = keyof typeof files;

/** Start the four transfers on the entrance click, while the 3D engine is still loading. */
export function requestModelFiles(base: string) {
  const controller = new AbortController();
  const folder = base.replace(/\/$/, '') + '/world/blender/';
  const requests = (Object.keys(files) as ModelName[]).map(async name => {
    const url = folder + files[name];
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return { name, data: await response.arrayBuffer() };
    } catch (error) {
      if (!controller.signal.aborted) console.warn('Courtyard model unavailable', url, error);
      return { name, data: undefined };
    }
  });
  return { folder, requests, controller };
}
