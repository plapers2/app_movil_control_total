import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  Alert,
  FlatList,
  Text,
  TextInput,
  TouchableOpacity,
  View,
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

jest.mock('../src/components/FiltroPeriodo', () => () => null);

jest.mock('../src/components/BotonVerMas', () => () => null);

jest.mock('../src/components/KeyboardView', () => {
  const React = require('react');
  const { View } = require('react-native');

  return ({ children }) => React.createElement(View, null, children);
});

jest.mock('../src/components/ModalAnular', () => {
  const React = require('react');
  const { View, Text, TextInput, TouchableOpacity } = require('react-native');

  return ({
    visible,
    titulo,
    motivo,
    onChangeMotivo,
    onConfirmar,
    onCerrar,
    textoBoton,
  }) =>
    visible
      ? React.createElement(
          View,
          { testID: 'mock-modal-anular' },
          React.createElement(Text, null, titulo),
          React.createElement(TextInput, {
            testID: 'motivo-anulacion',
            value: motivo,
            onChangeText: onChangeMotivo,
          }),
          React.createElement(
            TouchableOpacity,
            { testID: 'confirmar-anulacion', onPress: onConfirmar },
            React.createElement(Text, null, textoBoton),
          ),
          React.createElement(
            TouchableOpacity,
            { testID: 'cerrar-modal-anular', onPress: onCerrar },
            React.createElement(Text, null, 'Cancelar'),
          ),
        )
      : null;
});

jest.mock('../src/utils/errores', () => ({
  avisarError: jest.fn(),
}));

jest.mock('../src/utils/date', () => ({
  getFechaHoyLocal: jest.fn(() => '2026-11-28'),
  fmtFecha: jest.fn(() => '28/11/2026'),
}));

jest.mock('../src/utils/query', () => ({
  paramsFecha: jest.fn(() => new URLSearchParams('periodo=dia')),
}));

import client from '../src/api/client';
import { getRol } from '../src/store/authStore';
import { avisarError } from '../src/utils/errores';
import ProduccionScreen from '../src/screens/ProduccionScreen';

const PRODUCTOS = [
  {
    id: 10,
    nombre: 'Arepa',
    activo: true,
    recetas: [
      {
        insumos_id: 5,
        cantidad: 0.2,
        insumos: {
          nombre: 'Harina',
          unidad_medida: 'kg',
          stock_actual: 10,
        },
      },
    ],
  },
  {
    id: 11,
    nombre: 'Producto empacado',
    activo: true,
    recetas: [],
  },
  {
    id: 12,
    nombre: 'Producto inactivo',
    activo: false,
    recetas: [],
  },
];

const LOTES = [
  {
    id: 1,
    fecha: '2026-11-28',
    notas: 'Lote de prueba',
    costo_total: 14000,
    lotes_produccion_items: [
      {
        id: 21,
        productos_id: 10,
        cantidad: 5,
        productos: { nombre: 'Arepa' },
      },
    ],
  },
];

const DETALLE_LOTE = {
  ...LOTES[0],
  movimientos_insumos: [
    {
      id: 31,
      tipo: 'salida',
      anulado: false,
      insumos_id: 5,
      cantidad: 0.6,
      insumos: {
        nombre: 'Harina',
        unidad_medida: 'kg',
        stock_actual: 10,
      },
    },
    {
      id: 32,
      tipo: 'salida',
      anulado: true,
      insumos_id: 5,
      cantidad: 0.3,
      insumos: {
        nombre: 'Harina',
        unidad_medida: 'kg',
        stock_actual: 10,
      },
    },
    {
      id: 33,
      tipo: 'ingreso',
      anulado: false,
      insumos_id: 5,
      cantidad: 2,
      insumos: {
        nombre: 'Harina',
        unidad_medida: 'kg',
        stock_actual: 10,
      },
    },
  ],
};

const flushPromises = async () => {
  for (let i = 0; i < 12; i += 1) {
    await Promise.resolve();
  }
};

