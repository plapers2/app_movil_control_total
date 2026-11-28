import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

jest.mock('../src/api/client', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
}));

jest.mock('../src/utils/date', () => ({
  getFechaHoyLocal: jest.fn(() => '2026-11-28'),
  fmtFecha: jest.fn(fecha => `Fecha ${fecha}`),
}));

jest.mock('../src/components/CalendarioRango', () => {
  const React = require('react');
  const { View, Text, TouchableOpacity } = require('react-native');

  return ({ visible, desde, hasta, minFecha, onApply, onClose }) =>
    visible
      ? React.createElement(
          View,
          {
            testID: 'calendario-rango',
            desde,
            hasta,
            minFecha,
          },
          React.createElement(
            Text,
            null,
            `Minima: ${minFecha || 'sin limite'}`,
          ),
          React.createElement(
            TouchableOpacity,
            {
              testID: 'aplicar-rango',
              onPress: () =>
                onApply({
                  desde: '2026-11-01',
                  hasta: '2026-11-15',
                }),
            },
            React.createElement(Text, null, 'Aplicar rango'),
          ),
          React.createElement(
            TouchableOpacity,
            {
              testID: 'cerrar-calendario',
              onPress: onClose,
            },
            React.createElement(Text, null, 'Cancelar rango'),
          ),
        )
      : null;
});

import client from '../src/api/client';
import { getFechaHoyLocal, fmtFecha } from '../src/utils/date';
import FiltroPeriodo from '../src/components/FiltroPeriodo';

const flushPromises = async () => {
  for (let i = 0; i < 12; i += 1) {
    await Promise.resolve();
  }
};

