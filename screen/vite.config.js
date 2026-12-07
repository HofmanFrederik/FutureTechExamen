import { networkInterfaces } from 'node:os';
import { defineConfig } from 'vite';
import { viteConfig } from '../vite.shared.js';

const EDITOR_PORT = 5174;

/** Het IP-adres van deze laptop op het wifi, zodat een gsm de editor kan openen (QR-code, #27). */
function lanAddress() {
  const virtual =
    /vEthernet|VirtualBox|VMware|WSL|Docker|Hyper-V|Loopback|Bluetooth|utun|tailscale/i;
  const address = Object.entries(networkInterfaces())
    .filter(([name]) => !virtual.test(name))
    .flatMap(([, list]) => list ?? [])
    .find((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'));
  return address?.address ?? 'localhost';
}

// Een ander adres nodig? Start met EDITOR_URL=http://192.168.1.23:5174 npm run dev
const editorUrl = process.env.EDITOR_URL ?? `http://${lanAddress()}:${EDITOR_PORT}`;

export default defineConfig({
  ...viteConfig(5173),
  define: { __EDITOR_URL__: JSON.stringify(editorUrl) },
});
