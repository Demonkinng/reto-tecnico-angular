import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { jest } from '@jest/globals';
import { of, Subject, throwError } from 'rxjs';
import { ProductForm } from './product-form';
import { sample } from '../../testing/product.fixture';
import { ProductsApi, ProductValidationError } from '../../services/products-api';

describe('ProductForm', () => {
  let params: Subject<ReturnType<typeof convertToParamMap>>;
  let api: { exists: jest.Mock; list: jest.Mock; save: jest.Mock };

  beforeEach(async () => {
    params = new Subject();
    api = {
      exists: jest.fn().mockReturnValue(of(false)),
      list: jest.fn().mockReturnValue(of([sample])),
      save: jest.fn().mockReturnValue(of(undefined)),
    };
    await TestBed.configureTestingModule({
      imports: [ProductForm],
      providers: [
        provideRouter([]),
        { provide: ProductsApi, useValue: api },
        { provide: ActivatedRoute, useValue: { paramMap: params } },
      ],
    }).compileComponents();
  });

  function render(id?: string) {
    const fixture = TestBed.createComponent(ProductForm);
    params.next(convertToParamMap(id ? { id } : {}));
    fixture.detectChanges();
    return fixture;
  }

  it('muestra errores por campo, valida longitudes y limpia el registro', () => {
    const fixture = render();
    const component = fixture.componentInstance;
    expect(component.error('name')).toBe('');
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#name').getAttribute('aria-invalid')).toBe('true');
    expect(component.error('logo')).toContain('obligatorio');
    component.form.patchValue({
      id: 'ab',
      name: 'a'.repeat(101),
      description: 'Breve',
      date_release: '2000-01-01',
    });
    expect(component.error('id')).toContain('3');
    expect(component.error('name')).toContain('100');
    expect(component.error('description')).toContain('10');
    expect(component.error('date_release')).toContain('hoy');
    component.form.controls.date_revision.setValue('2002-01-01');
    expect(component.error('date_revision')).toContain('un año');
    expect(api.save).not.toHaveBeenCalled();
    component.reset();
    expect(component.form.getRawValue().name).toBe('');
    expect(component.error('date_release')).toBe('');
  });

  it('comprueba el ID, calcula la revisión y registra un producto válido', async () => {
    jest.useFakeTimers();
    try {
      const component = render().componentInstance;
      const navigate = jest.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      component.form.patchValue({ ...sample, id: ' ahorro ', name: ' Cuenta de ahorro ' });
      await jest.advanceTimersByTimeAsync(250);
      expect(api.exists).toHaveBeenCalledWith('ahorro');
      expect(component.form.controls.date_revision.value).toBe('2091-01-01');
      component.submit();
      expect(api.save).toHaveBeenCalledWith(sample, false);
      expect(navigate).toHaveBeenCalledWith('/', { info: 'product-created' });
    } finally {
      jest.useRealTimers();
    }
  });

  it('rechaza IDs duplicados y permite reintentar una verificación fallida', async () => {
    jest.useFakeTimers();
    try {
      api.exists.mockReturnValueOnce(of(true)).mockReturnValueOnce(throwError(() => new Error()));
      const component = render().componentInstance;
      component.form.controls.id.markAsTouched();
      component.form.controls.id.setValue('duplicado');
      await jest.advanceTimersByTimeAsync(250);
      expect(component.error('id')).toContain('Ya existe');
      component.form.controls.id.setValue('otro');
      await jest.advanceTimersByTimeAsync(250);
      expect(component.error('id')).toContain('No se pudo verificar');
      component.submit();
      await jest.advanceTimersByTimeAsync(250);
      expect(component.error('id')).toBe('');
      expect(api.save).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('edita con ID deshabilitado y restaura los datos originales al reiniciar', () => {
    api.list.mockReturnValue(of([{ ...sample, date_release: sample.date_release + 'T00:00:00Z' }]));
    const fixture = render(sample.id);
    const component = fixture.componentInstance;
    expect(fixture.nativeElement.querySelector('#id').disabled).toBe(true);
    component.form.controls.name.setValue('Nombre temporal');
    component.reset();
    expect(component.form.controls.name.value).toBe(sample.name);
    jest.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    component.submit();
    expect(api.save).toHaveBeenCalledWith(sample, true);
    expect(api.exists).not.toHaveBeenCalled();
  });

  it('muestra las validaciones de servidor y el error de permisos', () => {
    api.save
      .mockReturnValueOnce(
        throwError(() => new ProductValidationError({ name: 'Nombre rechazado' })),
      )
      .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 401 })))
      .mockReturnValueOnce(throwError(() => new Error()));
    const component = render(sample.id).componentInstance;
    component.submit();
    expect(component.error('name')).toBe('Nombre rechazado');
    component.form.controls.name.setValue('Nombre corregido');
    component.submit();
    expect(component.saveError()).toContain('permisos');
    component.submit();
    expect(component.saveError()).toContain('No se pudo guardar');
  });

  it('bloquea la edición cuando el producto no está disponible', () => {
    const fixture = render('ausente');
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'No se encontró',
    );
    fixture.componentInstance.submit();
    expect(api.save).not.toHaveBeenCalled();
    api.list.mockReturnValue(throwError(() => new Error()));
    params.next(convertToParamMap({ id: 'otro' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'No se pudo cargar',
    );
  });
});
