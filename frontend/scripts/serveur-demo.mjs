// Serveur de l'interface pour l'environnement de démonstration (agents fictifs) : port 5174, API de démonstration sur 3011.
// Voir tools/livrables/demo/creer-environnement-demo.sh. Usage : node scripts/serveur-demo.mjs (Node 22 requis par Vite).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const frontend = fileURLToPath(new URL('..', import.meta.url));
const enfant = spawn(process.execPath, [join(frontend, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', '5174', '--strictPort'], {
  stdio: 'inherit',
  cwd: frontend,
  env: { ...process.env, VITE_API_PROXY_TARGET: 'http://localhost:3011' },
});
enfant.on('exit', (code) => process.exit(code ?? 0));
