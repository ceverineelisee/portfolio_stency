/**
 * npm run images
 * Prépare les images déposées dans public/works. Les originaux ne sont JAMAIS modifiés.
 *  - carte : 1280 px max, pour la spirale 3D
 *  - hd    : 2400 px max, JPEG 4:4:4 qualité 95 (l'original lui-même s'il est déjà plus petit)
 * Aucune image n'est agrandie. Les dimensions sont écrites dans lib/images.json.
 */
import sharp from "sharp";
import { mkdir, readdir, stat, writeFile } from "node:fs/promises";

const SRC = "public/works", OUT = "public/works/web";
await mkdir(OUT, { recursive: true });
const files = (await readdir(SRC)).filter((f) => /\.(jpe?g|png|webp|tiff?)$/i.test(f) && !/^stency\b/i.test(f)).sort();
const time = (p) => stat(p).then((s) => s.mtimeMs, () => 0);
const todo = [...files], out = {};

async function worker() {
  for (let f; (f = todo.shift()); ) {
    const src = `${SRC}/${f}`;
    const id = f.replace(/(\.(jpe?g|png|webp|tiff?))+$/i, "").normalize("NFD").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
    const m = await sharp(src, { limitInputPixels: false }).metadata();
    const turn = (m.orientation ?? 1) > 4, w = turn ? m.height : m.width, h = turn ? m.width : m.height;
    const original = `/works/${encodeURIComponent(f)}`, big = Math.max(w, h) > 2400;
    const make = async (dst, size, enc) => {
      if ((await time(dst)) > (await time(src))) return;
      await enc(sharp(src, { limitInputPixels: false }).rotate().resize(size, size, { fit: "inside", withoutEnlargement: true, kernel: "lanczos3" }).toColourspace("srgb")).toFile(dst);
    };
    await make(`${OUT}/${id}-carte.webp`, 1280, (s) => s.webp({ quality: 92, smartSubsample: true }));
    if (big) await make(`${OUT}/${id}-hd.jpg`, 2400, (s) => s.jpeg({ quality: 95, chromaSubsampling: "4:4:4" }));
    out[f] = { w, h, original, carte: `/works/web/${id}-carte.webp`, hd: big ? `/works/web/${id}-hd.jpg` : original };
  }
}
await Promise.all([worker(), worker(), worker()]);
await writeFile("lib/images.json", JSON.stringify(Object.fromEntries(files.map((f) => [f, out[f]])), null, 2) + "\n");
console.log(`${files.length} images prêtes.`);
