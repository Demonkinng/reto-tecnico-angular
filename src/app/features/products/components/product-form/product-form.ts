import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, finalize, map, of, switchMap, timer } from 'rxjs';
import { Product } from '../../models/product';
import { revisionDate, today } from '../../utils/product-dates';
import { ProductsApi, ProductValidationError } from '../../services/products-api';

const empty: Product = {
  id: '',
  name: '',
  description: '',
  logo: '',
  date_release: '',
  date_revision: '',
};

function textRules(min: number, max: number) {
  return (control: AbstractControl<string>) => {
    const length = control.value.trim().length;
    if (!length) return { required: true };
    if (length < min) return { minlength: { requiredLength: min } };
    return length > max ? { maxlength: { requiredLength: max } } : null;
  };
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-product-form',
  styleUrl: './product-form.css',
  templateUrl: './product-form.html',
})
export class ProductForm {
  private readonly api = inject(ProductsApi);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly builder = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private initial = empty;
  readonly id = signal<string | null>(null);
  readonly loading = signal(false);
  readonly loadError = signal('');
  readonly saving = signal(false);
  readonly saveError = signal('');
  readonly submitted = signal(false);
  readonly minDate = today;
  readonly fields = [
    { key: 'id', label: 'ID', type: 'text' },
    { key: 'name', label: 'Nombre', type: 'text' },
    { key: 'description', label: 'Descripción', type: 'text' },
    { key: 'logo', label: 'Logo', type: 'text' },
    { key: 'date_release', label: 'Fecha de liberación', type: 'date' },
    { key: 'date_revision', label: 'Fecha de revisión', type: 'date' },
  ] as const;

  readonly form = this.builder.group(
    {
      id: this.builder.control('', {
        validators: [textRules(3, 10)],
        asyncValidators: [
          (control) =>
            timer(250).pipe(
              switchMap(() => this.api.exists(control.value.trim())),
              map((exists) => (exists ? { duplicate: true } : null)),
              catchError(() => of({ verification: true })),
            ),
        ],
      }),
      name: ['', textRules(5, 100)],
      description: ['', textRules(10, 200)],
      logo: [
        '',
        (control: AbstractControl<string>) => (control.value.trim() ? null : { required: true }),
      ],
      date_release: [
        '',
        [
          Validators.required,
          (control: AbstractControl<string>) =>
            control.value && control.value < today() ? { past: true } : null,
        ],
      ],
      date_revision: ['', Validators.required],
    },
    {
      validators: (control) => {
        const { date_release, date_revision } = control.getRawValue() as Product;
        return date_revision && date_revision !== revisionDate(date_release)
          ? { revision: true }
          : null;
      },
    },
  );

  readonly status = toSignal(this.form.statusChanges);

  constructor() {
    this.form.controls.date_release.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) =>
        this.form.controls.date_revision.setValue(revisionDate(value), { emitEvent: false }),
      );
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          const id = params.get('id');
          this.id.set(id);
          this.initial = empty;
          this.loadError.set('');
          this.loading.set(!!id);
          if (!id) {
            this.form.controls.id.enable();
            return of(null);
          }
          this.form.controls.id.disable();
          return this.api.list().pipe(
            map((products) => products.find((product) => product.id === id)),
            catchError(() => {
              this.loadError.set('No se pudo cargar el producto.');
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((product) => {
        this.loading.set(false);
        if (product) {
          this.initial = {
            ...product,
            date_release: product.date_release.slice(0, 10),
            date_revision: product.date_revision.slice(0, 10),
          };
        } else if (this.id() && !this.loadError()) {
          this.loadError.set('No se encontró el producto.');
        }
        this.reset();
      });
  }

  reset(): void {
    this.form.reset(this.initial, { emitEvent: false });
    this.submitted.set(false);
    this.saveError.set('');
  }

  error(key: keyof Product): string {
    const control = this.form.controls[key];
    if (!this.submitted() && !control.touched) return '';
    const errors = control.errors ?? {};
    if (errors['server']) return errors['server'];
    if (errors['required']) return 'Este campo es obligatorio.';
    if (errors['minlength'])
      return `Escribe al menos ${errors['minlength'].requiredLength} caracteres.`;
    if (errors['maxlength'])
      return `Escribe hasta ${errors['maxlength'].requiredLength} caracteres.`;
    if (errors['duplicate']) return 'Ya existe un producto con este ID.';
    if (errors['verification']) return 'No se pudo verificar el ID. Inténtalo de nuevo.';
    if (errors['past']) return 'Elige una fecha igual o posterior a hoy.';
    if (key === 'date_revision' && this.form.hasError('revision'))
      return 'Debe ser un año después de la liberación.';
    return '';
  }

  submit(): void {
    if (this.saving() || this.loading() || this.loadError()) return;
    this.submitted.set(true);
    this.form.controls.date_release.updateValueAndValidity({ emitEvent: false });
    if (this.form.controls.id.hasError('verification'))
      this.form.controls.id.updateValueAndValidity();
    if (!this.form.valid) return;

    const raw = this.form.getRawValue();
    const product = {
      ...raw,
      id: raw.id.trim(),
      name: raw.name.trim(),
      description: raw.description.trim(),
      logo: raw.logo.trim(),
    };
    this.saveError.set('');
    const editing = !!this.id();
    this.saving.set(true);
    this.api
      .save(product, editing)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: () => {
          if (editing) {
            void this.router.navigateByUrl('/');
          } else {
            void this.router.navigateByUrl('/', { info: 'product-created' });
          }
        },
        error: (error) => {
          if (error instanceof ProductValidationError) {
            for (const { key } of this.fields) {
              const message = error.fields?.[key];
              if (typeof message === 'string')
                this.form.controls[key].setErrors({ server: message });
            }
            this.saveError.set(error.message);
          } else {
            this.saveError.set(
              error instanceof HttpErrorResponse && error.status === 401
                ? 'Tu usuario no tiene permisos para editar este producto.'
                : 'No se pudo guardar el producto. Inténtalo de nuevo.',
            );
          }
        },
      });
  }
}
