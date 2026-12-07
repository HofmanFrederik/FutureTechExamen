// QR-code naar de gsm-editor (#27): scannen opent meteen de editor, zodat de jury kan meedoen.
import QRCode from 'qrcode';

/* global __EDITOR_URL__ */ // ingevuld door vite.config.js met het wifi-adres van de laptop

/** Het adres van de editor. Is het scherm al via het netwerk geopend, gebruik dan dat adres. */
export function editorUrl() {
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  return local ? __EDITOR_URL__ : `${location.protocol}//${location.hostname}:5174`;
}

/** Toont de QR-code in `container`. Klikken maakt hem groot (handig voor de jury). */
export async function createEditorQr(container) {
  const url = editorUrl();
  const canvas = document.createElement('canvas');
  await QRCode.toCanvas(canvas, url, { width: 360, margin: 1 });
  const caption = document.createElement('p');
  caption.innerHTML = `📱 <b>Bouw een level</b><br><small>${url}</small>`;
  container.replaceChildren(canvas, caption);
  container.title = 'Klik om groter te maken';
  container.addEventListener('click', () => container.classList.toggle('big'));
  if (url.includes('localhost')) {
    caption.innerHTML += '<br><small>⚠ Geen wifi-adres gevonden</small>';
  }
}
