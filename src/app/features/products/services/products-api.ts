import { HttpClient } from '@angular/common/http';
import { inject, Injectable, InjectionToken } from '@angular/core';
import { map } from 'rxjs';
import { Product } from '../models/product';

export const PRODUCTS_URL = new InjectionToken<string>('Products URL', {
  factory: () => '/bp/products',
});

export const AUTHOR_ID = new InjectionToken<string>('Author ID', {
  factory: () => {
    const key = 'pichincha-catalog-author';
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const id = String(1_000_000_000 + crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000_000);
    localStorage.setItem(key, id);
    return id;
  },
});

export class ProductValidationError extends Error {
  constructor(readonly fields: Partial<Record<keyof Product, string>>) {
    super('Revisa los datos del producto.');
  }
}

@Injectable({ providedIn: 'root' })
export class ProductsApi {
  private readonly http = inject(HttpClient);
  private readonly url = inject(PRODUCTS_URL);
  private readonly headers = { authorId: inject(AUTHOR_ID) };

  list() {
    return this.http.get<Product[] | { data: Product[] }>(this.url, { headers: this.headers })
      .pipe(map(response => Array.isArray(response) ? response : response.data));
  }

  exists(id: string) {
    return this.http.get<boolean>(this.url + '/verification', {
      headers: this.headers, params: { id },
    });
  }

  save(product: Product, editing: boolean) {
    return this.http.request(editing ? 'PUT' : 'POST', this.url, {
      headers: this.headers, body: product, observe: 'response',
    }).pipe(map(response => {
      if (response.status === 206) {
        throw new ProductValidationError(response.body as Partial<Record<keyof Product, string>>);
      }
    }));
  }

  remove(id: string) {
    return this.http.delete(this.url, {
      headers: this.headers, params: { id }, responseType: 'text',
    });
  }
}

