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

jest.mock('../src/components/FiltroPeriodo', () => () => null);

jest.mock('../src/components/BotonVerMas', () => {
  const React = require('react');
  const { Text, TouchableOpacity } = require('react-native');

  return ({ onPress, loading, visible }) =>
    visible
      ? React.createElement(
          TouchableOpacity,
          { testID: 'boton-ver-mas', onPress, disabled: loading },
          React.createElement(
            Text,
            null,
            loading ? 'Cargando...' : 'Ver más',
          ),
        )
      : null;
});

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
    anulando,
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
            {
              testID: 'confirmar-anulacion',
              onPress: onConfirmar,
              disabled: anulando,
            },
            React.createElement(
              Text,
              null,
              anulando ? 'Anulando...' : textoBoton,
            ),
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

import client from '../src/api/client';
import { getRol } from '../src/store/authStore';
import { avisarError } from '../src/utils/errores';
import CajaScreen from '../src/screens/CajaScreen';

const MOVIMIENTOS = [
  {
    id: 1,
    tipo: 'gasto',
    categoria: 'otro',
    monto: 2000,
    descripcion: 'Compra de limpieza',
    fecha: '2026-11-28',
    ventas_id: null,
    clientes_id: null,
    compra_insumos: null,
  },
  {
    id: 2,
    tipo: 'ingreso',
    categoria: 'venta',
    monto: 15000,
    descripcion: 'Ingreso de prueba',
    fecha: '2026-11-28',
    ventas_id: 25,
    clientes_id: null,
    compra_insumos: null,
  },
];

const INSUMOS = [
  {
    id: 11,
    nombre: 'Harina de maíz',
    unidad_medida: 'kg',
    stock_actual: 5,
    precio_unidad: 3500,
    activo: true,
  },
  {
    id: 12,
    nombre: 'Queso',
    unidad_medida: 'kg',
    stock_actual: 3,
    precio_unidad: 9000,
    activo: true,
  },
  {
    id: 13,
    nombre: 'Insumo inactivo',
    unidad_medida: 'unidad',
    stock_actual: 0,
    precio_unidad: 1000,
    activo: false,
  },
];

const SERVICIOS = {
  servicios: [
    {
      servicio: 'energia',
      meses: [
        { mes: '2026-11', registrado: false },
        { mes: '2026-12', registrado: false },
      ],
    },
    {
      servicio: 'agua',
      meses: [{ mes: '2026-11', registrado: false }],
    },
    {
      servicio: 'gas',
      meses: [{ mes: '2026-11', registrado: false }],
    },
  ],
};

const RESUMEN = {
  ingresos: 15000,
  gastos: 2000,
  balance: 13000,
  balanceTotal: 25000,
};

const FONDO = {
  balance: 10000,
  recuperado: 8000,
  usado: 5000,
  financiado_fuera: 2000,
  estado_historico: 'pendiente',
};

const flushPromises = async () => {
  for (let i = 0; i < 12; i += 1) {
    await Promise.resolve();
  }
};

