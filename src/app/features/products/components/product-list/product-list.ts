import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Product } from '../../models/product';
import { displayDate } from '../../utils/product-dates';
import { ProductsApi } from '../../services/products-api';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  selector: 'app-product-list',
  styleUrl: './product-list.css',
  templateUrl: './product-list.html',
})
export class ProductList {
  private readonly api = inject(ProductsApi);
  private readonly destroyRef = inject(DestroyRef);
  readonly products = signal<Product[]>([]);
  readonly search = signal('');
  readonly pageSize = signal(5);
  readonly page = signal(1);
  readonly loading = signal(false);
  readonly loadError = signal(false);
  readonly selected = signal<Product | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal('');
  readonly notice = signal('');
  readonly date = displayDate;

  readonly filtered = computed(() => {
    const query = this.search().trim().toLocaleLowerCase('es');
    return this.products().filter((product) =>
      [product.id, product.name, product.description].some((value) =>
        value.toLocaleLowerCase('es').includes(query),
      ),
    );
  });
  readonly pageCount = computed(() =>
    Math.max(1, Math.ceil(this.filtered().length / this.pageSize())),
  );
  readonly visible = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.api
      .list()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (products) => {
          this.products.set(products);
          this.page.set(1);
        },
        error: () => this.loadError.set(true),
      });
  }

  filter(value: string): void {
    this.search.set(value);
    this.page.set(1);
  }

  resize(value: string): void {
    this.pageSize.set(Number(value));
    this.page.set(1);
  }

  confirm(product: Product, dialog: HTMLDialogElement): void {
    this.selected.set(product);
    this.deleteError.set('');
    this.notice.set('');
    dialog.showModal();
  }

  cancel(event: Event): void {
    if (this.deleting()) event.preventDefault();
  }

  remove(dialog: HTMLDialogElement): void {
    const product = this.selected();
    if (!product || this.deleting()) return;
    this.deleteError.set('');
    this.deleting.set(true);
    this.api
      .remove(product.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false)),
      )
      .subscribe({
        next: () => {
          this.products.update((products) => products.filter((item) => item.id !== product.id));
          this.page.update((page) => Math.min(page, this.pageCount()));
          this.notice.set('Producto eliminado.');
          dialog.close();
        },
        error: () => this.deleteError.set('No se pudo eliminar el producto. Inténtalo de nuevo.'),
      });
  }
}
