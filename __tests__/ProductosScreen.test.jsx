import { Image } from 'react-native';
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  Alert,
  FlatList,
  Text,
  TextInput,
  TouchableOpacity,
} from 'react-native';

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
}));

jest.mock('../src/api/client', () => ({
  __esModule: true,
  default: {
    defaults: { baseURL: 'http://10.0.2.2:3000/api/' },
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
}));

jest.mock('../src/store/authStore', () => ({
  getRol: jest.fn(),
}));

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: callback => {
    const React = require('react');
    React.useEffect(callback, [callback]);
  },
}));

jest.mock('../src/components/KeyboardView', () => {
  const React = require('react');
  const { View } = require('react-native');

  return ({ children }) => React.createElement(View, null, children);
});

jest.mock('../src/utils/errores', () => ({
  avisarError: jest.fn(),
}));

import client from '../src/api/client';
import { launchImageLibrary } from 'react-native-image-picker';
import { getRol } from '../src/store/authStore';
import { avisarError } from '../src/utils/errores';
import ProductosScreen from '../src/screens/ProductosScreen';

const PRODUCTOS = [
  {
    id: 1,
    nombre: 'Arepa de queso',
    descripcion: 'Arepa rellena de queso',
    precio_venta: 5000,
    stock_actual: 10,
    activo: true,
    usa_energia: true,
    usa_agua: false,
    usa_gas: false,
    recetas: [],
  },
  {
    id: 2,
    nombre: 'Producto inactivo',
    descripcion: '',
    precio_venta: 3000,
    stock_actual: 0,
    activo: false,
    usa_energia: false,
    usa_agua: false,
    usa_gas: false,
    recetas: [],
  },
];

const INSUMOS = [
  {
    id: 11,
    nombre: 'Harina de maíz',
    unidad_medida: 'kg',
    stock_actual: 5,
    activo: true,
  },
  {
    id: 12,
    nombre: 'Queso',
    unidad_medida: 'kg',
    stock_actual: 3,
    activo: true,
  },
  {
    id: 13,
    nombre: 'Insumo inactivo',
    unidad_medida: 'unidad',
    stock_actual: 0,
    activo: false,
  },
];

const flushPromises = async () => {
  for (let i = 0; i < 12; i += 1) {
    await Promise.resolve();
  }
};

