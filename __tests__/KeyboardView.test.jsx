import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
} from 'react-native';

import KeyboardView from '../src/components/KeyboardView';

describe('KeyboardView', () => {
  let screen;

  afterEach(() => {
    if (screen) {
      ReactTestRenderer.act(() => {
        screen.unmount();
      });
      screen = null;
    }
  });

  const renderKeyboardView = children => {
    ReactTestRenderer.act(() => {
      screen = ReactTestRenderer.create(
        <KeyboardView>{children}</KeyboardView>,
      );
    });

    return screen;
  };

  test('envuelve el contenido en un unico KeyboardAvoidingView', () => {
    renderKeyboardView(<Text>Contenido del modal</Text>);

    expect(
      screen.root.findAllByType(KeyboardAvoidingView),
    ).toHaveLength(1);
  });

  test('configura el contenedor para ocupar todo el espacio disponible', () => {
    renderKeyboardView(<Text>Contenido</Text>);

    const contenedor = screen.root.findByType(KeyboardAvoidingView);

    expect(contenedor.props.style).toEqual({ flex: 1 });
  });

  test('configura el comportamiento del teclado segun la plataforma', () => {
    renderKeyboardView(<Text>Contenido</Text>);

    const contenedor = screen.root.findByType(KeyboardAvoidingView);

    expect(contenedor.props.behavior).toBe(
      Platform.OS === 'ios' ? 'padding' : undefined,
    );
  });

  test('conserva todos los elementos hijos recibidos', () => {
    renderKeyboardView(
      <>
        <Text>Informacion del producto</Text>
        <Text>Detalle de la operacion</Text>
        <Text>Botones del formulario</Text>
      </>,
    );

    const textos = screen.root.findAllByType(Text).map(
      nodo => nodo.props.children,
    );

    expect(textos).toEqual([
      'Informacion del producto',
      'Detalle de la operacion',
      'Botones del formulario',
    ]);
  });

  test('no agrega un ScrollView adicional al contenido recibido', () => {
    renderKeyboardView(
      <>
        <Text>Contenido del modal</Text>
        <ScrollView>
          <Text>Desplazamiento propio</Text>
        </ScrollView>
      </>,
    );

    expect(screen.root.findAllByType(ScrollView)).toHaveLength(1);

    expect(
      screen.root.findAllByType(Text).map(nodo => nodo.props.children),
    ).toEqual([
      'Contenido del modal',
      'Desplazamiento propio',
    ]);
  });
});