describe('ProduccionScreen', () => {
  let screen;
  let alertSpy;

  beforeEach(() => {
    jest.clearAllMocks();

    getRol.mockResolvedValue('admin');

    client.get.mockImplementation(async url => {
      if (url.startsWith('/produccion?')) {
        return {
          data: {
            data: LOTES,
            meta: { pages: 1 },
          },
        };
      }

      if (url === '/productos') {
        return { data: { data: PRODUCTOS } };
      }

      if (url === '/produccion/1') {
        return { data: { data: DETALLE_LOTE } };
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
      screen = ReactTestRenderer.create(<ProduccionScreen />);
      await flushPromises();
    });

    return screen;
  };

  const textoCompleto = nodo => {
    const hijos = nodo?.props?.children;

    if (Array.isArray(hijos)) {
      return hijos
        .map(hijo => {
          if (
            typeof hijo === 'string' ||
            typeof hijo === 'number'
          ) {
            return String(hijo);
          }

          return hijo?.props ? textoCompleto(hijo) : '';
        })
        .join('');
    }

    if (typeof hijos === 'string' || typeof hijos === 'number') {
      return String(hijos);
    }

    return hijos?.props ? textoCompleto(hijos) : '';
  };

  const buscarBoton = predicate =>
    screen.root.findAllByType(TouchableOpacity).find(boton =>
      boton.findAllByType(Text).some(texto =>
        predicate(textoCompleto(texto)),
      ),
    );

  const pulsarBoton = async predicate => {
    const boton = buscarBoton(predicate);

    if (!boton || typeof boton.props.onPress !== 'function') {
      throw new Error('No se encontro el boton esperado en ProduccionScreen.');
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  const buscarInput = predicate =>
    screen.root.findAllByType(TextInput).find(predicate);

  const cambiarCampo = async (input, valor) => {
    if (!input || typeof input.props.onChangeText !== 'function') {
      throw new Error('No se encontro el campo esperado.');
    }

    await ReactTestRenderer.act(async () => {
      input.props.onChangeText(valor);
      await flushPromises();
    });
  };

  const abrirNuevoLote = () =>
    pulsarBoton(texto => texto.includes('+ Lote'));

  const seleccionarProducto = async nombre => {
    const boton = screen.root
      .findAllByType(TouchableOpacity)
      .find(item =>
        item.findAllByType(TouchableOpacity).length === 1 &&
        item.findAllByType(Text).some(
          texto => textoCompleto(texto) === nombre,
        ),
      );

    if (!boton || typeof boton.props.onPress !== 'function') {
      throw new Error(`No se encontro el producto ${nombre}.`);
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  const abrirFormularioProducto = async nombre => {
    await abrirNuevoLote();
    await seleccionarProducto(nombre);
  };

  const buscarTarjetaLote = id =>
    screen.root.findAllByType(TouchableOpacity).find(boton =>
      boton.findAllByType(Text).some(
        texto => textoCompleto(texto).includes(`Lote #${id}`),
      ) &&
      boton.findAllByType(TouchableOpacity).length >= 3,
    );

  const pulsarAccionLote = async (id, accion) => {
    const tarjeta = buscarTarjetaLote(id);

    if (!tarjeta) {
      throw new Error(`No se encontro la tarjeta del lote ${id}.`);
    }

    const acciones = tarjeta
      .findAllByType(TouchableOpacity)
      .filter(boton => boton !== tarjeta);

    const boton = acciones[accion === 'editar' ? 0 : 1];

    if (!boton || typeof boton.props.onPress !== 'function') {
      throw new Error(`No se encontro la accion ${accion} del lote ${id}.`);
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  test('carga los lotes, productos y rol del usuario', async () => {
    await renderScreen();

    expect(
      client.get.mock.calls.some(([url]) => url.startsWith('/produccion?')),
    ).toBe(true);
    expect(client.get).toHaveBeenCalledWith('/productos');
    expect(getRol).toHaveBeenCalled();

    expect(
      screen.root.findAllByType(Text).some(
        texto => textoCompleto(texto).startsWith('Producci'),
      ),
    ).toBe(true);

    expect(
      screen.root.findAllByType(Text).some(
        texto => textoCompleto(texto).includes('Lote #1'),
      ),
    ).toBe(true);

    expect(
      screen.root.findAllByType(Text).some(
        texto => textoCompleto(texto).includes('Lote de prueba'),
      ),
    ).toBe(true);
  });

  test('notifica el error cuando falla la carga de los lotes', async () => {
    const error = new Error('Error de prueba al cargar produccion');

    client.get.mockImplementation(async url => {
      if (url.startsWith('/produccion?')) throw error;
      if (url === '/productos') {
        return { data: { data: PRODUCTOS } };
      }
      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();

    expect(avisarError).toHaveBeenCalledWith(
      error,
      'No se pudo cargar la producci\u00F3n.',
    );
  });

  test('abre el formulario y muestra unicamente productos activos', async () => {
    await renderScreen();
    await abrirNuevoLote();

    const listas = screen.root.findAllByType(FlatList);
    const listaProductos = listas.find(lista =>
      lista.props.data.some(item => item.id === 10) &&
      !lista.props.data.some(item => item.id === '__todos__') &&
      lista.props.data.every(item => item.activo),
    );

    expect(listaProductos).toBeDefined();
    expect(listaProductos.props.data.map(item => item.nombre)).toEqual([
      'Arepa',
      'Producto empacado',
    ]);
    expect(
      listaProductos.props.data.some(item => item.id === 12),
    ).toBe(false);
  });

  test('recalcula los insumos segun las unidades y registra un lote con receta', async () => {
    await renderScreen();
    await abrirFormularioProducto('Arepa');

    const inputCantidad = buscarInput(
      input => input.props.placeholder === 'Ej: 50',
    );

    await cambiarCampo(inputCantidad, '3');

    const inputInsumo = buscarInput(
      input => input.props.value === '0.6000000000000001' ||
        input.props.value === '0.6',
    );

    expect(inputInsumo).toBeDefined();

    const inputNotas = buscarInput(input => input.props.multiline === true);
    await cambiarCampo(inputNotas, 'Produccion de prueba');

    await pulsarBoton(texto => texto.includes('Registrar lote'));

    expect(client.post).toHaveBeenCalledWith('/produccion', {
      fecha: '2026-11-28',
      notas: 'Produccion de prueba',
      items: [
        {
          productos_id: 10,
          cantidad: 3,
          costo_total: undefined,
        },
      ],
      insumos_reales: [
        {
          insumos_id: 5,
          cantidad: 0.6,
        },
      ],
    });
  });

  test('impide registrar un lote cuando el stock de insumos es insuficiente', async () => {
    const productosConStockBajo = [
      {
        ...PRODUCTOS[0],
        recetas: [
          {
            ...PRODUCTOS[0].recetas[0],
            insumos: {
              ...PRODUCTOS[0].recetas[0].insumos,
              stock_actual: 0.1,
            },
          },
        ],
      },
    ];

    client.get.mockImplementation(async url => {
      if (url.startsWith('/produccion?')) {
        return {
          data: {
            data: LOTES,
            meta: { pages: 1 },
          },
        };
      }
      if (url === '/productos') {
        return { data: { data: productosConStockBajo } };
      }
      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();
    await abrirFormularioProducto('Arepa');
    await pulsarBoton(texto => texto.includes('Registrar lote'));

    expect(alertSpy).toHaveBeenCalledWith(
      'Insumos insuficientes',
      expect.stringContaining('Harina'),
    );
    expect(client.post).not.toHaveBeenCalled();
  });

  test('valida que la cantidad producida sea un entero mayor a cero', async () => {
    await renderScreen();
    await abrirFormularioProducto('Producto empacado');

    const inputCantidad = buscarInput(
      input => input.props.placeholder === 'Ej: 50',
    );
    const inputCosto = buscarInput(
      input => input.props.placeholder === 'Ej: 70000',
    );

    await cambiarCampo(inputCantidad, '1.5');
    await cambiarCampo(inputCosto, '5000');
    await pulsarBoton(texto => texto.includes('Registrar lote'));

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'La cantidad de unidades debe ser un entero mayor a 0.',
    );
    expect(client.post).not.toHaveBeenCalled();
  });

  test('exige un costo total positivo para productos sin receta', async () => {
    await renderScreen();
    await abrirFormularioProducto('Producto empacado');

    await pulsarBoton(texto => texto.includes('Registrar lote'));

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Ingresa cu\u00E1nto pagaste en total por este lote.',
    );
    expect(client.post).not.toHaveBeenCalled();
  });

  test('registra un producto sin receta usando el costo manual del lote', async () => {
    await renderScreen();
    await abrirFormularioProducto('Producto empacado');

    const inputCantidad = buscarInput(
      input => input.props.placeholder === 'Ej: 50',
    );
    const inputCosto = buscarInput(
      input => input.props.placeholder === 'Ej: 70000',
    );
    const inputNotas = buscarInput(input => input.props.multiline === true);

    await cambiarCampo(inputCantidad, '10');
    await cambiarCampo(inputCosto, '70000');
    await cambiarCampo(inputNotas, 'Compra de producto terminado');
    await pulsarBoton(texto => texto.includes('Registrar lote'));

    expect(client.post).toHaveBeenCalledWith('/produccion', {
      fecha: '2026-11-28',
      notas: 'Compra de producto terminado',
      items: [
        {
          productos_id: 11,
          cantidad: 10,
          costo_total: 70000,
        },
      ],
    });
  });

  test('consulta el detalle del lote y separa movimientos vigentes de anulados', async () => {
    await renderScreen();

    await pulsarBoton(texto => texto.includes('Lote #1'));

    expect(client.get).toHaveBeenCalledWith('/produccion/1');

    expect(
      screen.root.findAllByType(Text).some(
        texto => textoCompleto(texto).includes('Insumos utilizados actualmente'),
      ),
    ).toBe(true);

    expect(
      screen.root.findAllByType(Text).some(
        texto => textoCompleto(texto).includes('Historial de consumos'),
      ),
    ).toBe(true);

    expect(
      screen.root.findAllByType(Text).some(
        texto => textoCompleto(texto).includes('Movimiento anulado'),
      ),
    ).toBe(true);
  });

  test('notifica el error cuando no puede consultar el detalle del lote', async () => {
    const error = new Error('Error al consultar el lote');

    client.get.mockImplementation(async url => {
      if (url.startsWith('/produccion?')) {
        return {
          data: {
            data: LOTES,
            meta: { pages: 1 },
          },
        };
      }
      if (url === '/productos') {
        return { data: { data: PRODUCTOS } };
      }
      if (url === '/produccion/1') throw error;
      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();
    await pulsarBoton(texto => texto.includes('Lote #1'));

    expect(avisarError).toHaveBeenCalledWith(
      error,
      'No se pudo cargar el detalle.',
    );
  });

  test('edita un lote con receta y envia los consumos actuales calculados', async () => {
    await renderScreen();
    await pulsarAccionLote(1, 'editar');

    expect(client.get).toHaveBeenCalledWith('/produccion/1');

    expect(
      screen.root.findAllByType(Text).some(
        texto => textoCompleto(texto).includes('Editar lote #1'),
      ),
    ).toBe(true);

    const inputCantidad = buscarInput(input => input.props.value === '5');
    await cambiarCampo(inputCantidad, '6');

    const inputNotas = buscarInput(input => input.props.multiline === true);
    await cambiarCampo(inputNotas, 'Lote corregido');

    await pulsarBoton(texto => texto.includes('Guardar cambios'));

    expect(client.put).toHaveBeenCalledWith('/produccion/1', {
      notas: 'Lote corregido',
      items: [
        {
          productos_id: 10,
          cantidad: 6,
        },
      ],
      insumos_reales: [
        {
          insumos_id: 5,
          cantidad: 1.2,
        },
      ],
    });
  });

  test('exige un motivo y anula el lote con la informacion indicada', async () => {
    await renderScreen();
    await pulsarAccionLote(1, 'anular');

    expect(
      screen.root.findAll(
        node => node.props?.testID === 'mock-modal-anular',
      ).length,
    ).toBeGreaterThan(0);

    const confirmar = screen.root.findAll(
      node => node.props?.testID === 'confirmar-anulacion',
    )[0];

    await ReactTestRenderer.act(async () => {
      await confirmar.props.onPress();
      await flushPromises();
    });

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Debes indicar un motivo.',
    );
    expect(client.delete).not.toHaveBeenCalled();

    const inputMotivo = screen.root.findAllByProps({ testID: 'motivo-anulacion' })[0];

    await cambiarCampo(inputMotivo, 'Registro duplicado');

    await ReactTestRenderer.act(async () => {
      await confirmar.props.onPress();
      await flushPromises();
    });

    expect(client.delete).toHaveBeenCalledWith('/produccion/1', {
      data: { motivo: 'Registro duplicado' },
    });
  });

  test.each([
    ['una cantidad negativa', '-0.1', 'Las cantidades de insumos deben ser cero o positivas y admitir máximo tres decimales.'],
    ['más de tres decimales', '0.1234', 'Las cantidades de insumos deben ser cero o positivas y admitir máximo tres decimales.'],
    ['todos los consumos en cero', '0', 'Debes registrar al menos un insumo con una cantidad mayor a cero.'],
  ])('impide editar un lote con %s', async (_caso, cantidad, mensaje) => {
    await renderScreen();
    await pulsarAccionLote(1, 'editar');

    const inputInsumo = buscarInput(input => input.props.value === '0.6');
    expect(inputInsumo).toBeDefined();

    await cambiarCampo(inputInsumo, cantidad);
    await pulsarBoton(texto => texto.includes('Guardar cambios'));

    expect(alertSpy).toHaveBeenCalledWith('Error', mensaje);
    expect(client.put).not.toHaveBeenCalled();
  });

  test('valida y guarda la edicion de un lote sin receta con costo manual', async () => {
    const loteSinReceta = {
      ...DETALLE_LOTE,
      costo_total: 0,
      lotes_produccion_items: [
        {
          ...DETALLE_LOTE.lotes_produccion_items[0],
          productos_id: 11,
          cantidad: 4,
          costo_unitario: 0,
          productos: { id: 11, nombre: 'Producto empacado' },
        },
      ],
      movimientos_insumos: [],
    };

    client.get.mockImplementation(url => {
      if (url === '/produccion?periodo=dia&page=1&limit=10') {
        return Promise.resolve({ data: { data: LOTES, meta: { totalPages: 1 } } });
      }
      if (url === '/productos') {
        return Promise.resolve({ data: { data: PRODUCTOS } });
      }
      if (url === '/produccion/1') {
        return Promise.resolve({ data: { data: loteSinReceta } });
      }
      return Promise.resolve({ data: { data: [] } });
    });

    await renderScreen();
    await pulsarAccionLote(1, 'editar');

    const costoInput = buscarInput(input => input.props.placeholder === 'Ej: 70000');
    expect(costoInput).toBeDefined();

    await pulsarBoton(texto => texto.includes('Guardar cambios'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Ingresa cuánto pagaste en total por este lote.',
    );
    expect(client.put).not.toHaveBeenCalled();

    await cambiarCampo(costoInput, '45000');
    const notasInput = buscarInput(input => input.props.multiline === true);
    await cambiarCampo(notasInput, 'Costo actualizado');

    await pulsarBoton(texto => texto.includes('Guardar cambios'));

    expect(client.put).toHaveBeenCalledWith('/produccion/1', {
      notas: 'Costo actualizado',
      items: [
        {
          productos_id: 11,
          cantidad: 4,
          costo_total: 45000,
        },
      ],
    });
  });

  test('muestra el error del servidor cuando falla la edicion de un lote', async () => {
    client.put.mockRejectedValue({
      response: { data: { message: 'No se pudo actualizar el lote.' } },
    });

    await renderScreen();
    await pulsarAccionLote(1, 'editar');
    await pulsarBoton(texto => texto.includes('Guardar cambios'));

    expect(client.put).toHaveBeenCalledWith('/produccion/1', expect.any(Object));
    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No se pudo actualizar el lote.',
    );
  });

  test('muestra el error del servidor cuando falla la anulacion de un lote', async () => {
    client.delete.mockRejectedValue({
      response: { data: { message: 'No se pudo anular el lote.' } },
    });

    await renderScreen();
    await pulsarAccionLote(1, 'anular');

    const inputMotivo = screen.root.findAllByProps({ testID: 'motivo-anulacion' })[0];
    const confirmar = screen.root.findAllByProps({ testID: 'confirmar-anulacion' })[0];

    await cambiarCampo(inputMotivo, 'Registro duplicado');

    await ReactTestRenderer.act(async () => {
      await confirmar.props.onPress();
      await flushPromises();
    });

    expect(client.delete).toHaveBeenCalledWith('/produccion/1', {
      data: { motivo: 'Registro duplicado' },
    });
    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No se pudo anular el lote.',
    );
  });
});
