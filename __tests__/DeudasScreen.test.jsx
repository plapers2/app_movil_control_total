import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  Alert,
  FlatList,
  Text,
  TextInput,
  TouchableOpacity,
} from 'react-native';

const mockGoBack = jest.fn();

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
  useNavigation: () => ({ goBack: mockGoBack }),
}));

jest.mock('../src/components/KeyboardView', () => {
  const React = require('react');
  const { View } = require('react-native');

  return ({ children }) => React.createElement(View, null, children);
});

jest.mock('../src/utils/date', () => ({
  getFechaHoyLocal: jest.fn(() => '2026-11-28'),
  fmtFecha: jest.fn(() => '28/11/2026'),
}));

jest.mock('../src/utils/errores', () => ({
  avisarError: jest.fn(),
}));

import client from '../src/api/client';
import { avisarError } from '../src/utils/errores';
import DeudasScreen from '../src/screens/DeudasScreen';

const CLIENTES = [
  {
    clientes_id: 7,
    nombre: 'Cliente de prueba',
    totalDeuda: 250,
    cantidadVentas: 2,
    masAntigua: '2026-10-01',
  },
];

const RESUMEN = {
  totalPorCobrar: 250,
  cantidadVentas: 2,
};

const DETALLE = {
  cliente: {
    id: 7,
    nombre: 'Cliente de prueba',
  },
  totalDeuda: 250,
  ventas: [
    {
      id: 101,
      saldo: 100,
      fecha: '2026-10-01',
      total: 100,
      pagado: 0,
      ventas_items: [
        {
          id: 1,
          productos: { nombre: 'Arepa' },
          cantidad: 2,
          subtotal: 100,
        },
      ],
    },
    {
      id: 102,
      saldo: 150,
      fecha: '2026-10-02',
      total: 200,
      pagado: 50,
      ventas_items: [
        {
          id: 2,
          productos: { nombre: 'Queso' },
          cantidad: 1,
          subtotal: 200,
        },
      ],
    },
  ],
};

const flushPromises = async () => {
  for (let i = 0; i < 12; i += 1) {
    await Promise.resolve();
  }
};

