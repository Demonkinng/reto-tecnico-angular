import { jest } from '@jest/globals';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AUTHOR_ID, ProductsApi, PRODUCTS_URL, ProductValidationError } from './products-api';
import { displayDate, revisionDate } from '../utils/product-dates';

import { sample } from '../testing/product.fixture';

describe('ProductsApi', () => {
  let api: ProductsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(), provideHttpClientTesting(),
      { provide: PRODUCTS_URL, useValue: '/bp/products' },
      { provide: AUTHOR_ID, useValue: '123' },
    ] });
    api = TestBed.inject(ProductsApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it.each([[[sample]], [{ data: [sample] }]])('lee el catálogo con el identificador del autor', response => {
    const next = jest.fn();
    api.list().subscribe(next);
    const request = http.expectOne({ method: 'GET', url: '/bp/products' });
    expect(request.request.headers.get('authorId')).toBe('123');
    request.flush(response);
    expect(next).toHaveBeenCalledWith([sample]);
  });

  it('consulta la existencia del ID como parámetro', () => {
    const next = jest.fn();
    api.exists('x&y').subscribe(next);
    http.expectOne('/bp/products/verification?id=x%26y').flush(true);
    expect(next).toHaveBeenCalledWith(true);
  });

  it.each([[false, 'POST'], [true, 'PUT']] as const)('guarda el producto con el método correspondiente', (edit, method) => {
    const next = jest.fn();
    api.save(sample, edit).subscribe(next);
    const request = http.expectOne({ method, url: '/bp/products' });
    expect(request.request.body).toEqual(sample);
    request.flush([sample]);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('interpreta HTTP 206 como errores de campos', () => {
    const error = jest.fn();
    api.save(sample, false).subscribe({ error });
    http.expectOne('/bp/products').flush({ name: 'inválido' }, { status: 206, statusText: 'Partial Content' });
    expect(error).toHaveBeenCalledWith(expect.any(ProductValidationError));
    expect((error.mock.calls[0][0] as ProductValidationError).fields).toEqual({ name: 'inválido' });
  });

  it('acepta la respuesta de texto al eliminar', () => {
    const next = jest.fn();
    api.remove(sample.id).subscribe(next);
    http.expectOne({ method: 'DELETE', url: '/bp/products?id=ahorro' }).flush('Product successfully removed');
    expect(next).toHaveBeenCalledWith('Product successfully removed');
  });
});

it('mantiene la fecha del API al formatear y calcula la revisión en años bisiestos', () => {
  expect(revisionDate('2028-02-29')).toBe('2029-02-28');
  expect(revisionDate('')).toBe('');
  expect(displayDate('2028-02-29T00:00:00.000+00:00')).toBe('29/02/2028');
});

it('conserva el identificador del autor en el navegador', () => {
  localStorage.clear();
  const id = TestBed.inject(AUTHOR_ID);
  expect(id).toMatch(/^\d+$/);
  TestBed.resetTestingModule();
  expect(TestBed.inject(AUTHOR_ID)).toBe(id);
  localStorage.clear();
});



