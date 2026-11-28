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

jest.mock('../src/components/FormScroll', () => {
  const React = require('react');
  const { View } = require('react-native');

  return ({ children }) => React.createElement(View, null, children);
});

jest.mock('../src/components/KeyboardView', () => {
  const React = require('react');
  const { View } = require('react-native');

  return ({ children }) => React.createElement(View, null, children);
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
import ClientesScreen from '../src/screens/ClientesScreen';

const CLIENTES = [
  {
    id: 1,
    nombre: 'Ana Pérez',
    telefono: '3001234567',
    direccion: 'Centro',
    notas: 'Cliente frecuente',
    saldo_favor: 5000,
    activo: true,
  },
  {
    id: 2,
    nombre: 'Carlos Ruiz',
    telefono: '3109876543',
    direccion: 'Norte',
    notas: '',
    saldo_favor: 0,
    activo: true,
  },
  {
    id: 3,
    nombre: 'Cliente inactivo',
    telefono: '3200000000',
    direccion: 'Sur',
    notas: '',
    saldo_favor: 0,
    activo: false,
  },
];

const flushPromises = async () => {
  for (let i = 0; i < 12; i += 1) {
    await Promise.resolve();
  }
};

describe('ClientesScreen', () => {
  let screen;
  let alertSpy;

  beforeEach(() => {
    jest.clearAllMocks();

    getRol.mockResolvedValue('admin');

    client.get.mockImplementation(async url => {
      if (url === '/clientes') {
        return { data: { data: CLIENTES } };
      }

      if (url.endsWith('/saldo')) {
        return {
          data: {
            data: {
              saldo_favor: 5000,
              movimientos: [],
            },
          },
        };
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
      screen = ReactTestRenderer.create(<ClientesScreen />);
      await flushPromises();
    });

    return screen;
  };

  const pulsarBoton = async predicate => {
    const boton = screen.root
      .findAllByType(TouchableOpacity)
      .find(item =>
        item.findAllByType(Text).some(texto => {
          const contenido = texto.props.children;
          return typeof contenido === 'string' && predicate(contenido);
        }),
      );

    if (!boton) {
      throw new Error('No se encontró el botón esperado en ClientesScreen.');
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  const pulsarAccionCliente = async (emoji, nombre) => {
    const tarjeta = screen.root
      .findAllByType(TouchableOpacity)
      .find(boton =>
        boton.findAllByType(Text).some(
          texto => texto.props.children === nombre,
        ),
      );

    if (!tarjeta) {
      throw new Error(`No se encontró la tarjeta de ${nombre}.`);
    }

    const boton = tarjeta
      .findAllByType(TouchableOpacity)
      .filter(item => item !== tarjeta)
      .find(item =>
        item.findAllByType(Text).some(
          texto => texto.props.children === emoji,
        ),
      );

    if (!boton) {
      throw new Error(`No se encontró la acción ${emoji} de ${nombre}.`);
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  const buscarInput = predicate =>
    screen.root.findAllByType(TextInput).find(predicate);

  const buscarInputsFormulario = () =>
    screen.root.findAllByType(TextInput).filter(
      input =>
        !String(input.props.placeholder || '').startsWith(
          'Buscar por nombre',
        ),
    );

  test('carga los clientes activos y consulta el rol', async () => {
    await renderScreen();

    expect(client.get).toHaveBeenCalledWith('/clientes');
    expect(getRol).toHaveBeenCalled();

    const lista = screen.root.findByType(FlatList);

    expect(lista.props.data.map(item => item.nombre)).toEqual([
      'Ana Pérez',
      'Carlos Ruiz',
    ]);

    expect(
      screen.root.findAllByType(Text).some(
        item => item.props.children === 'Cliente inactivo',
      ),
    ).toBe(false);
  });

  test('notifica el error cuando no se pueden cargar los clientes', async () => {
    const error = new Error('Error de prueba al cargar clientes');
    client.get.mockRejectedValue(error);

    await renderScreen();

    expect(avisarError).toHaveBeenCalledWith(
      error,
      'No se pudieron cargar los clientes.',
    );
  });

  test('filtra los clientes por nombre', async () => {
    await renderScreen();

    const input = buscarInput(campo =>
      String(campo.props.placeholder || '').startsWith(
        'Buscar por nombre',
      ),
    );

    expect(input).toBeDefined();

    await ReactTestRenderer.act(async () => {
      input.props.onChangeText('Carlos');
      await flushPromises();
    });

    const lista = screen.root.findByType(FlatList);

    expect(lista.props.data.map(item => item.nombre)).toEqual([
      'Carlos Ruiz',
    ]);
  });

  test('crea un cliente con los datos del formulario', async () => {
    await renderScreen();
    await pulsarBoton(texto => texto.includes('Nuevo'));

    const inputs = buscarInputsFormulario();

    expect(inputs).toHaveLength(4);

    await ReactTestRenderer.act(async () => {
      inputs[0].props.onChangeText('Nuevo cliente');
      inputs[1].props.onChangeText('3011111111');
      inputs[2].props.onChangeText('Barrio Centro');
      inputs[3].props.onChangeText('Primera compra');
    });

    await pulsarBoton(texto => texto === 'Guardar');

    expect(client.post).toHaveBeenCalledWith('/clientes', {
      nombre: 'Nuevo cliente',
      telefono: '3011111111',
      direccion: 'Barrio Centro',
      notas: 'Primera compra',
    });
  });

  test('impide crear un cliente sin nombre', async () => {
    await renderScreen();
    await pulsarBoton(texto => texto.includes('Nuevo'));
    await pulsarBoton(texto => texto === 'Guardar');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'El nombre es requerido.',
    );

    expect(client.post).not.toHaveBeenCalled();
  });

  test('muestra el error cuando el servidor rechaza la creación', async () => {
    client.post.mockRejectedValue({
      response: {
        data: { message: 'El teléfono ya está registrado.' },
      },
    });

    await renderScreen();
    await pulsarBoton(texto => texto.includes('Nuevo'));

    const inputs = buscarInputsFormulario();

    await ReactTestRenderer.act(async () => {
      inputs[0].props.onChangeText('Nuevo cliente');
    });

    await pulsarBoton(texto => texto === 'Guardar');

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'El teléfono ya está registrado.',
    );
  });

  test('edita un cliente y envía los datos actualizados', async () => {
    await renderScreen();
    await pulsarAccionCliente('✏️', 'Ana Pérez');

    expect(
      screen.root.findAllByType(Text).some(
        item => item.props.children === 'Editar cliente',
      ),
    ).toBe(true);

    const nombre = buscarInput(
      campo => campo.props.value === 'Ana Pérez',
    );

    expect(nombre).toBeDefined();

    await ReactTestRenderer.act(async () => {
      nombre.props.onChangeText('Ana Pérez actualizada');
    });

    await pulsarBoton(texto => texto === 'Guardar');

    expect(client.put).toHaveBeenCalledWith('/clientes/1', {
      nombre: 'Ana Pérez actualizada',
      telefono: '3001234567',
      direccion: 'Centro',
      notas: 'Cliente frecuente',
    });
  });

  test('solicita confirmación antes de desactivar un cliente', async () => {
    await renderScreen();
    await pulsarAccionCliente('🗑', 'Ana Pérez');

    expect(alertSpy).toHaveBeenCalledWith(
      'Desactivar',
      expect.stringContaining('Ana Pérez'),
      expect.any(Array),
    );

    expect(client.delete).not.toHaveBeenCalled();
  });

  test('desactiva el cliente al confirmar la acción', async () => {
    await renderScreen();
    await pulsarAccionCliente('🗑', 'Ana Pérez');

    const acciones = alertSpy.mock.calls[0][2];

    await ReactTestRenderer.act(async () => {
      await acciones[1].onPress();
      await flushPromises();
    });

    expect(client.delete).toHaveBeenCalledWith('/clientes/1');
  });

  test('oculta las acciones de administración para empleados', async () => {
    getRol.mockResolvedValue('empleado');

    await renderScreen();

    const iconos = screen.root
      .findAllByType(Text)
      .map(item => item.props.children);

    expect(iconos).not.toContain('✏️');
    expect(iconos).not.toContain('🗑');
  });

  test('carga la ficha y consulta el saldo del cliente', async () => {
    await renderScreen();
    await pulsarBoton(texto => texto === 'Ana Pérez');

    expect(client.get).toHaveBeenCalledWith('/clientes/1/saldo');

    expect(
      screen.root.findAllByType(Text).some(
        item => item.props.children === '$5.000',
      ),
    ).toBe(true);
  });

  test('impide registrar un saldo a favor con monto cero', async () => {
    await renderScreen();
    await pulsarBoton(texto => texto === 'Ana Pérez');

    const monto = buscarInput(campo => campo.props.placeholder === '0');
    expect(monto).toBeDefined();

    await ReactTestRenderer.act(async () => {
      monto.props.onChangeText('0');
    });

    await pulsarBoton(texto => texto.includes('Dejar saldo a favor'));

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'Ingresa un monto válido.',
    );
    expect(client.post).not.toHaveBeenCalled();
  });

  test('registra un saldo a favor con nota y sin movimiento en Caja', async () => {
    await renderScreen();
    await pulsarBoton(texto => texto === 'Ana Pérez');

    const monto = buscarInput(campo => campo.props.placeholder === '0');
    const nota = buscarInput(campo =>
      String(campo.props.placeholder || '').startsWith('Ej:'),
    );

    expect(monto).toBeDefined();
    expect(nota).toBeDefined();

    await ReactTestRenderer.act(async () => {
      monto.props.onChangeText('2500');
      nota.props.onChangeText('Abono de prueba');
    });

    await pulsarBoton(texto =>
      texto.includes('Registrar el dinero en caja'),
    );

    await pulsarBoton(texto => texto.includes('Dejar saldo a favor'));

    expect(client.post).toHaveBeenCalledWith('/clientes/1/saldo', {
      monto: 2500,
      nota: 'Abono de prueba',
      fecha: '2026-11-28',
      registrar_en_caja: false,
    });
  });

  test('impide devolver más dinero que el saldo disponible', async () => {
    await renderScreen();
    await pulsarBoton(texto => texto === 'Ana Pérez');

    const monto = buscarInput(campo => campo.props.placeholder === '0');
    expect(monto).toBeDefined();

    await ReactTestRenderer.act(async () => {
      monto.props.onChangeText('5001');
    });

    await pulsarBoton(texto =>
      texto.includes('Devolver dinero al cliente'),
    );

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No puedes devolver más que el saldo.',
    );
    expect(client.post).not.toHaveBeenCalled();
  });

  test('registra la devolución de dinero por la ruta correspondiente', async () => {
    await renderScreen();
    await pulsarBoton(texto => texto === 'Ana Pérez');

    const monto = buscarInput(campo => campo.props.placeholder === '0');
    const nota = buscarInput(campo =>
      String(campo.props.placeholder || '').startsWith('Ej:'),
    );

    await ReactTestRenderer.act(async () => {
      monto.props.onChangeText('2000');
      nota.props.onChangeText('Devolución solicitada');
    });

    await pulsarBoton(texto =>
      texto.includes('Devolver dinero al cliente'),
    );

    expect(client.post).toHaveBeenCalledWith(
      '/clientes/1/saldo/devolucion',
      {
        monto: 2000,
        nota: 'Devolución solicitada',
        fecha: '2026-11-28',
        registrar_en_caja: true,
      },
    );
  });

  test('notifica el error al consultar el saldo del cliente', async () => {
    const error = new Error('Error de prueba al consultar saldo');

    client.get.mockImplementation(async url => {
      if (url === '/clientes') {
        return { data: { data: CLIENTES } };
      }

      if (url === '/clientes/1/saldo') {
        throw error;
      }

      throw new Error(`GET no esperado: ${url}`);
    });

    await renderScreen();
    await pulsarBoton(texto => texto === 'Ana Pérez');

    expect(avisarError).toHaveBeenCalledWith(
      error,
      'No se pudo cargar el saldo del cliente.',
    );
  });

  test('muestra el error si el servidor rechaza un movimiento de saldo', async () => {
    client.post.mockRejectedValue({
      response: {
        data: { message: 'No se pudo registrar el abono.' },
      },
    });

    await renderScreen();
    await pulsarBoton(texto => texto === 'Ana Pérez');

    const monto = buscarInput(campo => campo.props.placeholder === '0');
    expect(monto).toBeDefined();

    await ReactTestRenderer.act(async () => {
      monto.props.onChangeText('1500');
    });

    await pulsarBoton(texto => texto.includes('Dejar saldo a favor'));

    expect(alertSpy).toHaveBeenCalledWith(
      'Error',
      'No se pudo registrar el abono.',
    );
  });
});