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

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: callback => {
    const React = require('react');
    React.useEffect(callback, [callback]);
  },
}));

jest.mock('../src/components/FormScroll', () => {
  const React = require('react');
  const { View } = require('react-native');

  return ({ children }) => React.createElement(View, null, children);
});

jest.mock('../src/utils/errores', () => ({
  avisarError: jest.fn(),
}));

import client from '../src/api/client';
import { avisarError } from '../src/utils/errores';
import InsumosScreen from '../src/screens/InsumosScreen';

const INSUMOS = [
  {
    id: 1,
    nombre: 'Harina de maiz',
    unidad_medida: 'kg',
    stock_actual: 5,
    stock_minimo: 2,
    precio_unidad: 3500,
    activo: true,
    stock_base: null,
    estado_costo: 'verificado',
  },
  {
    id: 2,
    nombre: 'Queso',
    unidad_medida: 'kg',
    stock_actual: 1,
    stock_minimo: 3,
    precio_unidad: 9000,
    activo: true,
    stock_base: null,
    estado_costo: 'verificado',
  },
  {
    id: 3,
    nombre: 'Insumo inactivo',
    unidad_medida: 'unidad',
    stock_actual: 0,
    stock_minimo: 0,
    precio_unidad: 1000,
    activo: false,
    stock_base: null,
    estado_costo: 'verificado',
  },
];

const flushPromises = async () => {
  for (let i = 0; i < 12; i += 1) {
    await Promise.resolve();
  }
};

