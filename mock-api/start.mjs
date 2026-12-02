import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createProductsServer } from './server.mjs';

const server = createProductsServer();
server.once('error', error => {
  console.error('No se pudo iniciar la API local en 127.0.0.1:3001.', error.message);
  process.exitCode = 1;
});
server.listen(3001, '127.0.0.1', () => {
  console.log('API local disponible en http://127.0.0.1:3001/bp/products');
  const cli = fileURLToPath(new URL('../node_modules/@angular/cli/bin/ng.js', import.meta.url));
  const angular = spawn(process.execPath, [cli, 'serve', '--proxy-config', 'mock-api/proxy.json',
    ...process.argv.slice(2)], { stdio: 'inherit' });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => angular.kill(signal));
  }
  angular.once('error', error => {
    console.error(error.message);
    server.close();
    process.exitCode = 1;
  });
  angular.once('close', code => {
    server.close();
    process.exitCode = code ?? 0;
  });
});
