import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

it('muestra el encabezado del catálogo', async () => {
  await TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] }).compileComponents();
  const fixture = TestBed.createComponent(App);
  fixture.detectChanges();
  const logo = fixture.nativeElement.querySelector('header a img');
  expect(logo?.getAttribute('src')).toBe('logo_banco_pichincha.svg');
  expect(logo?.getAttribute('alt')).toBe('Banco Pichincha');
});
