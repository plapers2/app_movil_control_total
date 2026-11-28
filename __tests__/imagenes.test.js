jest.mock('../src/api/client', () => ({
  __esModule: true,
  default: {
    defaults: {
      baseURL: 'https://api.controltotal.com/api',
    },
  },
}));

import { urlImagen } from '../src/utils/imagenes';

describe('urlImagen', () => {
  test('devuelve null cuando no recibe una ruta', () => {
    expect(urlImagen(null)).toBeNull();
    expect(urlImagen(undefined)).toBeNull();
    expect(urlImagen('')).toBeNull();
  });

  test('conserva una URL HTTP completa', () => {
    const url = 'http://cdn.test.com/producto.jpg';

    expect(urlImagen(url)).toBe(url);
  });

  test('conserva una URL HTTPS completa', () => {
    const url = 'https://cdn.test.com/producto.jpg';

    expect(urlImagen(url)).toBe(url);
  });

  test('reconoce protocolos en mayusculas', () => {
    const url = 'HTTPS://cdn.test.com/producto.jpg';

    expect(urlImagen(url)).toBe(url);
  });

  test('agrega el origen de la API a una ruta que comienza con slash', () => {
    expect(urlImagen('/uploads/productos/arepa.jpg')).toBe(
      'https://api.controltotal.com/uploads/productos/arepa.jpg',
    );
  });

  test('agrega el slash cuando la ruta no lo contiene', () => {
    expect(urlImagen('uploads/productos/arepa.jpg')).toBe(
      'https://api.controltotal.com/uploads/productos/arepa.jpg',
    );
  });
});