describe('DeudasScreen', () => {
  let screen;
  let alertSpy;

  beforeEach(() => {
    jest.clearAllMocks();

    client.get.mockImplementation(async url => {
      if (url === '/deudas/clientes') {
        return { data: { data: CLIENTES } };
      }

      if (url === '/deudas/resumen') {
        return { data: { data: RESUMEN } };
      }

      if (url === '/deudas/clientes/7') {
        return { data: { data: DETALLE } };
      }

      throw new Error(`GET no esperado: ${url}`);
    });

    client.post.mockResolvedValue({
      data: {
        data: {
          aplicados: [
            {
              ventas_id: 101,
              monto: 50,
              estado_pago: 'pendiente',
            },
          ],
          excedente: 0,
        },
      },
    });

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
      screen = ReactTestRenderer.create(<DeudasScreen />);
      await flushPromises();
    });

    return screen;
  };

  const textoCompleto = nodo => {
    const hijos = nodo?.props?.children;

    if (Array.isArray(hijos)) {
      return hijos.map(hijo => {
        if (typeof hijo === 'string' || typeof hijo === 'number') {
          return String(hijo);
        }

        return hijo?.props ? textoCompleto(hijo) : '';
      }).join('');
    }

    if (typeof hijos === 'string' || typeof hijos === 'number') {
      return String(hijos);
    }

    return hijos?.props ? textoCompleto(hijos) : '';
  };

  const contieneTexto = valor =>
    screen.root.findAllByType(Text).some(
      item => textoCompleto(item).includes(valor),
    );

  const buscarBoton = predicate =>
    screen.root.findAllByType(TouchableOpacity).find(boton =>
      boton.findAllByType(Text).some(
        texto => predicate(textoCompleto(texto)),
      ),
    );

  const pulsarBoton = async predicate => {
    const boton = buscarBoton(predicate);

    if (!boton || typeof boton.props.onPress !== 'function') {
      throw new Error('No se encontro el boton esperado en DeudasScreen.');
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

  const abrirDetalleCliente = async () => {
    await pulsarBoton(texto => texto === 'Cliente de prueba');
  };

  const cambiarMonto = async valor => {
    const input = buscarInput(
      campo => campo.props.placeholder === '0',
    );

    await cambiarCampo(input, valor);
  };

  test('carga los clientes con deuda y el resumen de cuentas por cobrar', async () => {
    await renderScreen();

    expect(client.get).toHaveBeenCalledWith('/deudas/clientes');
    expect(client.get).toHaveBeenCalledWith('/deudas/resumen');

    const lista = screen.root.findByType(FlatList);

    expect(lista.props.data).toEqual(CLIENTES);
    expect(contieneTexto('Deudas')).toBe(true);
    expect(contieneTexto('Total por cobrar')).toBe(true);
    expect(contieneTexto('Cliente de prueba')).toBe(true);
  });

  test('notifica el error cuando falla la carga de las deudas', async () => {
    const error = new Error('Error de prueba al cargar deudas');

    client.get.mockImplementation(async url => {
      if (url === '/deudas/clientes') {
        return { data: { data: CLIENTES } };
      }

      if (url === '/deudas/resumen') {
        throw error;
      }

      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();

    expect(avisarError).toHaveBeenCalledWith(
      error,
      'No se pudieron cargar las deudas.',
    );
  });

  test('consulta el detalle de un cliente y muestra sus compras pendientes', async () => {
    await renderScreen();
    await abrirDetalleCliente();

    expect(client.get).toHaveBeenCalledWith('/deudas/clientes/7');
    expect(contieneTexto('Deuda del cliente')).toBe(true);
    expect(contieneTexto('Cliente de prueba')).toBe(true);
    expect(contieneTexto('Venta #101')).toBe(true);
    expect(contieneTexto('Venta #102')).toBe(true);
    expect(contieneTexto('Arepa')).toBe(true);
    expect(contieneTexto('Queso')).toBe(true);
  });

  test('muestra la vista previa del abono distribuyendolo de la venta mas antigua a la reciente', async () => {
    await renderScreen();
    await abrirDetalleCliente();
    await cambiarMonto('120');

    const lineas = screen.root
      .findAllByType(Text)
      .map(textoCompleto)
      .filter(texto => texto.startsWith('Venta #') && texto.includes(':'));

    expect(lineas).toHaveLength(2);
    expect(lineas[0]).toContain('Venta #101');
    expect(lineas[1]).toContain('Venta #102');
    expect(contieneTexto('Venta #101:')).toBe(true);
    expect(contieneTexto('Venta #102:')).toBe(true);
  });

  test('impide registrar un abono con monto vacio o cero', async () => {
    await renderScreen();
    await abrirDetalleCliente();
    await pulsarBoton(texto => texto === 'Registrar abono');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Ingresa un monto v\u00E1lido.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('registra un abono normal con monto, nota y fecha correctos', async () => {
    await renderScreen();
    await abrirDetalleCliente();

    await cambiarMonto('75');

    const inputNota = buscarInput(
      campo => campo.props.placeholder === 'Ej: Pago parcial en efectivo',
    );

    await cambiarCampo(inputNota, 'Pago parcial de prueba');
    await pulsarBoton(texto => texto === 'Registrar abono');

    expect(client.post).toHaveBeenCalledWith(
      '/deudas/clientes/7/pagos',
      {
        monto: 75,
        nota: 'Pago parcial de prueba',
        fecha: '2026-11-28',
        guardar_excedente: false,
      },
    );

    expect(alertSpy).toHaveBeenCalledWith(
      'Abono registrado',
      expect.any(String),
    );
  });

  test('solicita confirmacion cuando el abono supera la deuda y guarda el excedente', async () => {
    await renderScreen();
    await abrirDetalleCliente();
    await cambiarMonto('300');

    await pulsarBoton(texto => texto === 'Registrar abono');

    const llamada = alertSpy.mock.calls[alertSpy.mock.calls.length - 1];

    expect(llamada[0]).toBe('El abono supera la deuda');
    expect(llamada[2]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ text: 'Cancelar' }),
        expect.objectContaining({ text: 'S\u00ED, dejar saldo' }),
      ]),
    );

    const confirmar = llamada[2].find(
      opcion => opcion.text === 'S\u00ED, dejar saldo',
    );

    await ReactTestRenderer.act(async () => {
      await confirmar.onPress();
      await flushPromises();
    });

    expect(client.post).toHaveBeenCalledWith(
      '/deudas/clientes/7/pagos',
      expect.objectContaining({
        monto: 300,
        guardar_excedente: true,
      }),
    );
  });

  test('no permite superar la deuda cuando el cliente no tiene un identificador valido', async () => {
    client.get.mockImplementation(async url => {
      if (url === '/deudas/clientes') {
        return { data: { data: CLIENTES } };
      }

      if (url === '/deudas/resumen') {
        return { data: { data: RESUMEN } };
      }

      if (url === '/deudas/clientes/7') {
        return {
          data: {
            data: {
              ...DETALLE,
              cliente: {
                nombre: 'Cliente de prueba',
                id: null,
              },
            },
          },
        };
      }

      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();
    await abrirDetalleCliente();
    await cambiarMonto('300');
    await pulsarBoton(texto => texto === 'Registrar abono');

    const llamada = alertSpy.mock.calls[alertSpy.mock.calls.length - 1];

    expect(llamada[0]).toBe('Error');
    expect(llamada[1]).toContain(
      'El abono no puede ser mayor a la deuda total',
    );
    expect(client.post).not.toHaveBeenCalled();
  });

  test('notifica el error y cierra el modal si falla la consulta del detalle', async () => {
    const error = new Error('Error al consultar el detalle');

    client.get.mockImplementation(async url => {
      if (url === '/deudas/clientes') {
        return { data: { data: CLIENTES } };
      }

      if (url === '/deudas/resumen') {
        return { data: { data: RESUMEN } };
      }

      if (url === '/deudas/clientes/7') {
        throw error;
      }

      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();
    await abrirDetalleCliente();

    expect(avisarError).toHaveBeenCalledWith(
      error,
      'No se pudo cargar el detalle de la deuda.',
    );

    expect(contieneTexto('Deuda del cliente')).toBe(false);
  });

  test('muestra un error si falla el registro del abono', async () => {
    client.post.mockRejectedValue({
      response: {
        data: {
          message: 'No se pudo registrar el pago de prueba.',
        },
      },
    });

    await renderScreen();
    await abrirDetalleCliente();
    await cambiarMonto('50');
    await pulsarBoton(texto => texto === 'Registrar abono');

    expect(client.post).toHaveBeenCalledWith(
      '/deudas/clientes/7/pagos',
      expect.objectContaining({
        monto: 50,
        guardar_excedente: false,
      }),
    );

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No se pudo registrar el pago de prueba.',
    );
  });

  test('regresa a la pantalla anterior desde el encabezado', async () => {
    await renderScreen();
    await pulsarBoton(texto => texto.includes('Volver'));

    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });
});