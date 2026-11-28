import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  Alert,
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
  },
}));

jest.mock('../src/store/authStore', () => ({
  saveUsuario: jest.fn(),
  clearSession: jest.fn(),
}));

jest.mock('@react-navigation/native', () => ({
  CommonActions: {
    reset: jest.fn(config => ({
      type: 'RESET',
      payload: config,
    })),
  },
}));

import client from '../src/api/client';
import { saveUsuario, clearSession } from '../src/store/authStore';
import { CommonActions } from '@react-navigation/native';
import CambiarPasswordScreen from '../src/screens/CambiarPasswordScreen';

const USUARIO = {
  id: 8,
  nombre: 'Usuario de prueba',
  email: 'usuario@example.com',
  es_superadmin: false,
};

const EMPRESAS = [
  { id: 3, nombre: 'Empresa de prueba' },
];

const flushPromises = async () => {
  for (let i = 0; i < 12; i += 1) {
    await Promise.resolve();
  }
};

describe('CambiarPasswordScreen', () => {
  let screen;
  let alertSpy;
  let navigation;

  beforeEach(() => {
    jest.clearAllMocks();

    navigation = {
      replace: jest.fn(),
      dispatch: jest.fn(),
    };

    client.post.mockResolvedValue({
      data: { data: {} },
    });

    client.get.mockResolvedValue({
      data: {
        data: {
          usuario: USUARIO,
          empresas: EMPRESAS,
        },
      },
    });

    saveUsuario.mockResolvedValue(undefined);
    clearSession.mockResolvedValue(undefined);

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
        <CambiarPasswordScreen navigation={navigation} />,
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
        'No se encontro el boton esperado en CambiarPasswordScreen.',
      );
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  const cambiarCampo = async (indice, valor) => {
    const input = screen.root.findAllByType(TextInput)[indice];

    if (!input || typeof input.props.onChangeText !== 'function') {
      throw new Error(`No se encontro el campo de contrasena ${indice}.`);
    }

    await ReactTestRenderer.act(async () => {
      input.props.onChangeText(valor);
      await flushPromises();
    });
  };

  const llenarFormulario = async ({
    actual = 'Temporal123',
    nueva = 'NuevaClave123',
    confirmar = 'NuevaClave123',
  } = {}) => {
    await cambiarCampo(0, actual);
    await cambiarCampo(1, nueva);
    await cambiarCampo(2, confirmar);
  };

  test('muestra los campos y acciones para cambiar la contrasena', async () => {
    await renderScreen();

    expect(screen.root.findAllByType(TextInput)).toHaveLength(3);
    expect(
      screen.root.findAllByType(Text).some(
        texto => textoCompleto(texto).includes('Guardar'),
      ),
    ).toBe(true);
    expect(
      screen.root.findAllByType(Text).some(
        texto => textoCompleto(texto) === 'Salir',
      ),
    ).toBe(true);
  });

  test('impide continuar cuando faltan campos', async () => {
    await renderScreen();
    await pulsarBoton(texto => texto === 'Guardar');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Completa todos los campos.',
    );

    expect(client.post).not.toHaveBeenCalled();
    expect(client.get).not.toHaveBeenCalled();
  });

  test('rechaza una nueva contrasena con menos de ocho caracteres', async () => {
    await renderScreen();

    await llenarFormulario({
      nueva: '1234567',
      confirmar: '1234567',
    });

    await pulsarBoton(texto => texto === 'Guardar');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'La nueva contrase\u00F1a debe tener al menos 8 caracteres.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('rechaza cuando las nuevas contrasenas no coinciden', async () => {
    await renderScreen();

    await llenarFormulario({
      nueva: 'NuevaClave123',
      confirmar: 'OtraClave123',
    });

    await pulsarBoton(texto => texto === 'Guardar');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Las contrase\u00F1as nuevas no coinciden.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('cambia la contrasena, guarda el usuario y dirige a seleccionar empresa', async () => {
    await renderScreen();
    await llenarFormulario();

    await pulsarBoton(texto => texto === 'Guardar');

    expect(client.post).toHaveBeenCalledWith(
      '/auth/cambiar-password',
      {
        password_actual: 'Temporal123',
        password_nuevo: 'NuevaClave123',
      },
    );

    expect(client.get).toHaveBeenCalledWith('/auth/me');
    expect(saveUsuario).toHaveBeenCalledWith(USUARIO);

    expect(navigation.replace).toHaveBeenCalledWith(
      'SelectEmpresa',
      { empresas: EMPRESAS },
    );

    expect(navigation.dispatch).not.toHaveBeenCalled();
  });

  test('dirige al superadministrador cuando no tiene empresas asignadas', async () => {
    const usuarioSuperadmin = {
      ...USUARIO,
      es_superadmin: true,
    };

    client.get.mockResolvedValue({
      data: {
        data: {
          usuario: usuarioSuperadmin,
          empresas: [],
        },
      },
    });

    await renderScreen();
    await llenarFormulario();
    await pulsarBoton(texto => texto === 'Guardar');

    expect(saveUsuario).toHaveBeenCalledWith(usuarioSuperadmin);
    expect(navigation.replace).toHaveBeenCalledWith('Superadmin');
  });

  test('muestra el error del servidor cuando falla el cambio de contrasena', async () => {
    client.post.mockRejectedValue({
      response: {
        data: {
          message: 'La contrasena actual es incorrecta.',
        },
      },
    });

    await renderScreen();
    await llenarFormulario();
    await pulsarBoton(texto => texto === 'Guardar');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'La contrasena actual es incorrecta.',
    );

    expect(client.get).not.toHaveBeenCalled();
    expect(saveUsuario).not.toHaveBeenCalled();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  test('muestra un error si no puede recuperar los datos del usuario despues del cambio', async () => {
    client.get.mockRejectedValue({
      response: {
        data: {
          message: 'No se pudo recuperar la sesion actualizada.',
        },
      },
    });

    await renderScreen();
    await llenarFormulario();
    await pulsarBoton(texto => texto === 'Guardar');

    expect(client.post).toHaveBeenCalledWith(
      '/auth/cambiar-password',
      {
        password_actual: 'Temporal123',
        password_nuevo: 'NuevaClave123',
      },
    );

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No se pudo recuperar la sesion actualizada.',
    );

    expect(saveUsuario).not.toHaveBeenCalled();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  test('deshabilita el boton mientras se procesa el cambio de contrasena', async () => {
    let resolver;

    client.post.mockImplementation(
      () => new Promise(resolve => {
        resolver = resolve;
      }),
    );

    await renderScreen();
    await llenarFormulario();

    const boton = buscarBoton(texto => texto === 'Guardar');

    let cambio;

    await ReactTestRenderer.act(async () => {
      cambio = boton.props.onPress();
      await flushPromises();
    });

    const botonActual = buscarBoton(
      texto => texto === 'Guardando...',
    );

    expect(botonActual).toBeDefined();
    expect(botonActual.props.disabled).toBe(true);

    await ReactTestRenderer.act(async () => {
      resolver({ data: { data: {} } });
      await cambio;
      await flushPromises();
    });

    expect(navigation.replace).toHaveBeenCalledWith(
      'SelectEmpresa',
      { empresas: EMPRESAS },
    );
  });

  test('cierra la sesion y restablece la navegacion hacia Login al salir', async () => {
    await renderScreen();
    await pulsarBoton(texto => texto === 'Salir');

    expect(clearSession).toHaveBeenCalledTimes(1);

    expect(CommonActions.reset).toHaveBeenCalledWith({
      index: 0,
      routes: [{ name: 'Login' }],
    });

    expect(navigation.dispatch).toHaveBeenCalledWith(
      CommonActions.reset.mock.results[0].value,
    );
  });
});