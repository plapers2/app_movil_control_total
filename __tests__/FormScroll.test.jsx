import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Text,
} from 'react-native';

import FormScroll from '../src/components/FormScroll';

describe('FormScroll', () => {
  let screen;

  afterEach(() => {
    if (screen) {
      ReactTestRenderer.act(() => {
        screen.unmount();
      });
      screen = null;
    }
  });

  const renderForm = children => {
    ReactTestRenderer.act(() => {
      screen = ReactTestRenderer.create(
        <FormScroll>{children}</FormScroll>,
      );
    });

    return screen;
  };

  test('envuelve el formulario en KeyboardAvoidingView y ScrollView', () => {
    renderForm(<Text>Contenido del formulario</Text>);

    expect(screen.root.findAllByType(KeyboardAvoidingView)).toHaveLength(1);
    expect(screen.root.findAllByType(ScrollView)).toHaveLength(1);
  });

  test('configura el contenedor para ocupar todo el espacio disponible', () => {
    renderForm(<Text>Formulario</Text>);

    const contenedor = screen.root.findByType(KeyboardAvoidingView);

    expect(contenedor.props.style).toEqual({ flex: 1 });
  });

  test('configura el comportamiento del teclado segun la plataforma', () => {
    renderForm(<Text>Formulario</Text>);

    const contenedor = screen.root.findByType(KeyboardAvoidingView);

    expect(contenedor.props.behavior).toBe(
      Platform.OS === 'ios' ? 'padding' : undefined,
    );
  });

  test('configura el ScrollView para permitir interacciones con el teclado', () => {
    renderForm(<Text>Formulario</Text>);

    const scroll = screen.root.findByType(ScrollView);

    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    expect(scroll.props.contentContainerStyle).toEqual({
      paddingBottom: 40,
    });
  });

  test('renderiza correctamente todos los elementos hijos recibidos', () => {
    renderForm(
      <>
        <Text>Nombre del producto</Text>
        <Text>Precio de venta</Text>
        <Text>Cantidad disponible</Text>
      </>,
    );

    const textos = screen.root.findAllByType(Text).map(
      nodo => nodo.props.children,
    );

    expect(textos).toEqual([
      'Nombre del producto',
      'Precio de venta',
      'Cantidad disponible',
    ]);
  });
});