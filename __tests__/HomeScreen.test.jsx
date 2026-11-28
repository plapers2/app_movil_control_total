import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  Alert,
  Text,
  TouchableOpacity,
} from 'react-native';

jest.mock('../src/api/client', () => ({
  __esModule: true,
  default: {
    defaults: { baseURL: 'http://10.0.2.2:3000/api/' },
    get: jest.fn(),
    post: jest.fn(),
  },
}));

jest.mock('../src/store/authStore', () => ({
  getEmpresa: jest.fn(),
  getRol: jest.fn(),
  getUsuario: jest.fn(),
}));

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: callback => {
    const React = require('react');
    React.useEffect(callback, [callback]);
  },
  useNavigation: () => ({
    navigate: mockNavigate,
  }),
}));

jest.mock('../src/components/FiltroPeriodo', () => {
  const React = require('react');
  const { Text, TouchableOpacity } = require('react-native');

  return ({ periodo, onChange }) =>
    React.createElement(
      TouchableOpacity,
      {
        testID: 'filtro-periodo',
        onPress: () => onChange({ periodo: 'mes' }),
      },
      React.createElement(Text, null, `Periodo: ${periodo}`),
    );
});

jest.mock('../src/utils/errores', () => ({
  avisarError: jest.fn(),
}));

jest.mock('../src/utils/sesion', () => ({
  abrirMenuCuenta: jest.fn(),
}));

const mockNavigate = jest.fn();

import client from '../src/api/client';
import {
  getEmpresa,
  getRol,
  getUsuario,
} from '../src/store/authStore';
import { avisarError } from '../src/utils/errores';
import { abrirMenuCuenta } from '../src/utils/sesion';
import HomeScreen from '../src/screens/HomeScreen';

const EMPRESA = {
  id: 3,
  nombre: 'Tienda Central',
};

const RESUMEN = {
  ingresos: 120000,
  gastos: 45000,
  balance: 75000,
  balanceTotal: 98000,
};

const FONDO = {
  balance: 18000,
  recuperado: 22000,
  usado: 4000,
  financiado_fuera: 1000,
  estado_historico: 'verificado',
};

const DISPONIBLE = {
  disponible: 65000,
  balance_caja: 98000,
  saldos_favor_clientes: 10000,
  reserva_fondo: 23000,
  requiere_revision: false,
  historico_confiable: true,
};

const DEUDAS = {
  totalPorCobrar: 33000,
  cantidadVentas: 4,
};

const SERVICIOS = {
  fechaInicio: '2026-01-01',
  servicios: [
    {
      nombre: 'Energia',
      vencidos: 1,
      pendientes: 2,
    },
    {
      nombre: 'Agua',
      vencidos: 0,
      pendientes: 1,
    },
  ],
};

const USUARIO = {
  id: 8,
  nombre: 'Usuario de prueba',
  es_superadmin: false,
};

const flushPromises = async () => {
  for (let i = 0; i < 12; i += 1) {
    await Promise.resolve();
  }
};

