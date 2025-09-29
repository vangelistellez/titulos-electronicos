#!/usr/bin/env node
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { getLanIp } from './lan-ip.mjs';

const ip = getLanIp();
if (!ip) {
  console.error('Could not determine LAN IP. Falling back to default dev without HMR host.');
}

const env = {
  ...process.env,
  DEV_HOST: '0.0.0.0',
  ...(ip ? { HMR_HOST: ip } : {}),
};

const isWin = process.platform === 'win32';
const bin = path.join(process.cwd(), 'node_modules', '.bin', isWin ? 'astro.cmd' : 'astro');
const cmd = fs.existsSync(bin) ? bin : 'astro';

const child = spawn(cmd, ['dev'], {
  stdio: 'inherit',
  env,
  shell: false,
});

child.on('exit', (code) => process.exit(code ?? 0));

