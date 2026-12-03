// Runs the API/socket server and the Vite dev server side by side.
import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npm = isWin ? 'npm.cmd' : 'npm';
const procs = [
  spawn(npm, ['run', 'dev:server'], { stdio: 'inherit', shell: isWin }),
  spawn(npm, ['run', 'dev:client'], { stdio: 'inherit', shell: isWin }),
];

const stop = () => {
  for (const p of procs) p.kill('SIGINT');
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const p of procs) p.on('exit', (code) => code && code !== 0 && stop());