describe('FiltroPeriodo', () => {
  let screen;
  let onChange;

  beforeEach(() => {
    jest.clearAllMocks();

    onChange = jest.fn();

    client.get.mockResolvedValue({
      data: {
        data: { fecha: '2026-01-10' },
      },
    });
  });

  afterEach(() => {
    if (screen) {
      ReactTestRenderer.act(() => {
        screen.unmount();
      });
      screen = null;
    }
  });

  const renderScreen = async ({
    periodo = 'dia',
    modulo,
  } = {}) => {
    await ReactTestRenderer.act(async () => {
      screen = ReactTestRenderer.create(
        <FiltroPeriodo
          periodo={periodo}
          modulo={modulo}
          onChange={onChange}
        />,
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
      throw new Error('No se encontro el boton esperado en FiltroPeriodo.');
    }

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
      await flushPromises();
    });
  };

  test('muestra las cinco opciones de periodo y marca el periodo inicial', async () => {
    await renderScreen({ periodo: 'dia' });

    const botones = screen.root.findAllByType(TouchableOpacity);

    expect(botones).toHaveLength(5);
    expect(screen.root.findAllByType(Text).map(textoCompleto)).toHaveLength(5);
    expect(onChange).not.toHaveBeenCalled();
    expect(client.get).not.toHaveBeenCalled();
    expect(getFechaHoyLocal).toHaveBeenCalled();
  });

  test('notifica el cambio al seleccionar dia, semana, mes y total', async () => {
    await renderScreen();

    await pulsarBoton(texto => texto === 'Semana');
    await pulsarBoton(texto => texto === 'Mes');
    await pulsarBoton(texto => texto === 'Total');

    expect(onChange).toHaveBeenNthCalledWith(1, {
      periodo: 'semana',
    });
    expect(onChange).toHaveBeenNthCalledWith(2, {
      periodo: 'mes',
    });
    expect(onChange).toHaveBeenNthCalledWith(3, {
      periodo: 'total',
    });

    expect(client.get).not.toHaveBeenCalled();
  });

  test('selecciona el periodo dia sin abrir el calendario', async () => {
    await renderScreen({ periodo: 'mes' });

    await pulsarBoton(texto => texto.toLowerCase().includes('d'));

    expect(onChange).toHaveBeenCalledWith({
      periodo: 'dia',
    });

    expect(client.get).not.toHaveBeenCalled();
  });

  test('consulta la fecha del primer registro al abrir un rango personalizado', async () => {
    await renderScreen({ periodo: 'dia', modulo: 'ventas' });

    await pulsarBoton(texto => texto === 'Rango');

    expect(client.get).toHaveBeenCalledWith(
      '/reportes/primer-registro',
      { params: { modulo: 'ventas' } },
    );

    const calendario = screen.root.findByProps({
      testID: 'calendario-rango',
    });

    expect(calendario.props.minFecha).toBe('2026-01-10');
    expect(onChange).not.toHaveBeenCalled();
  });

  test('aplica el rango seleccionado y comunica las fechas', async () => {
    await renderScreen();

    await pulsarBoton(texto => texto === 'Rango');

    const aplicar = screen.root.findByProps({
      testID: 'aplicar-rango',
    });

    await ReactTestRenderer.act(async () => {
      aplicar.props.onPress();
      await flushPromises();
    });

    expect(onChange).toHaveBeenCalledWith({
      periodo: 'rango',
      desde: '2026-11-01',
      hasta: '2026-11-15',
    });

    expect(
      screen.root.findAllByProps({
        testID: 'calendario-rango',
      }),
    ).toHaveLength(0);

    expect(fmtFecha).toHaveBeenCalledWith('2026-11-01');
    expect(fmtFecha).toHaveBeenCalledWith('2026-11-15');
  });

  test('cancela el calendario sin activar el rango cuando no se ha aplicado', async () => {
    await renderScreen({ periodo: 'dia' });

    await pulsarBoton(texto => texto === 'Rango');

    const cancelar = screen.root.findByProps({
      testID: 'cerrar-calendario',
    });

    await ReactTestRenderer.act(async () => {
      cancelar.props.onPress();
      await flushPromises();
    });

    expect(
      screen.root.findAllByProps({
        testID: 'calendario-rango',
      }),
    ).toHaveLength(0);

    expect(onChange).not.toHaveBeenCalled();

    expect(
      buscarBoton(texto => texto === 'Cambiar'),
    ).toBeUndefined();
  });

  test('permite abrir nuevamente el calendario desde el rango aplicado', async () => {
    await renderScreen();

    await pulsarBoton(texto => texto === 'Rango');

    const aplicar = screen.root.findByProps({
      testID: 'aplicar-rango',
    });

    await ReactTestRenderer.act(async () => {
      aplicar.props.onPress();
      await flushPromises();
    });

    await pulsarBoton(texto => texto === 'Cambiar');

    expect(client.get).toHaveBeenCalledTimes(2);

    expect(
      screen.root.findByProps({
        testID: 'calendario-rango',
      }).props.minFecha,
    ).toBe('2026-01-10');
  });

  test('consulta el primer registro sin modulo cuando no se proporciona uno', async () => {
    await renderScreen();

    await pulsarBoton(texto => texto === 'Rango');

    expect(client.get).toHaveBeenCalledWith(
      '/reportes/primer-registro',
      { params: undefined },
    );
  });

  test('permite abrir el calendario aunque falle la consulta del primer registro', async () => {
    client.get.mockRejectedValue(new Error('Error de consulta'));

    await renderScreen();
    await pulsarBoton(texto => texto === 'Rango');

    expect(
      screen.root.findByProps({
        testID: 'calendario-rango',
      }),
    ).toBeDefined();

    expect(
      screen.root.findByProps({
        testID: 'calendario-rango',
      }).props.minFecha,
    ).toBeNull();

    expect(onChange).not.toHaveBeenCalled();
  });

  test('mantiene el rango visible cuando se monta con ese periodo inicial', async () => {
    await renderScreen({ periodo: 'rango' });

    expect(
      buscarBoton(texto => texto === 'Cambiar'),
    ).toBeDefined();

    expect(
      screen.root.findAllByProps({
        testID: 'calendario-rango',
      }),
    ).toHaveLength(0);

    expect(onChange).not.toHaveBeenCalled();
  });
});