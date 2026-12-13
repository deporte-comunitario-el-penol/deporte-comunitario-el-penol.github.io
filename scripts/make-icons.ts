/** Genera los íconos PWA desde assets/*.svg (ejecutar a mano si cambia el diseño). */
import sharp from 'sharp';

const out = [
  ['assets/icon.svg', 'public/icons/icon-192.png', 192],
  ['assets/icon.svg', 'public/icons/icon-512.png', 512],
  ['assets/icon-maskable.svg', 'public/icons/maskable-512.png', 512],
  ['assets/icon.svg', 'public/icons/apple-touch-icon.png', 180],
] as const;
for (const [src, dest, size] of out) {
  await sharp(src, { density: 512 }).resize(size, size).png().toFile(dest);
  console.log(dest);
}