describe('ProductosScreen', () => {
  let screen;
  let alertSpy;

  beforeEach(() => {
    jest.clearAllMocks();

    getRol.mockResolvedValue('admin');

    client.get.mockImplementation(async url => {
      if (url === '/productos') {
        return { data: { data: PRODUCTOS } };
      }

      if (url === '/insumos') {
        return { data: { data: INSUMOS } };
      }

      throw new Error(`GET no esperado: ${url}`);
    });

    client.post.mockResolvedValue({
      data: { data: { id: 99 } },
    });

    client.put.mockResolvedValue({ data: { data: {} } });
    client.delete.mockResolvedValue({ data: { data: {} } });

    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    if (screen) {
      ReactTestRenderer.act(() => {
        screen.unmount();
      });
      screen = null;
    }

    jest.restoreAllMocks();
  });

  const renderScreen = async () => {
    await ReactTestRenderer.act(async () => {
      screen = ReactTestRenderer.create(<ProductosScreen />);
      await flushPromises();
    });

    return screen;
  };

  const pulsarBoton = async predicate => {
    const boton = screen.root
      .findAllByType(TouchableOpacity)
      .find(item =>
        item.findAllByType(Text).some(texto => {
          const contenido = texto.props.children;
          return typeof contenido === 'string' && predicate(contenido);
        }),
      );

    if (!boton) {
      throw new Error('No se encontró el botón esperado en ProductosScreen.');
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  const buscarInput = predicate =>
    screen.root.findAllByType(TextInput).find(predicate);

  const abrirNuevoProducto = () =>
    pulsarBoton(texto => texto.includes('Nuevo'));

  const llenarDatosProducto = async ({
    nombre = 'Producto de prueba',
    descripcion = 'Descripción de prueba',
    precio = '7500',
  } = {}) => {
    const nombreInput = buscarInput(
      campo => campo.props.placeholder === 'Ej: Arepa de choclo',
    );
    const descripcionInput = buscarInput(
      campo => campo.props.placeholder === 'Descripción opcional',
    );
    const precioInput = buscarInput(
      campo => campo.props.placeholder === 'Ej: 2500',
    );

    if (!nombreInput || !descripcionInput || !precioInput) {
      throw new Error('No se encontraron los campos del formulario.');
    }

    await ReactTestRenderer.act(async () => {
      nombreInput.props.onChangeText(nombre);
      descripcionInput.props.onChangeText(descripcion);
      precioInput.props.onChangeText(precio);
    });
  };

  const agregarInsumoAlFormulario = async id => {
    await pulsarBoton(texto => texto === '+ Agregar');

    const lista = screen.root
      .findAllByType(FlatList)
      .find(flatList =>
        flatList.props.data?.some(item => item.id === id),
      );

    if (!lista) {
      throw new Error('No se encontró la lista de insumos.');
    }

    const insumo = lista.props.data.find(item => item.id === id);
    const fila = lista.props.renderItem({ item: insumo });

    await ReactTestRenderer.act(async () => {
      await fila.props.onPress();
      await flushPromises();
    });
  };

  const guardarProducto = () =>
    pulsarBoton(texto => texto.includes('Guardar producto'));

  test('carga los productos y los insumos activos', async () => {
    await renderScreen();

    expect(client.get).toHaveBeenCalledWith('/productos');
    expect(client.get).toHaveBeenCalledWith('/insumos');
    expect(getRol).toHaveBeenCalled();

    const lista = screen.root.findByType(FlatList);

    expect(lista.props.data.map(item => item.nombre)).toEqual([
      'Arepa de queso',
    ]);
  });

  test('notifica el error cuando falla la carga de productos o insumos', async () => {
    const error = new Error('Error de prueba al cargar productos');
    client.get.mockRejectedValue(error);

    await renderScreen();

    expect(avisarError).toHaveBeenCalledWith(
      error,
      'No se pudieron cargar los productos.',
    );
  });

  test('crea un producto y guarda también su receta vacía', async () => {
    await renderScreen();
    await abrirNuevoProducto();

    await llenarDatosProducto({
      nombre: '  Producto nuevo  ',
      descripcion: 'Producto para pruebas',
      precio: '7500',
    });

    await guardarProducto();

    expect(client.post).toHaveBeenCalledWith('/productos', {
      nombre: 'Producto nuevo',
      descripcion: 'Producto para pruebas',
      precio_venta: 7500,
      usa_energia: false,
      usa_agua: false,
      usa_gas: false,
    });

    expect(client.put).toHaveBeenCalledWith('/productos/99/receta', {
      insumos: [],
    });
  });

  test('impide guardar un producto sin nombre', async () => {
    await renderScreen();
    await abrirNuevoProducto();
    await llenarDatosProducto({ nombre: '   ' });
    await guardarProducto();

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'El nombre es requerido.',
    );

    expect(client.post).not.toHaveBeenCalled();
    expect(client.put).not.toHaveBeenCalled();
  });

  test('rechaza un precio de venta inválido', async () => {
    await renderScreen();
    await abrirNuevoProducto();

    await llenarDatosProducto({
      nombre: 'Producto de prueba',
      precio: 'abc',
    });

    await guardarProducto();

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'El precio de venta no es válido.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('rechaza cantidades de ingredientes iguales a cero', async () => {
    await renderScreen();
    await abrirNuevoProducto();

    await llenarDatosProducto();
    await agregarInsumoAlFormulario(11);

    const cantidad = buscarInput(campo => campo.props.value === '1');
    expect(cantidad).toBeDefined();

    await ReactTestRenderer.act(async () => {
      cantidad.props.onChangeText('0');
    });

    await guardarProducto();

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'La cantidad de "Harina de maíz" debe ser mayor a 0.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('crea un producto con un ingrediente y su cantidad en la receta', async () => {
    await renderScreen();
    await abrirNuevoProducto();

    await llenarDatosProducto({
      nombre: 'Arepa especial',
      descripcion: 'Arepa con harina',
      precio: '9000',
    });

    await agregarInsumoAlFormulario(11);

    const cantidad = buscarInput(campo => campo.props.value === '1');
    expect(cantidad).toBeDefined();

    await ReactTestRenderer.act(async () => {
      cantidad.props.onChangeText('0.5');
    });

    await guardarProducto();

    expect(client.post).toHaveBeenCalledWith('/productos', {
      nombre: 'Arepa especial',
      descripcion: 'Arepa con harina',
      precio_venta: 9000,
      usa_energia: false,
      usa_agua: false,
      usa_gas: false,
    });

    expect(client.put).toHaveBeenCalledWith('/productos/99/receta', {
      insumos: [
        {
          insumos_id: 11,
          cantidad: 0.5,
        },
      ],
    });
  });

  test('oculta la creación de productos para empleados', async () => {
    getRol.mockResolvedValue('empleado');

    await renderScreen();

    expect(
      screen.root.findAllByType(Text).some(
        item => item.props.children === '+ Nuevo',
      ),
    ).toBe(false);
  });

  const pulsarAccionProducto = async (nombre, indice = 0) => {
    const textoNombre = screen.root
      .findAllByType(Text)
      .find(item => item.props.children === nombre);

    if (!textoNombre) {
      throw new Error(`No se encontró el producto ${nombre}.`);
    }

    let contenedor = textoNombre;
    let acciones = [];

    while (contenedor) {
      acciones = contenedor.findAllByType(TouchableOpacity);
      if (acciones.length >= 2) break;
      contenedor = contenedor.parent;
    }

    const boton = acciones[indice];

    if (!boton || typeof boton.props.onPress !== 'function') {
      throw new Error(`No se encontró la acción ${indice} de ${nombre}.`);
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  test('edita un producto y actualiza su receta', async () => {
    const producto = {
      ...PRODUCTOS[0],
      usa_energia: true,
      usa_gas: true,
      recetas: [
        {
          insumos_id: 11,
          cantidad: 0.25,
          insumos: {
            nombre: 'Harina de maíz',
            unidad_medida: 'kg',
          },
        },
      ],
    };

    client.get.mockImplementation(async url => {
      if (url === '/productos') {
        return { data: { data: [producto] } };
      }
      if (url === '/insumos') {
        return { data: { data: INSUMOS } };
      }
      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();
    await pulsarAccionProducto('Arepa de queso');

    const nombre = buscarInput(
      campo => campo.props.placeholder === 'Ej: Arepa de choclo',
    );
    const descripcion = buscarInput(
      campo => campo.props.placeholder === 'Descripción opcional',
    );
    const precio = buscarInput(
      campo => campo.props.placeholder === 'Ej: 2500',
    );
    const cantidad = buscarInput(campo => campo.props.value === '0.25');

    expect(nombre).toBeDefined();
    expect(descripcion).toBeDefined();
    expect(precio).toBeDefined();
    expect(cantidad).toBeDefined();

    await ReactTestRenderer.act(async () => {
      nombre.props.onChangeText('Arepa especial');
      descripcion.props.onChangeText('Receta actualizada');
      precio.props.onChangeText('6500');
      cantidad.props.onChangeText('0.5');
    });

    await guardarProducto();

    expect(client.put).toHaveBeenNthCalledWith(1, '/productos/1', {
      nombre: 'Arepa especial',
      descripcion: 'Receta actualizada',
      precio_venta: 6500,
      usa_energia: true,
      usa_agua: false,
      usa_gas: true,
    });

    expect(client.put).toHaveBeenNthCalledWith(2, '/productos/1/receta', {
      insumos: [
        {
          insumos_id: 11,
          cantidad: 0.5,
        },
      ],
    });
  });

  test('impide agregar dos veces el mismo insumo a la receta', async () => {
    await renderScreen();
    await abrirNuevoProducto();
    await agregarInsumoAlFormulario(11);
    await pulsarBoton(texto => texto === '+ Agregar');

    const lista = screen.root
      .findAllByType(FlatList)
      .find(flatList =>
        flatList.props.data?.some(item => item.id === 11),
      );

    expect(lista).toBeDefined();

    const fila = lista.props.renderItem({ item: INSUMOS[0] });

    expect(fila.props.disabled).toBe(true);
  });

  test('muestra el error cuando el servidor rechaza la creación', async () => {
    client.post.mockRejectedValue({
      response: {
        data: { message: 'Ya existe un producto con ese nombre.' },
      },
    });

    await renderScreen();
    await abrirNuevoProducto();

    await llenarDatosProducto({
      nombre: 'Producto duplicado',
      precio: '5000',
    });

    await guardarProducto();

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Ya existe un producto con ese nombre.',
    );

    expect(client.put).not.toHaveBeenCalled();
  });

  test('solicita confirmación antes de desactivar un producto', async () => {
    await renderScreen();
    await pulsarAccionProducto('Arepa de queso', 1);

    expect(alertSpy).toHaveBeenCalledWith(
      'Desactivar',
      expect.stringContaining('Arepa de queso'),
      expect.any(Array),
    );

    expect(client.delete).not.toHaveBeenCalled();
  });

  test('desactiva el producto al confirmar la acción', async () => {
    await renderScreen();
    await pulsarAccionProducto('Arepa de queso', 1);

    const acciones = alertSpy.mock.calls.find(
      llamada => llamada[0] === 'Desactivar',
    )[2];

    await ReactTestRenderer.act(async () => {
      await acciones[1].onPress();
      await flushPromises();
    });

    expect(client.delete).toHaveBeenCalledWith('/productos/1');
  });
  const textoPlano = nodo => {
    const hijos = nodo?.props?.children;

    if (Array.isArray(hijos)) {
      return hijos.map(hijo => {
        if (typeof hijo === 'string' || typeof hijo === 'number') {
          return String(hijo);
        }
        return hijo?.props ? textoPlano(hijo) : '';
      }).join('');
    }

    if (typeof hijos === 'string' || typeof hijos === 'number') {
      return String(hijos);
    }

    return hijos?.props ? textoPlano(hijos) : '';
  };

  const pulsarServicio = async etiqueta => {
    const boton = screen.root
      .findAllByType(TouchableOpacity)
      .find(item =>
        item.findAllByType(Text).some(texto =>
          textoPlano(texto).includes(etiqueta),
        ),
      );

    if (!boton) {
      throw new Error(`No se encontro el servicio ${etiqueta}.`);
    }

    await ReactTestRenderer.act(async () => {
      boton.props.onPress();
      await flushPromises();
    });
  };

  const seleccionarFotografia = () =>
    pulsarBoton(texto => texto.toLowerCase().includes('fotograf'));

  test('permite cancelar la seleccion de fotografia sin alterar el formulario', async () => {
    launchImageLibrary.mockResolvedValue({ didCancel: true });

    await renderScreen();
    await abrirNuevoProducto();
    await seleccionarFotografia();

    expect(launchImageLibrary).toHaveBeenCalledWith({
      mediaType: 'photo',
      selectionLimit: 1,
      quality: 0.8,
    });

    expect(screen.root.findAllByType(Image)).toHaveLength(0);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  test.each([
    [
      'muestra el mensaje recibido de la galeria',
      { errorCode: 'permission', errorMessage: 'Permiso denegado' },
      'Permiso denegado',
    ],
    [
      'usa un mensaje alternativo cuando la galeria no informa el error',
      { errorCode: 'permission' },
      'No se pudo seleccionar la imagen.',
    ],
  ])('%s', async (caso, resultado, mensaje) => {
    launchImageLibrary.mockResolvedValue(resultado);

    await renderScreen();
    await abrirNuevoProducto();
    await seleccionarFotografia();

    expect(alertSpy).toHaveBeenCalledWith('Error', mensaje);
    expect(screen.root.findAllByType(Image)).toHaveLength(0);
  });

  test('maneja una seleccion sin URI disponible', async () => {
    launchImageLibrary.mockResolvedValue({
      assets: [{ type: 'image/jpeg' }],
    });

    await renderScreen();
    await abrirNuevoProducto();
    await seleccionarFotografia();

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No se pudo obtener la imagen seleccionada.',
    );
    expect(screen.root.findAllByType(Image)).toHaveLength(0);
  });

  test('rechaza fotografias que superan cinco megabytes', async () => {
    launchImageLibrary.mockResolvedValue({
      assets: [{
        uri: 'file:///producto.jpg',
        type: 'image/jpeg',
        fileSize: 6 * 1024 * 1024,
      }],
    });

    await renderScreen();
    await abrirNuevoProducto();
    await seleccionarFotografia();

    expect(alertSpy).toHaveBeenCalledWith(
      'Imagen demasiado grande',
      expect.stringContaining('5 MB'),
    );
    expect(screen.root.findAllByType(Image)).toHaveLength(0);
  });

  test('muestra un error si la galeria lanza una excepcion', async () => {
    launchImageLibrary.mockRejectedValue(new Error('Galeria no disponible'));

    await renderScreen();
    await abrirNuevoProducto();
    await seleccionarFotografia();

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      expect.stringContaining('No se pudo abrir'),
    );
  });

  test('muestra la fotografia seleccionada y la permite cambiar', async () => {
    launchImageLibrary.mockResolvedValue({
      assets: [{
        uri: 'file:///productos/arepa.png',
        type: 'image/png',
        fileName: 'arepa.png',
        fileSize: 1024,
      }],
    });

    await renderScreen();
    await abrirNuevoProducto();
    await seleccionarFotografia();

    const imagen = screen.root.findByType(Image);

    expect(imagen.props.source).toEqual({
      uri: 'file:///productos/arepa.png',
    });

    expect(
      screen.root.findAllByType(Text).some(texto =>
        textoPlano(texto).includes('Cambiar'),
      ),
    ).toBe(true);
  });

  test('guarda producto y receta antes de subir una fotografia valida', async () => {
    launchImageLibrary.mockResolvedValue({
      assets: [{
        uri: 'file:///productos/nuevo.png',
        type: 'image/png',
        fileSize: 1024,
      }],
    });

    await renderScreen();
    await abrirNuevoProducto();
    await seleccionarFotografia();

    await llenarDatosProducto({
      nombre: 'Producto con fotografia',
      precio: '8500',
    });

    await guardarProducto();

    expect(client.post).toHaveBeenNthCalledWith(
      1,
      '/productos',
      expect.objectContaining({
        nombre: 'Producto con fotografia',
        precio_venta: 8500,
      }),
    );

    const llamadaImagen = client.post.mock.calls.find(
      llamada => llamada[0] === '/productos/99/imagen',
    );

    expect(llamadaImagen).toBeDefined();
    expect(typeof llamadaImagen[1].append).toBe('function');
    expect(llamadaImagen[2]).toEqual({
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    expect(client.put).toHaveBeenCalledWith(
      '/productos/99/receta',
      { insumos: [] },
    );
  });

  test('informa cuando el formato de fotografia no esta permitido sin perder el producto guardado', async () => {
    launchImageLibrary.mockResolvedValue({
      assets: [{
        uri: 'file:///productos/animacion.gif',
        type: 'image/gif',
        fileName: 'animacion.gif',
        fileSize: 1024,
      }],
    });

    await renderScreen();
    await abrirNuevoProducto();
    await seleccionarFotografia();

    await llenarDatosProducto({
      nombre: 'Producto sin fotografia',
      precio: '6000',
    });

    await guardarProducto();

    expect(client.post).toHaveBeenCalledTimes(1);
    expect(client.post).toHaveBeenCalledWith(
      '/productos',
      expect.objectContaining({
        nombre: 'Producto sin fotografia',
      }),
    );

    const alerta = alertSpy.mock.calls.find(
      llamada => llamada[0] === 'Producto guardado',
    );

    expect(alerta).toBeDefined();
    expect(alerta[1]).toContain('JPG, PNG o WEBP');
  });

  test('informa el error de subida de fotografia sin repetir la creacion del producto', async () => {
    launchImageLibrary.mockResolvedValue({
      assets: [{
        uri: 'file:///productos/arepa.jpg',
        type: 'image/jpeg',
        fileName: 'arepa.jpg',
        fileSize: 1024,
      }],
    });

    client.post.mockImplementation(async url => {
      if (url === '/productos/99/imagen') {
        throw {
          response: {
            data: { message: 'Servidor de imagenes no disponible' },
          },
        };
      }

      return { data: { data: { id: 99 } } };
    });

    await renderScreen();
    await abrirNuevoProducto();
    await seleccionarFotografia();

    await llenarDatosProducto({
      nombre: 'Producto con error de imagen',
      precio: '7000',
    });

    await guardarProducto();

    expect(
      client.post.mock.calls.filter(
        llamada => llamada[0] === '/productos',
      ),
    ).toHaveLength(1);

    expect(
      client.post.mock.calls.some(
        llamada => llamada[0] === '/productos/99/imagen',
      ),
    ).toBe(true);

    const alerta = alertSpy.mock.calls.find(
      llamada => llamada[0] === 'Producto guardado',
    );

    expect(alerta).toBeDefined();
    expect(alerta[1]).toContain('Servidor de imagenes no disponible');
  });

  test('activa y desactiva los servicios publicos de forma independiente', async () => {
    await renderScreen();
    await abrirNuevoProducto();

    await pulsarServicio('Energ');
    await pulsarServicio('Agua');
    await pulsarServicio('Gas');
    await pulsarServicio('Energ');

    await llenarDatosProducto({
      nombre: 'Producto con servicios',
      precio: '9500',
    });

    await guardarProducto();

    expect(client.post).toHaveBeenCalledWith(
      '/productos',
      expect.objectContaining({
        nombre: 'Producto con servicios',
        usa_energia: false,
        usa_agua: true,
        usa_gas: true,
      }),
    );
  });

  test('muestra la previsualizacion de imagen, servicios y receta del producto', async () => {
    const producto = {
      ...PRODUCTOS[0],
      imagen_url: '/uploads/arepa.jpg',
      usa_agua: true,
      usa_gas: true,
      recetas: [{
        insumos_id: 11,
        cantidad: 0.5,
        insumos: {
          nombre: 'Harina de maiz',
          unidad_medida: 'kg',
        },
      }],
    };

    client.get.mockImplementation(async url => {
      if (url === '/productos') {
        return { data: { data: [producto] } };
      }
      if (url === '/insumos') {
        return { data: { data: INSUMOS } };
      }
      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();

    expect(screen.root.findByType(Image).props.source).toEqual({
      uri: 'http://10.0.2.2:3000/uploads/arepa.jpg',
    });

    const textos = screen.root.findAllByType(Text).map(textoPlano).join(' ');

    expect(textos).toContain('Agua');
    expect(textos).toContain('Gas');
    expect(textos).toContain('Harina de maiz');
  });

  test('permite eliminar un ingrediente existente y guardar una receta vacia', async () => {
    const producto = {
      ...PRODUCTOS[0],
      recetas: [{
        insumos_id: 11,
        cantidad: 0.25,
        insumos: {
          nombre: 'Harina de maiz',
          unidad_medida: 'kg',
        },
      }],
    };

    client.get.mockImplementation(async url => {
      if (url === '/productos') {
        return { data: { data: [producto] } };
      }
      if (url === '/insumos') {
        return { data: { data: INSUMOS } };
      }
      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();
    await pulsarAccionProducto('Arepa de queso');

    const cantidad = buscarInput(campo => campo.props.value === '0.25');
    expect(cantidad).toBeDefined();

    let fila = cantidad.parent;

    while (
      fila &&
      fila.findAllByType(TouchableOpacity).length === 0
    ) {
      fila = fila.parent;
    }

    expect(fila).toBeDefined();

    const quitar = fila.findByType(TouchableOpacity);

    await ReactTestRenderer.act(async () => {
      quitar.props.onPress();
      await flushPromises();
    });

    expect(
      buscarInput(campo => campo.props.value === '0.25'),
    ).toBeUndefined();

    await guardarProducto();

    expect(client.put).toHaveBeenNthCalledWith(
      2,
      '/productos/1/receta',
      { insumos: [] },
    );
  });

  test('evita duplicar un insumo ante dos selecciones consecutivas', async () => {
    await renderScreen();
    await abrirNuevoProducto();
    await pulsarBoton(texto => texto === '+ Agregar');

    const lista = screen.root
      .findAllByType(FlatList)
      .find(flatList =>
        flatList.props.data?.some(item => item.id === 11),
      );

    const fila = lista.props.renderItem({ item: INSUMOS[0] });

    await ReactTestRenderer.act(async () => {
      fila.props.onPress();
      fila.props.onPress();
      await flushPromises();
    });

    expect(alertSpy).toHaveBeenCalledWith(
      '',
      expect.stringContaining('Este insumo ya'),
    );
  });

  test('muestra el error cuando el servidor rechaza la desactivacion', async () => {
    client.delete.mockRejectedValue({
      response: {
        data: { message: 'No se pudo desactivar el producto.' },
      },
    });

    await renderScreen();
    await pulsarAccionProducto('Arepa de queso', 1);

    const acciones = alertSpy.mock.calls.find(
      llamada => llamada[0] === 'Desactivar',
    )[2];

    await ReactTestRenderer.act(async () => {
      await acciones[1].onPress();
      await flushPromises();
    });

    expect(client.delete).toHaveBeenCalledWith('/productos/1');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No se pudo desactivar el producto.',
    );
  });

  test('cierra el selector de insumos mediante la solicitud del modal', async () => {
    await renderScreen();
    await abrirNuevoProducto();
    await pulsarBoton(texto => texto === '+ Agregar');

    const modales = screen.root.findAllByType(require('react-native').Modal);
    expect(modales).toHaveLength(2);
    expect(modales[1].props.visible).toBe(true);

    await ReactTestRenderer.act(async () => {
      modales[1].props.onRequestClose();
      await flushPromises();
    });

    expect(
      screen.root.findAllByType(require('react-native').Modal)[1].props.visible,
    ).toBe(false);
  });
});