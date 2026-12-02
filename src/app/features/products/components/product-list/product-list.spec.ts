import { jest } from '@jest/globals';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { ProductList } from './product-list';
import { ProductsApi } from '../../services/products-api';
import { sample } from '../../testing/product.fixture';

describe('ProductList', () => {
  const products = Array.from({ length: 12 }, (_, i) => ({
    ...sample,
    id: String(i),
    name: 'Producto ' + i,
  }));
  let api: { list: jest.Mock; remove: jest.Mock };

  beforeEach(async () => {
    api = { list: jest.fn().mockReturnValue(of(products)), remove: jest.fn() };
    await TestBed.configureTestingModule({
      imports: [ProductList],
      providers: [provideRouter([]), { provide: ProductsApi, useValue: api }],
    }).compileComponents();
  });

  function render() {
    const fixture = TestBed.createComponent(ProductList);
    fixture.detectChanges();
    return fixture;
  }

  it('busca, pagina y actualiza el contador', () => {
    const fixture = render();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelectorAll('tbody th')).toHaveLength(5);
    expect(root.textContent).toContain('5 de 12 resultados');
    Array.from(root.querySelectorAll('button'))
      .find((button) => button.textContent?.trim() === 'Siguiente')!
      .click();
    fixture.detectChanges();
    expect(root.querySelector('tbody th')?.textContent).toBe('Producto 5');
    fixture.componentInstance.resize('10');
    expect(fixture.componentInstance.visible()).toHaveLength(10);
    const query = root.querySelector('input')!;
    query.value = ' PRODUCTO 11 ';
    query.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.textContent).toContain('1 de 1 resultados');
    fixture.componentInstance.filter('sin coincidencia');
    fixture.detectChanges();
    expect(root.textContent).toContain('No hay productos');
  });

  it('muestra el error de carga y vuelve a consultar', () => {
    const response = new Subject<typeof products>();
    api.list.mockReturnValueOnce(response);
    const fixture = render();
    expect(fixture.nativeElement.textContent).toContain('Cargando');
    response.error(new Error());
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'No se pudo cargar',
    );
    fixture.componentInstance.load();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('5 de 12 resultados');
  });

  it('cierra el modal al cancelar y protege una eliminación en curso', () => {
    const result = new Subject<string>();
    api.remove.mockReturnValue(result);
    const fixture = render();
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    dialog.showModal = jest.fn();
    dialog.close = jest.fn();
    const component = fixture.componentInstance;
    component.confirm(products[0], dialog);
    fixture.detectChanges();
    dialog.querySelector('button')!.click();
    expect(dialog.close).toHaveBeenCalledTimes(1);
    expect(api.remove).not.toHaveBeenCalled();
    dialog.dispatchEvent(new Event('close'));

    component.confirm(products[0], dialog);
    component.remove(dialog);
    component.remove(dialog);
    const event = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(api.remove).toHaveBeenCalledTimes(1);
    result.next('OK');
    result.complete();
    expect(dialog.close).toHaveBeenCalledTimes(2);
  });
  it('conserva el producto al fallar y lo quita después de confirmar un reintento', () => {
    api.remove.mockReturnValueOnce(throwError(() => new Error())).mockReturnValueOnce(of('OK'));
    const fixture = render();
    const component = fixture.componentInstance;
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    dialog.showModal = jest.fn();
    dialog.close = jest.fn();
    component.remove(dialog);
    expect(api.remove).not.toHaveBeenCalled();
    component.confirm(products[0], dialog);
    expect(dialog.showModal).toHaveBeenCalled();
    component.remove(dialog);
    fixture.detectChanges();
    expect(dialog.textContent).toContain('No se pudo eliminar');
    expect(component.products()).toHaveLength(12);
    component.remove(dialog);
    expect(api.remove).toHaveBeenCalledWith('0');
    expect(dialog.close).toHaveBeenCalledTimes(1);
    expect(component.products()).toHaveLength(11);
  });
});
