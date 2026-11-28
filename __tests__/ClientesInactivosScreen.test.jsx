import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  Alert,
  FlatList,
  Text,
  TouchableOpacity,
} from 'react-native';

const mockGoBack = jest.fn();

jest.mock('../src/api/client', () => ({
  __esModule: true,
  default: {
    defaults: { baseURL: 'http://10.0.2.2:3000/api/' },
    get: jest.fn(),
    patch: jest.fn(),
  },
}));

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: callback => {
    const React = require('react');
    React.useEffect(callback, [callback]);
  },
  useNavigation: () => ({ goBack: mockGoBack }),
}));

jest.mock('../src/utils/date', () => ({
  fmtFecha: jest.fn(() => '15/11/2026'),
}));

jest.mock('../src/utils/errores', () => ({
  avisarError: jest.fn(),
}));

import client from '../src/api/client';
import { fmtFecha } from '../src/utils/date';
import { avisarError } from '../src/utils/errores';
import ClientesInactivosScreen from '../src/screens/ClientesInactivosScreen';

const CLIENTES = [
  {
    id: 51,
    nombre: 'Laura Cliente',
    nunca_compro: false,
    ultima_compra: '2026-11-15',
    dias_sin_comprar: 20,
    telefono: '3101234567',
    direccion: 'Calle 10 # 20-30',
    aviso_inactivo_enviado: false,
  },
  {
    id: 52,
    nombre: 'Pedro Cliente',
    nunca_compro: true,
    ultima_compra: null,
    dias_sin_comprar: 30,
    telefono: null,
    direccion: null,
    aviso_inactivo_enviado: true,
  },
];

const flushPromises = async () => {
  for (let i = 0; i < 12; i += 1) {
    await Promise.resolve();
  }
};

describe('ClientesInactivosScreen', () => {
  let screen;
  let alertSpy;

  beforeEach(() => {
    jest.clearAllMocks();

    client.get.mockResolvedValue({
      data: { data: CLIENTES },
    });

    client.patch.mockResolvedValue({
      data: { data: {} },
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
      screen = ReactTestRenderer.create(<ClientesInactivosScreen />);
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

  const contieneTexto = valor =>
    screen.root.findAllByType(Text).some(
      texto => textoCompleto(texto).includes(valor),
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
      throw new Error(
        'No se encontro el boton esperado en ClientesInactivosScreen.',
      );
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  test('carga los clientes inactivos y muestra su informacion', async () => {
    await renderScreen();

    expect(client.get).toHaveBeenCalledWith(
      '/clientes/inactivos?dias=15',
    );

    const lista = screen.root.findByType(FlatList);

    expect(lista.props.data).toEqual(CLIENTES);
    expect(contieneTexto('Clientes inactivos')).toBe(true);
    expect(contieneTexto('Laura Cliente')).toBe(true);
    expect(contieneTexto('Pedro Cliente')).toBe(true);
    expect(contieneTexto('Pendiente')).toBe(true);
    expect(contieneTexto('Aviso enviado')).toBe(true);
    expect(contieneTexto('20')).toBe(true);
    expect(contieneTexto('30')).toBe(true);
    expect(contieneTexto('Nunca ha comprado')).toBe(true);
    expect(contieneTexto('15/11/2026')).toBe(true);
    expect(contieneTexto('3101234567')).toBe(true);
    expect(contieneTexto('Calle 10 # 20-30')).toBe(true);
    expect(fmtFecha).toHaveBeenCalledWith('2026-11-15');
  });

  test('muestra el estado vacio cuando no hay clientes inactivos', async () => {
    client.get.mockResolvedValue({
      data: { data: [] },
    });

    await renderScreen();

    expect(
      screen.root.findAllByType(Text).some(
        texto => textoCompleto(texto).includes(
          'Todos tus clientes han comprado',
        ),
      ),
    ).toBe(true);

    expect(screen.root.findByType(FlatList).props.data).toEqual([]);
  });

  test('notifica el error cuando falla la carga de clientes inactivos', async () => {
    const error = new Error('Error de prueba al cargar clientes');

    client.get.mockRejectedValue(error);

    await renderScreen();

    expect(avisarError).toHaveBeenCalledWith(
      error,
      'No se pudieron cargar los clientes inactivos.',
    );
  });

  test('marca un aviso pendiente como enviado', async () => {
    await renderScreen();

    expect(contieneTexto('Pendiente')).toBe(true);

    await pulsarBoton(
      texto => texto === 'Marcar aviso como enviado',
    );

    expect(client.patch).toHaveBeenCalledWith(
      '/clientes/51/aviso',
      { enviado: true },
    );

    expect(contieneTexto('Aviso enviado')).toBe(true);
    expect(contieneTexto('Marcar como pendiente')).toBe(true);
  });

  test('permite volver a marcar como pendiente un aviso enviado', async () => {
    await renderScreen();

    await pulsarBoton(
      texto => texto === 'Marcar como pendiente',
    );

    expect(client.patch).toHaveBeenCalledWith(
      '/clientes/52/aviso',
      { enviado: false },
    );

    expect(contieneTexto('Pendiente')).toBe(true);
    expect(contieneTexto('Marcar aviso como enviado')).toBe(true);
  });

  test('muestra el error del servidor cuando falla la actualizacion del aviso', async () => {
    client.patch.mockRejectedValue({
      response: {
        data: { message: 'No se pudo actualizar el aviso de prueba.' },
      },
    });

    await renderScreen();

    await pulsarBoton(
      texto => texto === 'Marcar aviso como enviado',
    );

    expect(client.patch).toHaveBeenCalledWith(
      '/clientes/51/aviso',
      { enviado: true },
    );

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No se pudo actualizar el aviso de prueba.',
    );

    expect(contieneTexto('Pendiente')).toBe(true);
  });

  test('deshabilita el boton mientras se actualiza el aviso', async () => {
    let resolver;

    client.patch.mockImplementation(
      () => new Promise(resolve => {
        resolver = resolve;
      }),
    );

    await renderScreen();

    const boton = buscarBoton(
      texto => texto === 'Marcar aviso como enviado',
    );

    let actualizacion;

    await ReactTestRenderer.act(async () => {
      actualizacion = boton.props.onPress();
      await flushPromises();
    });

    const botonActual = buscarBoton(
      texto => texto === 'Actualizando...',
    );

    expect(botonActual).toBeDefined();
    expect(botonActual.props.disabled).toBe(true);

    await ReactTestRenderer.act(async () => {
      resolver({ data: { data: {} } });
      await actualizacion;
      await flushPromises();
    });

    expect(contieneTexto('Aviso enviado')).toBe(true);
  });

  test('regresa a la pantalla anterior desde el encabezado', async () => {
    await renderScreen();

    await pulsarBoton(texto => texto.includes('Volver'));

    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });
});