describe('HomeScreen', () => {
  let screen;
  let alertSpy;

  beforeEach(() => {
    jest.clearAllMocks();

    getEmpresa.mockResolvedValue(EMPRESA);
    getRol.mockResolvedValue('admin');
    getUsuario.mockResolvedValue(USUARIO);

    client.get.mockImplementation(async url => {
      if (url.startsWith('/caja/resumen?')) {
        return { data: { data: RESUMEN } };
      }

      if (url === '/caja/fondo-resumen') {
        return { data: { data: FONDO } };
      }

      if (url === '/caja/disponible-resumen') {
        return { data: { data: DISPONIBLE } };
      }

      if (url === '/deudas/resumen') {
        return { data: { data: DEUDAS } };
      }

      if (url === '/servicios-publicos') {
        return { data: { data: SERVICIOS } };
      }

      throw new Error(`GET no esperado: ${url}`);
    });

    client.post.mockResolvedValue({
      data: {
        data: {
          estado_historico: 'verificado',
          balance: 18000,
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
      screen = ReactTestRenderer.create(<HomeScreen />);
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
      throw new Error('No se encontro el boton esperado en HomeScreen.');
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  test('carga empresa, rol, usuario y todos los resumenes del inicio', async () => {
    await renderScreen();

    expect(getEmpresa).toHaveBeenCalled();
    expect(getRol).toHaveBeenCalled();
    expect(getUsuario).toHaveBeenCalled();

    expect(client.get).toHaveBeenCalledWith(
      '/caja/resumen?periodo=dia',
    );
    expect(client.get).toHaveBeenCalledWith('/caja/fondo-resumen');
    expect(client.get).toHaveBeenCalledWith('/caja/disponible-resumen');
    expect(client.get).toHaveBeenCalledWith('/deudas/resumen');
    expect(client.get).toHaveBeenCalledWith('/servicios-publicos');

    expect(contieneTexto('Tienda Central')).toBe(true);
    expect(contieneTexto('Balance actual')).toBe(true);
    expect(contieneTexto('Ingresos')).toBe(true);
    expect(contieneTexto('Gastos')).toBe(true);
    expect(contieneTexto('Total por cobrar')).toBe(true);
    expect(contieneTexto('Dinero disponible')).toBe(true);
    expect(contieneTexto('Fondo de repos')).toBe(true);
    expect(contieneTexto('Servicios')).toBe(true);
  });

  test('muestra el dinero disponible estimado cuando el historico requiere revision', async () => {
    client.get.mockImplementation(async url => {
      if (url.startsWith('/caja/resumen?')) {
        return { data: { data: RESUMEN } };
      }
      if (url === '/caja/fondo-resumen') {
        return { data: { data: FONDO } };
      }
      if (url === '/caja/disponible-resumen') {
        return {
          data: {
            data: {
              ...DISPONIBLE,
              requiere_revision: true,
              historico_confiable: false,
            },
          },
        };
      }
      if (url === '/deudas/resumen') {
        return { data: { data: DEUDAS } };
      }
      if (url === '/servicios-publicos') {
        return { data: { data: SERVICIOS } };
      }
      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();

    expect(contieneTexto('Dinero disponible estimado')).toBe(true);
    expect(contieneTexto('incompleto')).toBe(true);
  });

  test('notifica el error cuando falla la carga del resumen de Caja', async () => {
    const error = new Error('Error al cargar resumen de Caja');

    client.get.mockImplementation(async url => {
      if (url.startsWith('/caja/resumen?')) throw error;
      if (url === '/caja/fondo-resumen') {
        return { data: { data: FONDO } };
      }
      if (url === '/caja/disponible-resumen') {
        return { data: { data: DISPONIBLE } };
      }
      if (url === '/deudas/resumen') {
        return { data: { data: DEUDAS } };
      }
      if (url === '/servicios-publicos') {
        return { data: { data: SERVICIOS } };
      }
      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();

    expect(avisarError).toHaveBeenCalledWith(
      error,
      'No se pudo cargar el resumen.',
    );
  });

  test('muestra accesos de administrador y superadministrador segun sus permisos', async () => {
    getUsuario.mockResolvedValue({
      ...USUARIO,
      es_superadmin: true,
    });

    await renderScreen();

    expect(contieneTexto('Rentabilidad')).toBe(true);
    expect(contieneTexto('Usuarios')).toBe(true);
    expect(contieneTexto('Empresas')).toBe(true);
  });

  test('oculta las opciones administrativas para un empleado', async () => {
    getRol.mockResolvedValue('empleado');

    await renderScreen();

    expect(contieneTexto('Rentabilidad')).toBe(false);
    expect(contieneTexto('Usuarios')).toBe(false);
    expect(contieneTexto('Deudas')).toBe(true);
    expect(contieneTexto('Servicios')).toBe(true);

    expect(
      buscarBoton(texto => texto.includes('Reconstruir historico')),
    ).toBeUndefined();
  });

  test('navega a Caja, Deudas y Servicios Publicos desde sus tarjetas', async () => {
    await renderScreen();

    await pulsarBoton(
      texto => texto.includes('Balance actual'),
    );

    expect(mockNavigate).toHaveBeenCalledWith('Caja');

    await pulsarBoton(
      texto => texto.includes('Total por cobrar'),
    );

    expect(mockNavigate).toHaveBeenCalledWith('Deudas');

    await pulsarBoton(
      texto => texto.includes('Energia:'),
    );

    expect(mockNavigate).toHaveBeenCalledWith('ServiciosPublicos');
  });

  test('oculta el acceso directo a servicios cuando no hay fecha de inicio', async () => {
    client.get.mockImplementation(async url => {
      if (url.startsWith('/caja/resumen?')) {
        return { data: { data: RESUMEN } };
      }
      if (url === '/caja/fondo-resumen') {
        return { data: { data: FONDO } };
      }
      if (url === '/caja/disponible-resumen') {
        return { data: { data: DISPONIBLE } };
      }
      if (url === '/deudas/resumen') {
        return { data: { data: DEUDAS } };
      }
      if (url === '/servicios-publicos') {
        return {
          data: {
            data: {
              fechaInicio: null,
              servicios: [],
            },
          },
        };
      }
      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();

    expect(
      buscarBoton(texto => texto.includes('Energia:')),
    ).toBeUndefined();
  });

  test('cambia el periodo y vuelve a consultar el resumen de Caja', async () => {
    await renderScreen();

    const filtro = screen.root.findByProps({
      testID: 'filtro-periodo',
    });

    await ReactTestRenderer.act(async () => {
      filtro.props.onPress();
      await flushPromises();
    });

    expect(client.get).toHaveBeenCalledWith(
      '/caja/resumen?periodo=mes',
    );

    expect(contieneTexto('Resumen de el mes')).toBe(true);
  });

  test('abre el menu de cuenta al pulsar el acceso correspondiente', async () => {
    await renderScreen();

    await pulsarBoton(texto => texto.includes('Cuenta'));

    expect(abrirMenuCuenta).toHaveBeenCalledTimes(1);
  });

  test('solicita confirmacion antes de reconstruir el fondo y actualiza sus resumenes', async () => {
    await renderScreen();

    await pulsarBoton(
      texto => texto.includes('Reconstruir') && texto.includes('fondo'),
    );

    const llamada = alertSpy.mock.calls.find(
      ([titulo]) => titulo.startsWith('Reconstruir fondo'),
    );

    expect(llamada).toBeDefined();
    expect(client.post).not.toHaveBeenCalled();

    const confirmar = llamada[2].find(
      opcion => opcion.text === 'Reconstruir',
    );

    await ReactTestRenderer.act(async () => {
      await confirmar.onPress();
      await flushPromises();
    });

    expect(client.post).toHaveBeenCalledWith(
      '/caja/fondo-reconstruir',
    );

    expect(client.get).toHaveBeenCalledWith('/caja/fondo-resumen');
    expect(client.get).toHaveBeenCalledWith('/caja/disponible-resumen');

    expect(alertSpy).toHaveBeenCalledWith(
      'Fondo actualizado',
      expect.stringContaining('verificado'),
    );
  });

  test('notifica el error si falla la reconstruccion del fondo', async () => {
    const error = new Error('Error al reconstruir el fondo');

    client.post.mockRejectedValue(error);

    await renderScreen();

    await pulsarBoton(
      texto => texto.includes('Reconstruir') && texto.includes('fondo'),
    );

    const llamada = alertSpy.mock.calls.find(
      ([titulo]) => titulo.startsWith('Reconstruir fondo'),
    );

    const confirmar = llamada[2].find(
      opcion => opcion.text === 'Reconstruir',
    );

    await ReactTestRenderer.act(async () => {
      await confirmar.onPress();
      await flushPromises();
    });

    expect(avisarError).toHaveBeenCalledWith(
      error,
      'No se pudo reconstruir el hist\u00F3rico del fondo.',
    );
  });
});