import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  Alert,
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
    put: jest.fn(),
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
  useNavigation: () => ({ goBack: mockGoBack }),
}));

jest.mock('../src/utils/errores', () => ({
  avisarError: jest.fn(),
}));

import client from '../src/api/client';
import { getRol } from '../src/store/authStore';
import { avisarError } from '../src/utils/errores';
import ServiciosPublicosScreen from '../src/screens/ServiciosPublicosScreen';

const DATOS = {
  fechaInicio: '2026-10-01',
  servicios: [
    {
      servicio: 'energia',
      nombre: 'Energia',
      diaPago: 15,
      vencidos: 1,
      pendientes: 2,
      registrados: 3,
      proximoVencimiento: '2026-12-15',
      mesesVencidos: ['2026-11'],
      meses: [
        {
          mes: '2026-10',
          registrado: true,
          fechaVencimiento: '2026-10-15',
        },
        {
          mes: '2026-11',
          registrado: false,
          fechaVencimiento: '2026-11-15',
        },
      ],
    },
    {
      servicio: 'agua',
      nombre: 'Agua',
      diaPago: null,
      vencidos: 0,
      pendientes: 1,
      registrados: 4,
      mesesVencidos: [],
      meses: [],
    },
    {
      servicio: 'gas',
      nombre: 'Gas',
      diaPago: 20,
      vencidos: 0,
      pendientes: 0,
      registrados: 5,
      mesesVencidos: [],
      meses: [
        {
          mes: '2026-11',
          registrado: true,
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

describe('ServiciosPublicosScreen', () => {
  let screen;
  let alertSpy;
  let navigation;

  beforeEach(() => {
    jest.clearAllMocks();

    navigation = { goBack: mockGoBack };
    getRol.mockResolvedValue('admin');

    client.get.mockResolvedValue({
      data: { data: DATOS },
    });

    client.put.mockResolvedValue({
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
      screen = ReactTestRenderer.create(
        <ServiciosPublicosScreen />,
      );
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
        'No se encontro el boton esperado en ServiciosPublicosScreen.',
      );
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  const cambiarCampo = async (input, valor) => {
    if (!input || typeof input.props.onChangeText !== 'function') {
      throw new Error('No se encontro el campo esperado.');
    }

    await ReactTestRenderer.act(async () => {
      input.props.onChangeText(valor);
      await flushPromises();
    });
  };

  test('carga los servicios, resumen, configuraciones e historial mensual', async () => {
    await renderScreen();

    expect(client.get).toHaveBeenCalledWith('/servicios-publicos');
    expect(getRol).toHaveBeenCalled();

    expect(contieneTexto('Servicios')).toBe(true);
    expect(contieneTexto('Control de recibos mensuales')).toBe(true);
    expect(contieneTexto('2026-10-01')).toBe(true);

    expect(contieneTexto('Energia')).toBe(true);
    expect(contieneTexto('Agua')).toBe(true);
    expect(contieneTexto('Gas')).toBe(true);

    expect(contieneTexto('Registrados:')).toBe(true);
    expect(contieneTexto('Por registrar:')).toBe(true);
    expect(contieneTexto('1 vencidos')).toBe(true);
    expect(contieneTexto('2 pendientes')).toBe(true);

    expect(contieneTexto('Vencido')).toBe(true);
    expect(contieneTexto('Registrado')).toBe(true);
    expect(contieneTexto('Pago programado: 2026-10-15')).toBe(true);
    expect(contieneTexto('Sin meses para mostrar.')).toBe(true);
  });

  test('notifica el error cuando falla la carga de servicios publicos', async () => {
    const error = new Error('Error de prueba al cargar servicios');

    client.get.mockRejectedValue(error);

    await renderScreen();

    expect(avisarError).toHaveBeenCalledWith(
      error,
      'No se pudo cargar la informaci\u00F3n de servicios p\u00FAblicos.',
    );
  });

  test('permite configurar el dia de pago y guarda la configuracion', async () => {
    await renderScreen();

    const inputDia = screen.root.findAllByType(TextInput).find(
      input => input.props.value === '15',
    );

    await cambiarCampo(inputDia, '18');

    await pulsarBoton(texto => texto === 'Guardar');

    expect(client.put).toHaveBeenCalledWith(
      '/servicios-publicos/configuracion',
      {
        servicio: 'energia',
        dia_pago: 18,
      },
    );

    expect(alertSpy).toHaveBeenCalledWith(
      'Configuraci\u00F3n guardada',
      'El d\u00EDa de pago qued\u00F3 actualizado.',
    );
  });

  test('rechaza dias de pago fuera del rango permitido', async () => {
    await renderScreen();

    const inputDia = screen.root.findAllByType(TextInput).find(
      input => input.props.value === '15',
    );

    await cambiarCampo(inputDia, '32');
    await pulsarBoton(texto => texto === 'Guardar');

    expect(alertSpy).toHaveBeenCalledWith(
      'D\u00EDa no v\u00E1lido',
      'Ingresa un d\u00EDa entre 1 y 31.',
    );

    expect(client.put).not.toHaveBeenCalled();
  });

  test('rechaza un campo de dia vacio', async () => {
    await renderScreen();

    const inputDia = screen.root.findAllByType(TextInput).find(
      input => input.props.value === '15',
    );

    await cambiarCampo(inputDia, '');
    await pulsarBoton(texto => texto === 'Guardar');

    expect(alertSpy).toHaveBeenCalledWith(
      'D\u00EDa no v\u00E1lido',
      'Ingresa un d\u00EDa entre 1 y 31.',
    );

    expect(client.put).not.toHaveBeenCalled();
  });

  test('limita el campo del dia a dos digitos numericos', async () => {
    await renderScreen();

    const inputDia = screen.root.findAllByType(TextInput).find(
      input => input.props.value === '15',
    );

    await cambiarCampo(inputDia, 'a123');

    const inputActualizado = screen.root.findAllByType(TextInput).find(
      input => input.props.placeholder === 'Ej. 15',
    );

    expect(inputActualizado.props.value).toBe('12');
  });

  test('un empleado puede consultar los servicios pero no modificar los dias de pago', async () => {
    getRol.mockResolvedValue('empleado');

    await renderScreen();

    expect(client.get).toHaveBeenCalledWith('/servicios-publicos');
    expect(contieneTexto('Energia')).toBe(true);

    const inputDia = screen.root.findAllByType(TextInput).find(
      input => input.props.value === '15',
    );

    expect(inputDia.props.editable).toBe(false);

    expect(
      screen.root.findAllByType(TouchableOpacity).some(boton =>
        boton.findAllByType(Text).some(
          texto => textoCompleto(texto) === 'Guardar',
        ),
      ),
    ).toBe(false);

    expect(client.put).not.toHaveBeenCalled();
  });

  test('muestra el error del servidor si falla el guardado del dia de pago', async () => {
    client.put.mockRejectedValue({
      response: {
        data: {
          message: 'No se pudo guardar la configuracion de prueba.',
        },
      },
    });

    await renderScreen();

    await pulsarBoton(texto => texto === 'Guardar');

    expect(client.put).toHaveBeenCalledWith(
      '/servicios-publicos/configuracion',
      {
        servicio: 'energia',
        dia_pago: 15,
      },
    );

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No se pudo guardar la configuracion de prueba.',
    );
  });

  test('deshabilita el boton mientras guarda la configuracion', async () => {
    let resolver;

    client.put.mockImplementation(
      () => new Promise(resolve => {
        resolver = resolve;
      }),
    );

    await renderScreen();

    const boton = buscarBoton(texto => texto === 'Guardar');

    let guardado;

    await ReactTestRenderer.act(async () => {
      guardado = boton.props.onPress();
      await flushPromises();
    });

    const botonActual = buscarBoton(
      texto => texto === 'Guardando...',
    );

    expect(botonActual).toBeDefined();
    expect(botonActual.props.disabled).toBe(true);

    await ReactTestRenderer.act(async () => {
      resolver({ data: { data: {} } });
      await guardado;
      await flushPromises();
    });

    expect(client.put).toHaveBeenCalledTimes(1);
    expect(alertSpy).toHaveBeenCalledWith(
      'Configuraci\u00F3n guardada',
      'El d\u00EDa de pago qued\u00F3 actualizado.',
    );
  });

  test('regresa a la pantalla anterior desde el encabezado', async () => {
    await renderScreen();

    await pulsarBoton(texto => texto.includes('Volver'));

    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });
});