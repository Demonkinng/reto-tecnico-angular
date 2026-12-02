import { Routes } from '@angular/router';
import { ProductForm } from './features/products/components/product-form/product-form';
import { ProductList } from './features/products/components/product-list/product-list';

export const routes: Routes = [
  { path: '', component: ProductList, title: 'Productos financieros' },
  { path: 'productos/nuevo', component: ProductForm, title: 'Agregar producto' },
  { path: 'productos/:id/editar', component: ProductForm, title: 'Editar producto' },
  { path: '**', redirectTo: '' },
];
