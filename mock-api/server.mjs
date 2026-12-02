import { createServer } from 'node:http';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { revisionDate, today } from '../src/app/features/products/utils/product-dates.ts';

const productsPath = '/bp/products';
const seedFile = new URL('./products.seed.json', import.meta.url);

function send(response, status, body) {
  const text = typeof body === 'string';
  response.writeHead(status, {
    'Content-Type': text ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(text ? body : JSON.stringify(body));
}

async function readProduct(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 64 * 1024) {
      request.resume();
      return null;
    }
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function validate(body) {
  const rules = { id: [3, 10], name: [5, 100], description: [10, 200],
    logo: [], date_release: [], date_revision: [] };
  const product = {};
  const errors = {};
  for (const [field, [min, max]] of Object.entries(rules)) {
    const value = typeof body[field] === 'string' ? body[field].trim() : '';
    product[field] = value;
    if (!value) errors[field] = 'Este campo es obligatorio.';
    else if (min && (value.length < min || value.length > max)) {
      errors[field] = `Escribe entre ${min} y ${max} caracteres.`;
    }
  }

  if (product.date_release && (!validDate(product.date_release) || product.date_release < today())) {
    errors.date_release = 'Elige una fecha válida igual o posterior a hoy.';
  }
  if (product.date_revision && (!validDate(product.date_revision)
    || product.date_revision !== revisionDate(product.date_release))) {
    errors.date_revision = 'Debe ser un año después de la liberación.';
  }
  return { product, errors };
}

export function createProductsServer(database = new URL('./products.local.json', import.meta.url)) {
  const temporary = new URL(database.href + '.tmp');
  let products;
  try {
    products = JSON.parse(readFileSync(database, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    products = JSON.parse(readFileSync(seedFile, 'utf8'));
  }

  function persist(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2) + '\n');
    renameSync(temporary, database);
    products = next;
  }

  return createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const id = url.searchParams.get('id');
    const { method } = request;
    if (url.pathname === productsPath + '/verification' && method === 'GET') {
      return id ? send(response, 200, products.some(item => item.id === id))
        : send(response, 400, 'El parámetro id es obligatorio.');
    }
    if (url.pathname !== productsPath) return send(response, 404, 'Ruta desconocida.');
    const authorId = request.headers.authorid?.trim();
    if (!authorId) return send(response, 400, 'Header authorId is missing');

    // Seed products are available to every local profile.
    const visible = item => !item.authorId || item.authorId === authorId;
    const publicProduct = ({ authorId: owner, ...product }) => product;
    try {
      if (method === 'GET') return send(response, 200, products.filter(visible).map(publicProduct));
      if (method === 'DELETE') {
        if (!id) return send(response, 400, 'El parámetro id es obligatorio.');
        const stored = products.find(item => item.id === id);
        if (!stored) return send(response, 404, 'No se encontró el producto.');
        if (!visible(stored)) return send(response, 401, 'You must be the owner');
        persist(products.filter(item => item.id !== id));
        return send(response, 200, 'Product successfully removed');
      }
      if (method !== 'POST' && method !== 'PUT') return send(response, 405, 'Método no permitido.');

      const body = await readProduct(request);
      if (!body) return send(response, 400, 'El cuerpo debe ser un objeto JSON válido.');
      const { product, errors } = validate(body);
      if (Object.keys(errors).length) return send(response, 206, errors);
      const stored = products.find(item => item.id === product.id);
      if (method === 'POST' && stored) return send(response, 206, { id: 'Ya existe un producto con este ID.' });
      if (method === 'PUT' && !stored) return send(response, 404, 'No se encontró el producto.');
      if (method === 'PUT' && !visible(stored)) return send(response, 401, 'You must be the owner');
      const updated = { ...product, authorId: stored ? stored.authorId : authorId };
      persist(stored ? products.map(item => item === stored ? updated : item) : [...products, updated]);
      return send(response, 200, [product]);
    } catch (error) {
      console.error(error);
      return send(response, 500, 'El servidor local no pudo completar la solicitud.');
    }
  });
}
