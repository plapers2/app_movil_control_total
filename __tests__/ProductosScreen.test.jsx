import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  Alert,
  FlatList,
  Text,
  TextInput,
  TouchableOpacity,
} from 'react-native';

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
});