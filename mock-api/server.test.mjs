import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { createProductsServer } from './server.mjs';

test('respeta el contrato HTTP y conserva los cambios tras reiniciar', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'products-api-'));
  const database = pathToFileURL(join(directory, 'products.json'));
  let server = createProductsServer(database);
  const request = (method, suffix = '', body, authorId = 'test') =>
    new Promise(resolve => {
      const stream = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]);
      Object.assign(stream, {
        method, url: '/bp/products' + suffix,
        headers: authorId ? { authorid: authorId } : {},
      });
      let status;
      server.emit('request', stream, {
        writeHead(code) { status = code; },
        end(payload) { resolve(new Response(payload, { status })); },
      });
    });
  const product = {
    id: 'test123', name: 'Producto demo', description: 'Producto de prueba local',
    logo: '/favicon.ico', date_release: '2090-01-01', date_revision: '2091-01-01',
  };
  const verify = async () => (await request('GET', '/verification?id=test123', undefined, null)).json();

  try {
    assert.equal((await request('GET', '', undefined, null)).status, 400);
    assert.ok((await (await request('GET')).json()).length > 5);
    assert.equal(await verify(), false);
    const invalid = await request('POST', '', { ...product, date_revision: '2092-01-01' });
    assert.equal(invalid.status, 206);
    assert.ok((await invalid.json()).date_revision);

    const creation = await request('POST', '', product);
    assert.equal(creation.status, 200);
    assert.deepEqual(await creation.json(), [product]);
    assert.equal(await verify(), true);
    assert.equal((await request('POST', '', product)).status, 206);
    assert.equal((await request('PUT', '', product, 'other')).status, 401);
    const updated = { ...product, name: 'Producto actualizado' };
    assert.equal((await request('PUT', '', updated)).status, 200);

    server = createProductsServer(database);
    const afterRestart = await (await request('GET')).json();
    assert.deepEqual(afterRestart.find(item => item.id === product.id), updated);
    const deletion = await request('DELETE', '?id=test123');
    assert.equal(await deletion.text(), 'Product successfully removed');
    assert.equal(await verify(), false);
    assert.equal((await request('DELETE', '?id=test123')).status, 404);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
