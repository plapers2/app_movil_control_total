import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  Alert,
  FlatList,
  RefreshControl,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

jest.mock('../src/api/client', () => ({
  __esModule: true,
  default: {
    defaults: { baseURL: 'http://10.0.2.2:3000/api/' },
    get: jest.fn(),
    post: jest.fn(),
  },
}));

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: callback => {
    const React = require('react');
    React.useEffect(callback, [callback]);
  },
}));

jest.mock('../src/components/CredencialesModal', () => {
  const React = require('react');
  const { View, Text, TouchableOpacity } = require('react-native');

  return ({ visible, titulo, email, password, onClose }) =>
    visible
      ? React.createElement(
          View,
          { testID: 'mock-credenciales-modal' },
          React.createElement(Text, null, titulo),
          React.createElement(Text, null, email),
          React.createElement(Text, null, password),
          React.createElement(
            TouchableOpacity,
            { testID: 'cerrar-credenciales', onPress: onClose },
            React.createElement(Text, null, 'Cerrar'),
          ),
        )
      : null;
});

jest.mock('../src/utils/sesion', () => ({
  cerrarSesion: jest.fn(),
}));

import client from '../src/api/client';
import { cerrarSesion } from '../src/utils/sesion';
import SuperadminScreen from '../src/screens/SuperadminScreen';

const EMPRESAS = [
  {
    id: 1,
    nombre: 'Empresa activa',
    descripcion: 'Sucursal principal',
    activa: true,
    usuarios_empresas: [
      {
        id: 11,
        usuarios: {
          id: 21,
          nombre: 'Admin Pendiente',
          email: 'pendiente@example.com',
          debe_cambiar_password: true,
        },
      },
    ],
  },
  {
    id: 2,
    nombre: 'Empresa inactiva',
    descripcion: null,
    activa: false,
    usuarios_empresas: [],
  },
  {
    id: 3,
    nombre: 'Empresa con admin activo',
    descripcion: 'Segunda sucursal',
    activa: true,
    usuarios_empresas: [
      {
        id: 13,
        usuarios: {
          id: 23,
          nombre: 'Admin Activo',
          email: 'activo@example.com',
          debe_cambiar_password: false,
        },
      },
    ],
  },
];

const flushPromises = async () => {
  for (let i = 0; i < 12; i += 1) {
    await Promise.resolve();
  }
};

