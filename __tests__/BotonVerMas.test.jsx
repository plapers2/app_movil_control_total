import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  ActivityIndicator,
  Text,
  TouchableOpacity,
} from 'react-native';

import BotonVerMas from '../src/components/BotonVerMas';

describe('BotonVerMas', () => {
  let screen;
  let onPress;

  beforeEach(() => {
    onPress = jest.fn();
  });

  afterEach(() => {
    if (screen) {
      ReactTestRenderer.act(() => {
        screen.unmount();
      });
      screen = null;
    }
  });

  const renderButton = ({
    visible = true,
    loading = false,
  } = {}) => {
    ReactTestRenderer.act(() => {
      screen = ReactTestRenderer.create(
        <BotonVerMas
          visible={visible}
          loading={loading}
          onPress={onPress}
        />,
      );
    });

    return screen;
  };

  const obtenerBoton = () =>
    screen.root.findByType(TouchableOpacity);

  test('no renderiza contenido cuando visible es false', () => {
    renderButton({ visible: false });

    expect(screen.toJSON()).toBeNull();
    expect(onPress).not.toHaveBeenCalled();
  });

  test('muestra el texto Ver mas cuando esta visible y no esta cargando', () => {
    renderButton();

    expect(
      screen.root.findAllByType(Text).map(nodo => nodo.props.children),
    ).toContain('Ver m\u00e1s');

    expect(screen.root.findAllByType(ActivityIndicator)).toHaveLength(0);
    expect(obtenerBoton().props.disabled).toBe(false);
  });

  test('ejecuta onPress al pulsar el boton', () => {
    renderButton();

    ReactTestRenderer.act(() => {
      obtenerBoton().props.onPress();
    });

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('muestra el indicador de carga cuando loading es true', () => {
    renderButton({ loading: true });

    const indicadores = screen.root.findAllByType(ActivityIndicator);

    expect(indicadores).toHaveLength(1);
    expect(indicadores[0].props.color).toBeDefined();
    expect(screen.root.findAllByType(Text)).toHaveLength(0);
  });

  test('deshabilita el boton mientras esta cargando', () => {
    renderButton({ loading: true });

    expect(obtenerBoton().props.disabled).toBe(true);
    expect(onPress).not.toHaveBeenCalled();
  });

  test('actualiza su contenido y habilita el boton al finalizar la carga', () => {
    renderButton({ loading: true });

    expect(screen.root.findAllByType(ActivityIndicator)).toHaveLength(1);
    expect(obtenerBoton().props.disabled).toBe(true);

    ReactTestRenderer.act(() => {
      screen.update(
        <BotonVerMas
          visible
          loading={false}
          onPress={onPress}
        />,
      );
    });

    expect(screen.root.findAllByType(ActivityIndicator)).toHaveLength(0);
    expect(
      screen.root.findAllByType(Text).map(nodo => nodo.props.children),
    ).toContain('Ver m\u00e1s');
    expect(obtenerBoton().props.disabled).toBe(false);

    ReactTestRenderer.act(() => {
      obtenerBoton().props.onPress();
    });

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});