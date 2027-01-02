const SIZE = 512;

/** Recadre la photo au centre et l'allège : envoi rapide, et position GPS de la photo effacée. */
export async function squarePhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas indisponible');
  // Le JPEG n'a pas de transparence : sans fond, elle deviendrait noire.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, SIZE, SIZE);
  context.drawImage(
    image,
    (image.width - side) / 2,
    (image.height - side) / 2,
    side,
    side,
    0,
    0,
    SIZE,
    SIZE,
  );
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('image illisible'))),
      'image/jpeg',
      0.88,
    ),
  );
}
