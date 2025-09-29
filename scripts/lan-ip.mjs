#!/usr/bin/env node
import os from 'os';
import { fileURLToPath } from 'url';

export function getLanIp() {
  const nets = os.networkInterfaces();
  let candidates = [];

  for (const name of Object.keys(nets)) {
    for (const net of nets[name] ?? []) {
      const family = typeof net.family === 'string' ? net.family : (net.family === 4 ? 'IPv4' : 'IPv6');
      if (family !== 'IPv4') continue;
      if (net.internal) continue;
      if (!net.address) continue;
      // skip link-local 169.254.x.x
      if (net.address.startsWith('169.254.')) continue;
      candidates.push({ name, address: net.address });
    }
  }

  const pref = (ip) => {
    if (ip.startsWith('192.168.')) return 1;
    if (ip.startsWith('10.')) return 2;
    const m = ip.match(/^172\.(\d+)\./);
    if (m) {
      const n = Number(m[1]);
      if (n >= 16 && n <= 31) return 3;
    }
    return 9;
  };

  candidates.sort((a, b) => pref(a.address) - pref(b.address));

  return candidates[0]?.address || null;
}

  // If executed directly, print the IP. If imported, do nothing here.
  const executedAsScript = process.argv[1] && process.argv[1] === fileURLToPath(import.meta.url);
  if (executedAsScript) {
    const ip = getLanIp();
    if (!ip) {
      console.error('Could not determine LAN IP. Set HMR_HOST manually.');
      process.exit(1);
    }
    console.log(ip);
  }