describe('CajaScreen', () => {
  let screen;
  let alertSpy;

  beforeEach(() => {
    jest.clearAllMocks();

    getRol.mockResolvedValue('admin');

    client.get.mockImplementation(async url => {
      if (url.startsWith('/caja?')) {
        return {
          data: {
            data: MOVIMIENTOS,
            meta: { pages: 1 },
          },
        };
      }

      if (url.startsWith('/caja/resumen?')) {
        return { data: { data: RESUMEN } };
      }

      if (url === '/caja/fondo-resumen') {
        return { data: { data: FONDO } };
      }

      if (url === '/insumos') {
        return { data: { data: INSUMOS } };
      }

      if (url === '/servicios-publicos') {
        return { data: { data: SERVICIOS } };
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
      screen = ReactTestRenderer.create(<CajaScreen />);
      await flushPromises();
    });

    return screen;
  };

  const buscarBoton = predicate =>
    screen.root
      .findAllByType(TouchableOpacity)
      .find(boton =>
        boton.findAllByType(Text).some(texto => {
          const contenido = texto.props.children;
          return typeof contenido === 'string' && predicate(contenido);
        }),
      );

  const pulsarBoton = async predicate => {
    const boton = buscarBoton(predicate);

    if (!boton || typeof boton.props.onPress !== 'function') {
      throw new Error('No se encontró el botón esperado en CajaScreen.');
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  const buscarInput = predicate =>
    screen.root.findAllByType(TextInput).find(predicate);

  const abrirNuevoMovimiento = () =>
    pulsarBoton(texto => texto.includes('Movimiento'));

  const cambiarCampo = async (input, valor) => {
    if (!input) {
      throw new Error('No se encontró el campo esperado.');
    }

    await ReactTestRenderer.act(async () => {
      input.props.onChangeText(valor);
      await flushPromises();
    });
  };

  const llenarMontoYDescripcion = async (
    monto,
    descripcion = 'Movimiento de prueba',
  ) => {
    const inputMonto = buscarInput(campo => campo.props.placeholder === '0');
    const inputDescripcion = buscarInput(
      campo => campo.props.placeholder === 'Ej: Compra de harina',
    );

    await cambiarCampo(inputMonto, monto);
    await cambiarCampo(inputDescripcion, descripcion);
  };

  test('carga los movimientos, resumen, fondo e información adicional', async () => {
    await renderScreen();

    expect(client.get).toHaveBeenCalledWith(
      expect.stringContaining('/caja?'),
    );
    expect(client.get).toHaveBeenCalledWith(
      expect.stringContaining('/caja/resumen?'),
    );
    expect(client.get).toHaveBeenCalledWith('/caja/fondo-resumen');
    expect(client.get).toHaveBeenCalledWith('/insumos');
    expect(client.get).toHaveBeenCalledWith('/servicios-publicos');

    expect(
      screen.root.findAllByType(Text).some(
        item => item.props.children === 'Caja',
      ),
    ).toBe(true);

    expect(
      screen.root.findAllByType(Text).some(
        item => item.props.children === 'Ingresos',
      ),
    ).toBe(true);

    expect(
      screen.root.findAllByType(Text).some(
        item =>
          typeof item.props.children === 'string' &&
          item.props.children.includes('Compra de limpieza'),
      ),
    ).toBe(true);

    expect(getRol).toHaveBeenCalled();
  });

  test('notifica el error cuando falla la carga principal de Caja', async () => {
    const error = new Error('Error de prueba al cargar Caja');

    client.get.mockImplementation(async url => {
      if (url.startsWith('/caja?')) throw error;
      if (url.startsWith('/caja/resumen?')) {
        return { data: { data: RESUMEN } };
      }
      if (url === '/caja/fondo-resumen') {
        return { data: { data: FONDO } };
      }
      if (url === '/insumos') {
        return { data: { data: INSUMOS } };
      }
      if (url === '/servicios-publicos') {
        return { data: { data: SERVICIOS } };
      }
      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();

    expect(avisarError).toHaveBeenCalledWith(
      error,
      'No se pudo cargar la caja.',
    );
  });

  test('abre el detalle de un movimiento al seleccionar su tarjeta', async () => {
    await renderScreen();
    await pulsarBoton(texto => texto === 'Compra de limpieza');

    expect(
      screen.root.findAllByType(Text).some(
        item => item.props.children === 'Detalle movimiento',
      ),
    ).toBe(true);

    expect(
      screen.root.findAllByType(Text).some(
        item => item.props.children === 'otro',
      ),
    ).toBe(true);
  });

  test('impide guardar un movimiento sin monto y descripción', async () => {
    await renderScreen();
    await abrirNuevoMovimiento();

    await pulsarBoton(texto => texto === 'Ingreso');
    await pulsarBoton(texto => texto === 'otro');
    await pulsarBoton(texto => texto === 'Guardar');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Monto (mayor a 0) y descripción son requeridos.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('registra un ingreso de otra categoría con fecha y monto correctos', async () => {
    await renderScreen();
    await abrirNuevoMovimiento();

    await pulsarBoton(texto => texto === 'Ingreso');
    await pulsarBoton(texto => texto === 'otro');
    await llenarMontoYDescripcion(6000, 'Ingreso extraordinario');
    await pulsarBoton(texto => texto === 'Guardar');

    expect(client.post).toHaveBeenCalledWith(
      '/caja',
      expect.objectContaining({
        tipo: 'ingreso',
        categoria: 'otro',
        monto: 6000,
        descripcion: 'Ingreso extraordinario',
        fecha: '2026-11-28',
        insumos: undefined,
      }),
    );
  });

  test('registra una compra de insumos con cantidades y costos unitarios', async () => {
    await renderScreen();
    await abrirNuevoMovimiento();

    const buscarInsumo = buscarInput(
      campo => campo.props.placeholder === 'Buscar insumo...',
    );

    await cambiarCampo(buscarInsumo, 'Harina de maíz');
    await pulsarBoton(texto => texto === 'Harina de maíz');

    const cantidad = buscarInput(
      campo => campo.props.placeholder === 'Cantidad',
    );
    const costo = buscarInput(
      campo => campo.props.placeholder === 'Costo unit.',
    );

    await cambiarCampo(cantidad, '2');
    await cambiarCampo(costo, '3500');

    await cambiarCampo(
      buscarInput(
        campo => campo.props.placeholder === 'Ej: Compra de harina',
      ),
      'Compra de harina',
    );

    await pulsarBoton(texto => texto === 'Guardar');

    expect(client.post).toHaveBeenCalledWith(
      '/caja',
      expect.objectContaining({
        tipo: 'gasto',
        categoria: 'insumo',
        monto: 7000,
        descripcion: 'Compra de harina',
        fecha: '2026-11-28',
        insumos: [
          {
            insumos_id: 11,
            cantidad: 2,
            costo_unitario: 3500,
          },
        ],
      }),
    );
  });

  test('impide registrar una compra con costo unitario cero', async () => {
    await renderScreen();
    await abrirNuevoMovimiento();

    const buscarInsumo = buscarInput(
      campo => campo.props.placeholder === 'Buscar insumo...',
    );

    await cambiarCampo(buscarInsumo, 'Harina de maíz');
    await pulsarBoton(texto => texto === 'Harina de maíz');

    const cantidad = buscarInput(
      campo => campo.props.placeholder === 'Cantidad',
    );
    const costo = buscarInput(
      campo => campo.props.placeholder === 'Costo unit.',
    );

    await cambiarCampo(cantidad, '2');
    await cambiarCampo(costo, '0');

    await cambiarCampo(
      buscarInput(
        campo => campo.props.placeholder === 'Ej: Compra de harina',
      ),
      'Compra incompleta',
    );

    await pulsarBoton(texto => texto === 'Guardar');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Monto (mayor a 0) y descripción son requeridos.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('exige seleccionar el tipo de servicio para registrar un servicio público', async () => {
    await renderScreen();
    await abrirNuevoMovimiento();

    await pulsarBoton(texto => texto === 'servicio público');
    await llenarMontoYDescripcion(85000, 'Recibo de energía');
    await pulsarBoton(texto => texto === 'Guardar');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Selecciona el tipo de servicio (energía, agua o gas).',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('registra un servicio público con tipo y mes del recibo', async () => {
    await renderScreen();
    await abrirNuevoMovimiento();

    await pulsarBoton(texto => texto === 'servicio público');
    await pulsarBoton(texto => texto.toLowerCase().includes('energ'));

    await llenarMontoYDescripcion(85000, 'Recibo de energía noviembre');
    await pulsarBoton(texto => texto === 'Guardar');

    expect(client.post).toHaveBeenCalledWith(
      '/caja',
      expect.objectContaining({
        tipo: 'gasto',
        categoria: 'servicio_publico',
        tipo_servicio: 'energia',
        periodo_servicio: '2026-11',
        monto: 85000,
        descripcion: 'Recibo de energía noviembre',
        fecha: '2026-11-28',
        insumos: undefined,
      }),
    );
  });

  const pulsarAccionMovimiento = async (descripcion, accion) => {
    const tarjeta = screen.root
      .findAllByType(TouchableOpacity)
      .find(boton =>
        boton.findAllByType(Text).some(
          texto => texto.props.children === descripcion,
        ) &&
        boton.findAllByType(TouchableOpacity).length >= 2,
      );

    if (!tarjeta) {
      throw new Error(`No se encontró la tarjeta: ${descripcion}.`);
    }

    const internas = tarjeta
      .findAllByType(TouchableOpacity)
      .filter(boton => boton !== tarjeta);

    const boton = internas[accion === 'editar' ? 0 : 1];

    if (!boton || typeof boton.props.onPress !== 'function') {
      throw new Error(`No se encontró la acción ${accion} del movimiento.`);
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  test('edita un movimiento y envía los datos actualizados', async () => {
    await renderScreen();

    await pulsarAccionMovimiento('Compra de limpieza', 'editar');

    expect(
      screen.root.findAllByType(Text).some(
        item => item.props.children === 'Editar movimiento',
      ),
    ).toBe(true);

    const monto = buscarInput(campo => campo.props.value === '2000');
    const descripcion = buscarInput(
      campo => campo.props.value === 'Compra de limpieza',
    );

    expect(monto).toBeDefined();
    expect(descripcion).toBeDefined();

    await cambiarCampo(monto, '2500');
    await cambiarCampo(descripcion, 'Compra de limpieza actualizada');

    await pulsarBoton(texto => texto.includes('Guardar cambios'));

    expect(client.put).toHaveBeenCalledWith('/caja/1', {
      tipo: 'gasto',
      categoria: 'otro',
      tipo_servicio: undefined,
      periodo_servicio: undefined,
      monto: 2500,
      descripcion: 'Compra de limpieza actualizada',
      fecha: '2026-11-28',
      insumos: undefined,
    });
  });

  test('impide editar un movimiento sin descripción', async () => {
    await renderScreen();

    await pulsarAccionMovimiento('Compra de limpieza', 'editar');

    const descripcion = buscarInput(
      campo => campo.props.value === 'Compra de limpieza',
    );

    expect(descripcion).toBeDefined();

    await cambiarCampo(descripcion, '   ');
    await pulsarBoton(texto => texto.includes('Guardar cambios'));

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Monto (mayor a 0) y descripción son requeridos.',
    );

    expect(client.put).not.toHaveBeenCalled();
  });

  test('impide anular un movimiento sin indicar el motivo', async () => {
    await renderScreen();

    await pulsarAccionMovimiento('Compra de limpieza', 'anular');

    expect(
      screen.root.findByProps({ testID: 'mock-modal-anular' }),
    ).toBeDefined();

    await ReactTestRenderer.act(async () => {
      screen.root.findByProps({ testID: 'confirmar-anulacion' })
        .props.onPress();
      await flushPromises();
    });

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Debes indicar un motivo.',
    );

    expect(client.delete).not.toHaveBeenCalled();
  });

  test('anula un movimiento enviando el motivo sin espacios adicionales', async () => {
    await renderScreen();

    await pulsarAccionMovimiento('Compra de limpieza', 'anular');

    const motivo = screen.root.findByProps({
      testID: 'motivo-anulacion',
    });

    await cambiarCampo(motivo, '  Registro duplicado  ');

    await ReactTestRenderer.act(async () => {
      screen.root.findByProps({ testID: 'confirmar-anulacion' })
        .props.onPress();
      await flushPromises();
    });

    expect(client.delete).toHaveBeenCalledWith('/caja/1', {
      data: { motivo: 'Registro duplicado' },
    });

    expect(
      screen.root.findAllByProps({ testID: 'mock-modal-anular' }),
    ).toHaveLength(0);
  });

  test('muestra el error cuando el servidor rechaza la anulación', async () => {
    client.delete.mockRejectedValue({
      response: {
        data: { message: 'No se puede anular esta compra.' },
      },
    });

    await renderScreen();

    await pulsarAccionMovimiento('Compra de limpieza', 'anular');

    const motivo = screen.root.findByProps({
      testID: 'motivo-anulacion',
    });

    await cambiarCampo(motivo, 'Motivo de prueba');

    await ReactTestRenderer.act(async () => {
      screen.root.findByProps({ testID: 'confirmar-anulacion' })
        .props.onPress();
      await flushPromises();
    });

    expect(client.delete).toHaveBeenCalledWith('/caja/1', {
      data: { motivo: 'Motivo de prueba' },
    });

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No se puede anular esta compra.',
    );

    expect(
      screen.root.findByProps({ testID: 'mock-modal-anular' }),
    ).toBeDefined();
  });

  test('impide registrar una compra de insumos sin insumos vinculados', async () => {
    await renderScreen();
    await abrirNuevoMovimiento();

    await cambiarCampo(
      buscarInput(
        campo => campo.props.placeholder === 'Ej: Compra de harina',
      ),
      'Compra sin insumos',
    );

    await pulsarBoton(texto => texto === 'Guardar');

    expect(client.post).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Monto (mayor a 0) y descripción son requeridos.',
    );
  });

  test('rechaza una compra cuando uno de sus insumos tiene costo inválido', async () => {
    await renderScreen();
    await abrirNuevoMovimiento();

    const buscar = buscarInput(
      campo => campo.props.placeholder === 'Buscar insumo...',
    );

    await cambiarCampo(buscar, 'Harina de maíz');
    await pulsarBoton(texto => texto === 'Harina de maíz');

    await cambiarCampo(
      buscarInput(campo => campo.props.placeholder === 'Cantidad'),
      '2',
    );
    await cambiarCampo(
      buscarInput(campo => campo.props.placeholder === 'Costo unit.'),
      '3500',
    );

    await cambiarCampo(buscarInput(
      campo => campo.props.placeholder === 'Buscar insumo...',
    ), 'Queso');

    await pulsarBoton(texto => texto === 'Queso');

    const cantidades = screen.root
      .findAllByType(TextInput)
      .filter(campo => campo.props.placeholder === 'Cantidad');
    const costos = screen.root
      .findAllByType(TextInput)
      .filter(campo => campo.props.placeholder === 'Costo unit.');

    expect(cantidades).toHaveLength(2);
    expect(costos).toHaveLength(2);

    await cambiarCampo(cantidades[1], '1');
    await cambiarCampo(costos[1], '0');

    await cambiarCampo(
      buscarInput(
        campo => campo.props.placeholder === 'Ej: Compra de harina',
      ),
      'Compra con costo inválido',
    );

    await pulsarBoton(texto => texto === 'Guardar');

    expect(alertSpy).toHaveBeenCalledWith(
      'Compra incompleta',
      'Cada insumo debe tener cantidad y costo unitario mayores a 0.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('permite cargar la siguiente página sin perder movimientos anteriores', async () => {
    const movimientoPaginaDos = {
      id: 3,
      tipo: 'gasto',
      categoria: 'otro',
      monto: 4000,
      descripcion: 'Movimiento de segunda página',
      fecha: '2026-11-27',
      ventas_id: null,
      clientes_id: null,
      compra_insumos: null,
    };

    client.get.mockImplementation(async url => {
      if (url.startsWith('/caja?')) {
        if (url.includes('page=2')) {
          return {
            data: {
              data: [movimientoPaginaDos],
              meta: { pages: 2 },
            },
          };
        }

        return {
          data: {
            data: MOVIMIENTOS,
            meta: { pages: 2 },
          },
        };
      }

      if (url.startsWith('/caja/resumen?')) {
        return { data: { data: RESUMEN } };
      }

      if (url === '/caja/fondo-resumen') {
        return { data: { data: FONDO } };
      }

      if (url === '/insumos') {
        return { data: { data: INSUMOS } };
      }

      if (url === '/servicios-publicos') {
        return { data: { data: SERVICIOS } };
      }

      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();

    const boton = screen.root.findByProps({
      testID: 'boton-ver-mas',
    });

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });

    expect(client.get).toHaveBeenCalledWith(
      expect.stringContaining('page=2&limit=10'),
    );

    const lista = screen.root.findByType(FlatList);

    expect(lista.props.data.map(item => item.id)).toEqual([1, 2, 3]);
  });

  test('no muestra acciones de edición ni anulación en movimientos de ventas o clientes', async () => {
    const movimientosVinculados = [
      {
        ...MOVIMIENTOS[1],
        id: 20,
        descripcion: 'Movimiento generado por venta',
        ventas_id: 25,
      },
      {
        ...MOVIMIENTOS[0],
        id: 21,
        descripcion: 'Movimiento de saldo de cliente',
        clientes_id: 15,
      },
    ];

    client.get.mockImplementation(async url => {
      if (url.startsWith('/caja?')) {
        return {
          data: {
            data: movimientosVinculados,
            meta: { pages: 1 },
          },
        };
      }

      if (url.startsWith('/caja/resumen?')) {
        return { data: { data: RESUMEN } };
      }

      if (url === '/caja/fondo-resumen') {
        return { data: { data: FONDO } };
      }

      if (url === '/insumos') {
        return { data: { data: INSUMOS } };
      }

      if (url === '/servicios-publicos') {
        return { data: { data: SERVICIOS } };
      }

      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();

    for (const descripcion of [
      'Movimiento generado por venta',
      'Movimiento de saldo de cliente',
    ]) {
      const texto = screen.root
        .findAllByType(Text)
        .find(item => item.props.children === descripcion);

      expect(texto).toBeDefined();

      let tarjeta = texto;
      while (
        tarjeta &&
        tarjeta.type !== TouchableOpacity
      ) {
        tarjeta = tarjeta.parent;
      }

      expect(tarjeta).toBeDefined();
      expect(
        tarjeta.findAllByType(TouchableOpacity),
      ).toHaveLength(1);
    }

    expect(client.put).not.toHaveBeenCalled();
    expect(client.delete).not.toHaveBeenCalled();
  });

  test('oculta las acciones administrativas de Caja para empleados', async () => {
    getRol.mockResolvedValue('empleado');

    await renderScreen();

    const texto = screen.root
      .findAllByType(Text)
      .find(item => item.props.children === 'Compra de limpieza');

    expect(texto).toBeDefined();

    let tarjeta = texto;
    while (
      tarjeta &&
      tarjeta.type !== TouchableOpacity
    ) {
      tarjeta = tarjeta.parent;
    }

    expect(tarjeta).toBeDefined();

    expect(
      tarjeta.findAllByType(TouchableOpacity),
    ).toHaveLength(1);
  });

  test('edita una compra de insumos y actualiza cantidades y costos', async () => {
    const compra = {
      ...MOVIMIENTOS[0],
      categoria: 'insumo',
      descripcion: 'Compra de harina',
      compra_insumos: {
        items: [
          {
            insumos_id: 11,
            cantidad: 2,
            costo_unitario: 3500,
            insumos: {
              nombre: 'Harina de maíz',
              unidad_medida: 'kg',
            },
          },
        ],
      },
    };

    client.get.mockImplementation(async url => {
      if (url.startsWith('/caja?')) {
        return { data: { data: [compra], meta: { pages: 1 } } };
      }
      if (url.startsWith('/caja/resumen?')) {
        return { data: { data: RESUMEN } };
      }
      if (url === '/caja/fondo-resumen') {
        return { data: { data: FONDO } };
      }
      if (url === '/insumos') {
        return { data: { data: INSUMOS } };
      }
      if (url === '/servicios-publicos') {
        return { data: { data: SERVICIOS } };
      }
      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();
    await pulsarAccionMovimiento('Compra de harina', 'editar');

    const cantidad = buscarInput(
      campo => campo.props.placeholder === 'Cantidad',
    );
    const costo = buscarInput(
      campo => campo.props.placeholder === 'Costo unit.',
    );

    expect(cantidad.props.value).toBe('2');
    expect(costo.props.value).toBe('3500');

    await cambiarCampo(cantidad, '3');
    await cambiarCampo(costo, '4000');

    await pulsarBoton(texto => texto.includes('Guardar cambios'));

    expect(client.put).toHaveBeenCalledWith(
      '/caja/1',
      expect.objectContaining({
        categoria: 'insumo',
        monto: 12000,
        descripcion: 'Compra de harina',
        insumos: [
          {
            insumos_id: 11,
            cantidad: 3,
            costo_unitario: 4000,
          },
        ],
      }),
    );
  });
});
