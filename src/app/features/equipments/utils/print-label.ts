/** Imprime seulement l’étiquette, dans une fenêtre à part. Renvoie faux si le navigateur la bloque. */
export function printLabel(title: string, subtitle: string | null, imageUrl: string): boolean {
  const popup = window.open('', '_blank', 'width=600,height=700');
  if (!popup) return false;
  const { document } = popup;
  document.title = title;
  document.body.style.cssText = 'font-family:sans-serif;margin:2rem;text-align:center';
  const image = document.createElement('img');
  const name = document.createElement('h1');
  const details = document.createElement('p');
  name.textContent = title;
  details.textContent = subtitle;
  image.style.width = '8cm';
  image.onload = () => popup.print();
  image.src = imageUrl;
  document.body.append(name, image, details);
  return true;
}
