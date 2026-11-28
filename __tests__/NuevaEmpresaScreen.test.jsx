import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  Alert,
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
  },
}));

jest.mock('../src/components/KeyboardView', () => {
  const React = require('react');
  const { View } = require('react-native');
  return ({ children }) => React.createElement(View, null, children);
});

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

import client from '../src/api/client';
import NuevaEmpresaScreen from '../src/screens/NuevaEmpresaScreen';

const USUARIOS = [
  {
    id: 21,
    nombre: 'Administrador Existente',
    email: 'admin@example.com',
  },
  {
    id: 22,
    nombre: 'Segundo Administrador',
    email: 'segundo@example.com',
  },
];

const flushPromises = async () => {
  for (let i = 0; i < 12; i += 1) {
    await Promise.resolve();
  }
};

describe('NuevaEmpresaScreen', () => {
  let screen;
  let alertSpy;
  let navigation;

  beforeEach(() => {
    jest.clearAllMocks();

    navigation = { goBack: jest.fn() };

    client.get.mockResolvedValue({
      data: { data: USUARIOS },
    });

    client.post.mockResolvedValue({
      data: {
        data: {
          admin: {
            nombre: 'Ana Nueva',
            email: 'ana@example.com',
          },
          password_temporal: 'Temporal123',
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
      screen = ReactTestRenderer.create(
        <NuevaEmpresaScreen navigation={navigation} />,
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
      throw new Error('No se encontro el boton esperado en NuevaEmpresaScreen.');
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  const buscarInput = placeholder =>
    screen.root.findAllByType(TextInput).find(
      input => input.props.placeholder === placeholder,
    );

  const cambiarCampo = async (placeholder, valor) => {
    const input = buscarInput(placeholder);

    if (!input || typeof input.props.onChangeText !== 'function') {
      throw new Error(`No se encontro el campo ${placeholder}.`);
    }

    await ReactTestRenderer.act(async () => {
      input.props.onChangeText(valor);
      await flushPromises();
    });
  };

  const llenarEmpresa = async ({
    nombre = 'Empresa de prueba',
    descripcion = 'Sucursal principal',
  } = {}) => {
    await cambiarCampo('Nombre de la empresa', nombre);
    await cambiarCampo('Descripci\u00F3n (opcional)', descripcion);
  };

  const llenarAdminNuevo = async ({
    nombre = 'Ana Nueva',
    email = 'ana@example.com',
  } = {}) => {
    await cambiarCampo('Nombre del admin', nombre);
    await cambiarCampo('Email del admin', email);
  };

  const seleccionarAdminExistente = async nombre => {
    await pulsarBoton(texto => texto === 'Admin existente');

    await pulsarBoton(texto => texto === nombre);
  };

  test('muestra el formulario inicial para crear una empresa con administrador nuevo', async () => {
    await renderScreen();

    expect(contieneTexto('Nueva empresa')).toBe(true);
    expect(contieneTexto('Administrador')).toBe(true);
    expect(contieneTexto('Admin nuevo')).toBe(true);
    expect(contieneTexto('Admin existente')).toBe(true);
    expect(contieneTexto('Crear empresa')).toBe(true);

    expect(buscarInput('Nombre de la empresa')).toBeDefined();
    expect(buscarInput('Descripci\u00F3n (opcional)')).toBeDefined();
    expect(buscarInput('Nombre del admin')).toBeDefined();
    expect(buscarInput('Email del admin')).toBeDefined();

    expect(client.get).not.toHaveBeenCalled();
  });

  test('impide crear una empresa sin nombre', async () => {
    await renderScreen();

    await llenarAdminNuevo();
    await pulsarBoton(texto => texto === 'Crear empresa');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'El nombre de la empresa es requerido.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('rechaza un administrador nuevo sin nombre o con email invalido', async () => {
    await renderScreen();
    await llenarEmpresa();

    await llenarAdminNuevo({
      nombre: '   ',
      email: 'ana@example.com',
    });

    await pulsarBoton(texto => texto === 'Crear empresa');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Ingresa el nombre y un email v\u00E1lido para el admin.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('crea una empresa y muestra las credenciales temporales del administrador nuevo', async () => {
    await renderScreen();

    await llenarEmpresa({
      nombre: '  Empresa Nueva  ',
      descripcion: '  Sucursal principal  ',
    });

    await llenarAdminNuevo({
      nombre: '  Ana Nueva  ',
      email: '  ANA@EXAMPLE.COM  ',
    });

    await pulsarBoton(texto => texto === 'Crear empresa');

    expect(client.post).toHaveBeenCalledWith('/superadmin/empresas', {
      nombre: 'Empresa Nueva',
      descripcion: 'Sucursal principal',
      admin: {
        nombre: 'Ana Nueva',
        email: 'ANA@EXAMPLE.COM',
      },
    });

    const modal = screen.root.findByProps({
      testID: 'mock-credenciales-modal',
    });

    expect(modal).toBeDefined();
    expect(contieneTexto('ana@example.com')).toBe(true);
    expect(contieneTexto('Temporal123')).toBe(true);
  });

  test('cierra el modal de credenciales y regresa a la pantalla anterior', async () => {
    await renderScreen();

    await llenarEmpresa();
    await llenarAdminNuevo();
    await pulsarBoton(texto => texto === 'Crear empresa');

    await pulsarBoton(texto => texto === 'Cerrar');

    expect(navigation.goBack).toHaveBeenCalledTimes(1);
    expect(
      screen.root.findAll(
        node => node.props?.testID === 'mock-credenciales-modal',
      ),
    ).toHaveLength(0);
  });

  test('carga y muestra usuarios cuando se selecciona administrador existente', async () => {
    await renderScreen();

    await pulsarBoton(texto => texto === 'Admin existente');

    expect(client.get).toHaveBeenCalledWith('/superadmin/usuarios');
    expect(contieneTexto('Administrador Existente')).toBe(true);
    expect(contieneTexto('admin@example.com')).toBe(true);
    expect(contieneTexto('Segundo Administrador')).toBe(true);

    expect(
      buscarInput('Buscar por nombre o email'),
    ).toBeDefined();
    expect(buscarInput('Nombre del admin')).toBeUndefined();
  });

  test('filtra administradores existentes por nombre o correo', async () => {
    const usuarios = [
      ...USUARIOS,
      ...Array.from({ length: 8 }, (_, i) => ({
        id: 30 + i,
        nombre: `Usuario ${i + 1}`,
        email: `usuario${i + 1}@example.com`,
      })),
    ];

    client.get.mockResolvedValue({
      data: { data: usuarios },
    });

    await renderScreen();
    await pulsarBoton(texto => texto === 'Admin existente');

    expect(contieneTexto('Usuario 8')).toBe(false);

    await cambiarCampo(
      'Buscar por nombre o email',
      'usuario8@example.com',
    );

    expect(contieneTexto('Usuario 8')).toBe(true);
    expect(contieneTexto('Usuario 1')).toBe(false);
  });

  test('exige seleccionar un usuario antes de crear la empresa con administrador existente', async () => {
    await renderScreen();
    await llenarEmpresa();

    await pulsarBoton(texto => texto === 'Admin existente');

    await pulsarBoton(texto => texto === 'Crear empresa');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Selecciona un usuario como admin.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('crea una empresa asignando un administrador existente', async () => {
    client.post.mockResolvedValue({
      data: {
        data: {
          admin: {
            nombre: 'Administrador Existente',
            email: 'admin@example.com',
          },
        },
      },
    });

    await renderScreen();
    await llenarEmpresa({
      nombre: 'Sucursal Norte',
      descripcion: '',
    });

    await seleccionarAdminExistente('Administrador Existente');
    await pulsarBoton(texto => texto === 'Crear empresa');

    expect(client.post).toHaveBeenCalledWith('/superadmin/empresas', {
      nombre: 'Sucursal Norte',
      descripcion: undefined,
      admin: {
        usuarios_id: 21,
      },
    });

    expect(alertSpy).toHaveBeenCalledWith(
      'Empresa creada',
      'Administrador Existente ahora es admin de la empresa.',
      expect.any(Array),
    );

    const opciones = alertSpy.mock.calls.find(
      ([titulo]) => titulo === 'Empresa creada',
    )[2];

    await ReactTestRenderer.act(async () => {
      opciones[0].onPress();
      await flushPromises();
    });

    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  test('muestra un error cuando no se pueden cargar los usuarios existentes', async () => {
    client.get.mockRejectedValue(new Error('Error de carga'));

    await renderScreen();
    await pulsarBoton(texto => texto === 'Admin existente');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No se pudieron cargar los usuarios.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('muestra el mensaje del servidor cuando falla la creacion de la empresa', async () => {
    client.post.mockRejectedValue({
      response: {
        data: {
          message: 'No se puede registrar la empresa de prueba.',
        },
      },
    });

    await renderScreen();
    await llenarEmpresa();
    await llenarAdminNuevo();

    await pulsarBoton(texto => texto === 'Crear empresa');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No se puede registrar la empresa de prueba.',
    );

    expect(navigation.goBack).not.toHaveBeenCalled();
  });
});