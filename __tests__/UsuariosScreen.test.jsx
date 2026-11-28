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
import UsuariosScreen from '../src/screens/UsuariosScreen';

const MIEMBROS = [
  {
    id: 41,
    usuarios: {
      nombre: 'Ana Prueba',
      email: 'ana@example.com',
    },
    roles: { nombre: 'admin' },
  },
  {
    id: 42,
    usuarios: {
      nombre: 'Carlos Empleado',
      email: 'carlos@example.com',
    },
    roles: { nombre: 'empleado' },
  },
];

const flushPromises = async () => {
  for (let i = 0; i < 12; i += 1) {
    await Promise.resolve();
  }
};

describe('UsuariosScreen', () => {
  let screen;
  let alertSpy;
  let navigation;

  beforeEach(() => {
    jest.clearAllMocks();

    navigation = { goBack: jest.fn() };

    client.get.mockResolvedValue({
      data: { data: MIEMBROS },
    });

    client.post.mockResolvedValue({
      data: { data: {} },
    });

    client.delete.mockResolvedValue({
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
        <UsuariosScreen navigation={navigation} />,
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
      throw new Error('No se encontro el boton esperado en UsuariosScreen.');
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

  const cambiarCampo = async (input, valor) => {
    if (!input || typeof input.props.onChangeText !== 'function') {
      throw new Error('No se encontro el campo esperado.');
    }

    await ReactTestRenderer.act(async () => {
      input.props.onChangeText(valor);
      await flushPromises();
    });
  };

  const abrirNuevoUsuario = () =>
    pulsarBoton(texto => texto.includes('Nuevo'));

  const llenarFormulario = async ({
    nombre = 'Usuario de prueba',
    email = 'usuario@example.com',
    password = 'Password123',
  } = {}) => {
    await cambiarCampo(
      buscarInput('Nombre completo'),
      nombre,
    );
    await cambiarCampo(
      buscarInput('correo@ejemplo.com'),
      email,
    );
    await cambiarCampo(
      buscarInput('M\u00EDnimo 8 caracteres'),
      password,
    );
  };

  const buscarTarjetaUsuario = email =>
    screen.root.findAllByType(View).find(vista =>
      vista.findAllByType(Text).some(
        texto => textoCompleto(texto).includes(email),
      ) &&
      vista.findAllByType(TouchableOpacity).length === 1,
    );

  test('carga los usuarios y muestra sus correos y roles', async () => {
    await renderScreen();

    expect(client.get).toHaveBeenCalledWith('/auth/usuarios');

    const lista = screen.root.findByType(FlatList);

    expect(lista.props.data).toEqual(MIEMBROS);
    expect(contieneTexto('Usuarios')).toBe(true);
    expect(contieneTexto('Ana Prueba')).toBe(true);
    expect(contieneTexto('ana@example.com')).toBe(true);
    expect(contieneTexto('admin')).toBe(true);
    expect(contieneTexto('Carlos Empleado')).toBe(true);
    expect(contieneTexto('empleado')).toBe(true);
  });

  test('muestra el estado vacio cuando no hay usuarios registrados', async () => {
    client.get.mockResolvedValue({
      data: { data: [] },
    });

    await renderScreen();

    expect(
      screen.root.findAllByType(Text).some(
        texto => textoCompleto(texto) === 'Sin usuarios registrados',
      ),
    ).toBe(true);
  });

  test('notifica el error cuando falla la carga de usuarios', async () => {
    const error = new Error('Error de prueba al cargar usuarios');

    client.get.mockRejectedValue(error);

    await renderScreen();

    expect(avisarError).toHaveBeenCalledWith(
      error,
      'No se pudieron cargar los usuarios.',
    );
  });

  test('abre el formulario y muestra el rol empleado seleccionado inicialmente', async () => {
    await renderScreen();
    await abrirNuevoUsuario();

    expect(contieneTexto('Nuevo usuario')).toBe(true);
    expect(contieneTexto('Nombre *')).toBe(true);
    expect(contieneTexto('Email *')).toBe(true);
    expect(contieneTexto('Crear usuario')).toBe(true);
    expect(contieneTexto('Empleado')).toBe(true);
    expect(contieneTexto('Admin')).toBe(true);
  });

  test('impide crear un usuario cuando faltan campos', async () => {
    await renderScreen();
    await abrirNuevoUsuario();
    await pulsarBoton(texto => texto === 'Crear usuario');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Todos los campos son requeridos.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('rechaza un correo con formato invalido', async () => {
    await renderScreen();
    await abrirNuevoUsuario();

    await llenarFormulario({
      email: 'correo-invalido',
    });

    await pulsarBoton(texto => texto === 'Crear usuario');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'El email no es v\u00E1lido.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('rechaza una contrasena con menos de ocho caracteres', async () => {
    await renderScreen();
    await abrirNuevoUsuario();

    await llenarFormulario({
      password: '1234567',
    });

    await pulsarBoton(texto => texto === 'Crear usuario');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'La contrase\u00F1a debe tener al menos 8 caracteres.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('crea un usuario con nombre y correo normalizados y rol administrador', async () => {
    await renderScreen();
    await abrirNuevoUsuario();

    await llenarFormulario({
      nombre: '  Ana Nueva  ',
      email: '  ANA.NUEVA@EXAMPLE.COM  ',
      password: 'Password123',
    });

    await pulsarBoton(texto => texto === 'Admin');
    await pulsarBoton(texto => texto === 'Crear usuario');

    expect(client.post).toHaveBeenCalledWith('/auth/usuarios', {
      nombre: 'Ana Nueva',
      email: 'ana.nueva@example.com',
      password: 'Password123',
      rol: 'admin',
    });

    expect(client.get).toHaveBeenCalledWith('/auth/usuarios');
  });

  test('muestra el error del servidor cuando falla la creacion', async () => {
    client.post.mockRejectedValue({
      response: {
        data: { message: 'El correo ya esta registrado.' },
      },
    });

    await renderScreen();
    await abrirNuevoUsuario();
    await llenarFormulario();

    await pulsarBoton(texto => texto === 'Crear usuario');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'El correo ya esta registrado.',
    );
  });

  test('solicita confirmacion antes de desactivar y elimina al confirmar', async () => {
    await renderScreen();

    const tarjeta = buscarTarjetaUsuario('ana@example.com');

    expect(tarjeta).toBeDefined();

    const botonEliminar = tarjeta.findAllByType(TouchableOpacity)[0];

    await ReactTestRenderer.act(async () => {
      botonEliminar.props.onPress();
      await flushPromises();
    });

    const llamada = alertSpy.mock.calls.find(
      ([titulo]) => titulo === 'Desactivar usuario',
    );

    expect(llamada).toBeDefined();
    expect(llamada[1]).toContain('Ana Prueba');
    expect(client.delete).not.toHaveBeenCalled();

    const acciones = llamada[2];

    expect(acciones).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ text: 'Cancelar' }),
        expect.objectContaining({ text: 'Desactivar' }),
      ]),
    );

    const confirmar = acciones.find(
      accion => accion.text === 'Desactivar',
    );

    await ReactTestRenderer.act(async () => {
      await confirmar.onPress();
      await flushPromises();
    });

    expect(client.delete).toHaveBeenCalledWith('/auth/usuarios/41');
    expect(client.get).toHaveBeenCalledWith('/auth/usuarios');
  });

  test('muestra un error si falla la desactivacion de un usuario', async () => {
    client.delete.mockRejectedValue({
      response: {
        data: { message: 'No se pudo desactivar el usuario de prueba.' },
      },
    });

    await renderScreen();

    const tarjeta = buscarTarjetaUsuario('carlos@example.com');
    expect(tarjeta).toBeDefined();

    const botonEliminar = tarjeta.findAllByType(TouchableOpacity)[0];

    await ReactTestRenderer.act(async () => {
      botonEliminar.props.onPress();
      await flushPromises();
    });

    const llamada = alertSpy.mock.calls.find(
      ([titulo]) => titulo === 'Desactivar usuario',
    );

    const confirmar = llamada[2].find(
      accion => accion.text === 'Desactivar',
    );

    await ReactTestRenderer.act(async () => {
      await confirmar.onPress();
      await flushPromises();
    });

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No se pudo desactivar el usuario de prueba.',
    );
  });

  test('regresa a la pantalla anterior desde el encabezado', async () => {
    await renderScreen();
    await pulsarBoton(texto => texto.includes('Volver'));

    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });
});