describe('InsumosScreen', () => {
  let screen;
  let alertSpy;

  beforeEach(() => {
    jest.clearAllMocks();

    client.get.mockImplementation(async url => {
      if (url === '/insumos') {
        return { data: { data: INSUMOS } };
      }

      throw new Error(`GET no esperado: ${url}`);
    });

    client.post.mockResolvedValue({ data: { data: {} } });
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
      screen = ReactTestRenderer.create(<InsumosScreen />);
      await flushPromises();
    });

    return screen;
  };

  const buscarBoton = predicate => {
    const texto = screen.root.findAllByType(Text).find(item => {
      const contenido = item.props.children;
      return typeof contenido === 'string' && predicate(contenido);
    });

    if (!texto) return null;

    let nodo = texto;

    while (nodo && nodo.type !== TouchableOpacity) {
      nodo = nodo.parent;
    }

    return nodo || null;
  };

  const pulsarBoton = async predicate => {
    const boton = buscarBoton(predicate);

    if (!boton || typeof boton.props.onPress !== 'function') {
      throw new Error('No se encontrÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³ el botÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³n esperado en InsumosScreen.');
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  const buscarInput = predicate =>
    screen.root.findAllByType(TextInput).find(predicate);

  const abrirNuevoInsumo = () =>
    pulsarBoton(texto => texto.includes('Nuevo'));

  const abrirSelectorUnidad = () =>
    pulsarBoton(texto => texto.includes('Seleccionar unidad'));

  const seleccionarUnidad = async unidad => {
    const unidadVisible = screen.root.findAllByType(Text).some(
      item => item.props.children === unidad,
    );

    if (!unidadVisible) {
      await abrirSelectorUnidad();
      await pulsarBoton(texto => texto === unidad);
    }
  };

  const llenarFormulario = async ({
    nombre = 'Insumo de prueba',
    stock = '10',
    minimo = '2',
    precio = '4500',
  } = {}) => {
    const inputs = screen.root.findAllByType(TextInput);

    if (inputs.length !== 4) {
      throw new Error(
        `Se esperaban cuatro campos del formulario y se encontraron ${inputs.length}.`,
      );
    }

    await ReactTestRenderer.act(async () => {
      inputs[0].props.onChangeText(nombre);
      inputs[1].props.onChangeText(stock);
      inputs[2].props.onChangeText(minimo);
      inputs[3].props.onChangeText(precio);
    });
  };

  const buscarTarjeta = nombre => {
    const texto = screen.root.findAllByType(Text).find(
      item => item.props.children === nombre,
    );

    let nodo = texto;

    while (nodo && nodo.type !== TouchableOpacity) {
      nodo = nodo.parent;
    }

    return nodo || null;
  };
  const pulsarAccionInsumo = async (nombre, accion) => {
    const tarjeta = buscarTarjeta(nombre);

    if (!tarjeta) {
      throw new Error(`No se encontrÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³ la tarjeta del insumo ${nombre}.`);
    }

    const acciones = tarjeta
      .findAllByType(TouchableOpacity)
      .filter(boton => boton !== tarjeta);

    const boton = acciones[accion === 'editar' ? 0 : 1];

    if (!boton || typeof boton.props.onPress !== 'function') {
      throw new Error(`No se encontrÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³ la acciÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³n ${accion} de ${nombre}.`);
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  test('carga los insumos activos y muestra los indicadores de stock bajo', async () => {
    await renderScreen();

    expect(client.get).toHaveBeenCalledWith('/insumos');

    const lista = screen.root.findByType(FlatList);

    expect(lista.props.data.map(item => item.nombre)).toEqual([
      'Harina de maiz',
      'Queso',
    ]);

    expect(
      screen.root.findAllByType(Text).some(
        item => item.props.children === 'Insumo inactivo',
      ),
    ).toBe(false);

    expect(
      screen.root.findAllByType(Text).some(
        item =>
          typeof item.props.children === 'string' &&
          item.props.children.includes('Stock bajo'),
      ),
    ).toBe(true);
  });

  test('notifica el error cuando no se pueden cargar los insumos', async () => {
    const error = new Error('Error de prueba al cargar insumos');
    client.get.mockRejectedValue(error);

    await renderScreen();

    expect(avisarError).toHaveBeenCalledWith(
      error,
      'No se pudieron cargar los insumos.',
    );
  });

  test('crea un insumo con unidad y valores numÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â©ricos correctos', async () => {
    await renderScreen();
    await abrirNuevoInsumo();

    await llenarFormulario({
      nombre: '  AzÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Âºcar  ',
      stock: '15',
      minimo: '3',
      precio: '4200',
    });

    await seleccionarUnidad('Kilogramo (kg)');
    await pulsarBoton(texto => texto === 'Guardar');

    expect(client.post).toHaveBeenCalledWith('/insumos', {
      nombre: 'AzÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Âºcar',
      unidad_medida: 'kg',
      stock_actual: 15,
      stock_minimo: 3,
      precio_unidad: 4200,
    });
  });

  test('impide guardar un insumo sin nombre o unidad de medida', async () => {
    await renderScreen();
    await abrirNuevoInsumo();

    await llenarFormulario({
      nombre: ' ',
    });

    await pulsarBoton(texto => texto === 'Guardar');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Nombre y unidad son requeridos.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('rechaza valores negativos o no numÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â©ricos de stock y precio', async () => {
    await renderScreen();
    await abrirNuevoInsumo();

    await llenarFormulario({
      nombre: 'Harina de prueba',
      stock: '-1',
      minimo: '2',
      precio: '4500',
    });

    await seleccionarUnidad('Kilogramo (kg)');
    await pulsarBoton(texto => texto === 'Guardar');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Stock y precio deben ser n\u00FAmeros v\u00E1lidos, no negativos.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('edita un insumo y envÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â­a los datos actualizados', async () => {
    await renderScreen();
    await pulsarAccionInsumo('Harina de maiz', 'editar');

    expect(
      screen.root.findAllByType(Text).some(
        item => item.props.children === 'Editar insumo',
      ),
    ).toBe(true);

    await llenarFormulario({
      nombre: 'Harina actualizada',
      stock: '12',
      minimo: '4',
      precio: '3800',
    });

    await seleccionarUnidad('Kilogramo (kg)');
    await pulsarBoton(texto => texto === 'Guardar');

    expect(client.put).toHaveBeenCalledWith('/insumos/1', {
      nombre: 'Harina actualizada',
      unidad_medida: 'kg',
      stock_actual: 12,
      stock_minimo: 4,
      precio_unidad: 3800,
    });
  });

  test('consulta el detalle de un insumo y sus productos asociados', async () => {
    const detalle = {
      ...INSUMOS[0],
      recetas: [
        {
          id: 50,
          cantidad: 0.25,
          productos: { nombre: 'Arepa de queso' },
        },
      ],
    };

    client.get.mockImplementation(async url => {
      if (url === '/insumos') {
        return { data: { data: INSUMOS } };
      }

      if (url === '/insumos/1') {
        return { data: { data: detalle } };
      }

      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();

    const tarjeta = buscarTarjeta('Harina de maiz');
    expect(tarjeta).toBeDefined();

    await ReactTestRenderer.act(async () => {
      await tarjeta.props.onPress();
      await flushPromises();
    });

    expect(client.get).toHaveBeenCalledWith('/insumos/1');

    expect(
      screen.root.findAllByType(Text).some(
        item => item.props.children === 'Arepa de queso',
      ),
    ).toBe(true);
  });

  test('muestra un error si no se puede consultar el detalle', async () => {
    client.get.mockImplementation(async url => {
      if (url === '/insumos') {
        return { data: { data: INSUMOS } };
      }

      if (url === '/insumos/1') {
        throw new Error('Error al consultar detalle');
      }

      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();

    const tarjeta = buscarTarjeta('Harina de maiz');
    expect(tarjeta).toBeDefined();

    await ReactTestRenderer.act(async () => {
      await tarjeta.props.onPress();
      await flushPromises();
    });

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No se pudo cargar el detalle.',
    );
  });

  test('solicita confirmaciÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³n antes de desactivar un insumo', async () => {
    await renderScreen();
    await pulsarAccionInsumo('Harina de maiz', 'desactivar');

    expect(alertSpy).toHaveBeenCalledWith(
      'Desactivar',
      expect.stringContaining('Harina de maiz'),
      expect.any(Array),
    );

    expect(client.delete).not.toHaveBeenCalled();
  });

  test('desactiva un insumo al confirmar la acciÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³n', async () => {
    await renderScreen();
    await pulsarAccionInsumo('Harina de maiz', 'desactivar');

    const acciones = alertSpy.mock.calls.find(
      llamada => llamada[0] === 'Desactivar',
    )[2];

    await ReactTestRenderer.act(async () => {
      await acciones[1].onPress();
      await flushPromises();
    });

    expect(client.delete).toHaveBeenCalledWith('/insumos/1');
  });
});