describe('SuperadminScreen', () => {
  let screen;
  let alertSpy;
  let navigation;

  beforeEach(() => {
    jest.clearAllMocks();

    navigation = {
      canGoBack: jest.fn(() => true),
      goBack: jest.fn(),
      navigate: jest.fn(),
    };

    client.get.mockResolvedValue({
      data: { data: EMPRESAS },
    });

    client.post.mockResolvedValue({
      data: {
        data: {
          usuario: { email: 'pendiente@example.com' },
          password_temporal: 'ClaveTemporal123',
        },
      },
    });

    cerrarSesion.mockResolvedValue(undefined);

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
        <SuperadminScreen navigation={navigation} />,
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
      throw new Error('No se encontro el boton esperado en SuperadminScreen.');
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  test('carga las empresas y muestra estados, descripciones y administradores', async () => {
    await renderScreen();

    expect(client.get).toHaveBeenCalledWith('/superadmin/empresas');

    const lista = screen.root.findByType(FlatList);

    expect(lista.props.data).toEqual(EMPRESAS);
    expect(contieneTexto('Empresas')).toBe(true);
    expect(contieneTexto('Empresa activa')).toBe(true);
    expect(contieneTexto('Empresa inactiva')).toBe(true);
    expect(contieneTexto('Sucursal principal')).toBe(true);
    expect(contieneTexto('Activa')).toBe(true);
    expect(contieneTexto('Inactiva')).toBe(true);
    expect(contieneTexto('Sin admin asignado')).toBe(true);
    expect(contieneTexto('Admin Pendiente')).toBe(true);
    expect(contieneTexto('pendiente@example.com')).toBe(true);
    expect(contieneTexto('Pendiente de primer ingreso')).toBe(true);
    expect(contieneTexto('Admin Activo')).toBe(true);
  });

  test('muestra el estado vacio cuando no hay empresas', async () => {
    client.get.mockResolvedValue({
      data: { data: [] },
    });

    await renderScreen();

    expect(
      screen.root.findAllByType(Text).some(
        texto => textoCompleto(texto) === 'Sin empresas creadas',
      ),
    ).toBe(true);
  });

  test('muestra un error cuando falla la carga de empresas', async () => {
    client.get.mockRejectedValue({
      response: {
        data: {
          message: 'No se pudieron cargar las empresas de prueba.',
        },
      },
    });

    await renderScreen();

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No se pudieron cargar las empresas de prueba.',
    );
  });

  test('no muestra una alerta si la carga falla porque debe cambiar la contrasena', async () => {
    client.get.mockRejectedValue({
      response: {
        data: {
          code: 'DEBE_CAMBIAR_PASSWORD',
          message: 'Debe cambiar su contrasena.',
        },
      },
    });

    await renderScreen();

    expect(alertSpy).not.toHaveBeenCalled();
    expect(screen.root.findByType(FlatList).props.data).toEqual([]);
  });

  test('navega al formulario de nueva empresa', async () => {
    await renderScreen();

    await pulsarBoton(
      texto => texto.includes('Nueva empresa'),
    );

    expect(navigation.navigate).toHaveBeenCalledWith('NuevaEmpresa');
  });

  test('actualiza el listado al ejecutar el gesto de refrescar', async () => {
    await renderScreen();

    const refresh = screen.root.findByType(RefreshControl);

    await ReactTestRenderer.act(async () => {
      await refresh.props.onRefresh();
      await flushPromises();
    });

    expect(client.get).toHaveBeenCalledTimes(2);
    expect(client.get).toHaveBeenLastCalledWith('/superadmin/empresas');
  });

  test('solicita confirmacion antes de generar una clave temporal', async () => {
    await renderScreen();

    await pulsarBoton(
      texto => texto === 'Generar clave temporal',
    );

    const llamada = alertSpy.mock.calls.find(
      ([titulo]) => titulo === 'Generar clave temporal',
    );

    expect(llamada).toBeDefined();
    expect(llamada[2]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ text: 'Cancelar' }),
        expect.objectContaining({ text: 'Generar' }),
      ]),
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('genera una clave temporal y muestra las credenciales', async () => {
    await renderScreen();

    await pulsarBoton(
      texto => texto === 'Generar clave temporal',
    );

    const llamada = alertSpy.mock.calls.find(
      ([titulo]) => titulo === 'Generar clave temporal',
    );

    const generar = llamada[2].find(
      opcion => opcion.text === 'Generar',
    );

    await ReactTestRenderer.act(async () => {
      await generar.onPress();
      await flushPromises();
    });

    expect(client.post).toHaveBeenCalledWith(
      '/superadmin/usuarios/21/password-temporal',
    );

    expect(
      screen.root.findByProps({
        testID: 'mock-credenciales-modal',
      }),
    ).toBeDefined();

    expect(contieneTexto('pendiente@example.com')).toBe(true);
    expect(contieneTexto('ClaveTemporal123')).toBe(true);
  });

  test('permite cerrar el modal de credenciales temporales', async () => {
    await renderScreen();

    await pulsarBoton(
      texto => texto === 'Generar clave temporal',
    );

    const llamada = alertSpy.mock.calls.find(
      ([titulo]) => titulo === 'Generar clave temporal',
    );

    const generar = llamada[2].find(
      opcion => opcion.text === 'Generar',
    );

    await ReactTestRenderer.act(async () => {
      await generar.onPress();
      await flushPromises();
    });

    await pulsarBoton(texto => texto === 'Cerrar');

    expect(
      screen.root.findAll(
        nodo => nodo.props?.testID === 'mock-credenciales-modal',
      ),
    ).toHaveLength(0);
  });

  test('muestra un error si no se puede generar la clave temporal', async () => {
    client.post.mockRejectedValue({
      response: {
        data: {
          message: 'No se pudo generar la clave de prueba.',
        },
      },
    });

    await renderScreen();

    await pulsarBoton(
      texto => texto === 'Generar clave temporal',
    );

    const llamada = alertSpy.mock.calls.find(
      ([titulo]) => titulo === 'Generar clave temporal',
    );

    const generar = llamada[2].find(
      opcion => opcion.text === 'Generar',
    );

    await ReactTestRenderer.act(async () => {
      await generar.onPress();
      await flushPromises();
    });

    expect(client.post).toHaveBeenCalledWith(
      '/superadmin/usuarios/21/password-temporal',
    );

    expect(alertSpy).toHaveBeenCalledWith(
      'No disponible',
      'No se pudo generar la clave de prueba.',
    );
  });

  test('permite regresar cuando la pantalla tiene historial de navegacion', async () => {
    await renderScreen();

    await pulsarBoton(texto => texto.includes('Volver'));

    expect(navigation.canGoBack).toHaveBeenCalled();
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
    expect(cerrarSesion).not.toHaveBeenCalled();
  });

  test('permite cerrar sesion cuando no hay pantalla anterior', async () => {
    navigation.canGoBack.mockReturnValue(false);

    await renderScreen();

    await pulsarBoton(texto => texto === 'Salir');

    expect(cerrarSesion).toHaveBeenCalledTimes(1);
    expect(navigation.goBack).not.toHaveBeenCalled();
  });
});