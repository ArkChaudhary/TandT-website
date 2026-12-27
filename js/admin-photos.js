/** Makes the 400 px and 1200 px copies of a product photo in the browser. */
const SIZES = [400, 1200];
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

/** A message for a file the dashboard cannot use, or '' when it is fine. */
export function photoProblem(file) {
  if (ACCEPTED.includes(file.type)) return '';
  if (/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name)) {
    return `"${file.name}" is an iPhone HEIC photo. Save or share it as JPG, or set Camera > Formats > Most Compatible.`;
  }
  return `"${file.name}" is not supported. Use a JPG, PNG or WebP photo.`;
}

/** Bounding box of the visible pixels, or null when the photo has no transparency. */
function cutoutBounds(context, width, height) {
  const { data } = context.getImageData(0, 0, width, height);
  let transparent = 0;
  let left = width; let top = height; let right = -1; let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha < 250) transparent += 1;
      if (alpha > 8) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (transparent < width * height * 0.01 || right < 0) return null;
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

function newCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

const toBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

/** WebP, or JPEG on a white background where the browser cannot make WebP. */
async function encode(canvas) {
  const webp = await toBlob(canvas, 'image/webp', 0.86);
  if (webp?.type === 'image/webp') return webp;
  const context = canvas.getContext('2d');
  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  return toBlob(canvas, 'image/jpeg', 0.86);
}

/**
 * Photos with the background removed stay transparent and are centred on a
 * square, so every product lines up the same. Returns [small, large].
 */
export async function makeCopies(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`"${file.name || 'Photo'}" could not be read. Use a JPG, PNG or WebP photo.`);
  }
  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  let source = newCanvas(bitmap.width * scale, bitmap.height * scale);
  const context = source.getContext('2d', { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0, source.width, source.height);
  const box = cutoutBounds(context, source.width, source.height);
  if (box) {
    const side = Math.max(box.width, box.height) / 0.86;
    const square = newCanvas(side, side);
    square.getContext('2d').drawImage(source, box.left, box.top, box.width, box.height,
      Math.round((square.width - box.width) / 2), Math.round((square.height - box.height) / 2), box.width, box.height);
    source = square;
  }
  const copies = [];
  for (const size of SIZES) {
    const ratio = Math.min(1, size / Math.max(source.width, source.height));
    const canvas = newCanvas(source.width * ratio, source.height * ratio);
    const target = canvas.getContext('2d');
    target.imageSmoothingQuality = 'high';
    target.drawImage(source, 0, 0, canvas.width, canvas.height);
    copies.push(await encode(canvas));
  }
  return copies;
}
