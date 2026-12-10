/* Build the destination laboratory's static pixels away from the animation thread. */
self.window = self;
importScripts(...['../data/expedition.js', 'expedition.js', '../data/expedition_art.js',
  '../data/wallkit4.js', 'expedition_decor.js', 'expedition_wallkit4.js', 'expedition_world_art.js'].map(f => f + self.location.search));      // same ?v= as the page: the map built here must match the one being played
const sheets = {};
async function pixels(name) {
  if (!sheets[name]) sheets[name] = (async () => {
    const response = await fetch('../assets/expedition/' + name + '.png?v=' + (self.BTK.VERSION || 1));
    if (!response.ok) throw new Error('Missing expedition art: ' + name);
    const image = await createImageBitmap(await response.blob());
    const canvas = new OffscreenCanvas(image.width, image.height), ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0); const data = ctx.getImageData(0, 0, image.width, image.height).data;
    image.close(); return { width: canvas.width, height: canvas.height, data };
  })();
  return sheets[name];
}
self.onmessage = async ({ data: job }) => {
  try {
    self.BTK.VERSION = job.version;
    const [atlas, kit] = await Promise.all([pixels(job.atlas), pixels(job.kit)]);
    atlas.rects = job.rects;
    const layer = self.BTK.ExpeditionWorldArt.build(job.world, job.seed, atlas, kit);
    const canvas = new OffscreenCanvas(layer.w, layer.h);
    canvas.getContext('2d').putImageData(new ImageData(layer.data, layer.w, layer.h), 0, 0);
    const img = canvas.transferToImageBitmap();
    self.postMessage({ id: job.id, img, lamps: layer.lamps, pools: layer.pools, poolMask: layer.poolMask, w: layer.w, h: layer.h }, [img]);
  } catch (error) { self.postMessage({ id: job.id, error: String(error) }); }
};
