# Catálogo de productos financieros

Aplicación web desarrollada en Angular y TypeScript como reto técnico para Banco Pichincha. Permite consultar y buscar productos, ordenar las fechas de liberación y revisión, y gestionar altas, ediciones y eliminaciones. El formulario valida los datos y el catálogo confirma las altas y bajas mediante un aviso temporal.

## Puesta en marcha

**Requisitos:** Node.js 24.15.0 o posterior dentro de la rama 24, y npm.

Desde la raíz del proyecto, instala las dependencias e inicia la aplicación.

```bash
npm ci
npm start
```

Abre [http://localhost:4200](http://localhost:4200). La aplicación y la API simulada se inician con el mismo comando.

## Arquitectura

El frontend está organizado por funcionalidad. El listado y el formulario son componentes independientes, la validación se realiza con formularios reactivos y un servicio centraliza las peticiones HTTP.

| Carpeta | Responsabilidad |
| --- | --- |
| `src/app/` | Configuración de Angular y rutas de la aplicación. |
| `src/app/features/products/` | Componentes, modelo, servicio HTTP, utilidades de fechas y datos para pruebas. |
| `mock-api/` | API simulada en Node.js, datos iniciales y pruebas de integración. |

Durante el desarrollo, Angular reenvía las peticiones a `/bp/products` al servidor local. La API parte de `products.seed.json` y conserva los cambios en `products.local.json`.

## Pruebas y compilación

| Comando | Propósito |
| --- | --- |
| `npm test` | Ejecutar las pruebas del frontend con Jest. |
| `npm run test:coverage` | Ejecutar las pruebas del frontend y generar el informe de cobertura. |
| `npm run test:api` | Verificar el contrato HTTP y la persistencia de la API local. |
| `npm run build` | Generar la compilación de producción. |
