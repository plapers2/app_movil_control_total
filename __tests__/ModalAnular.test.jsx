import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  KeyboardAvoidingView,
  Modal,
  Text,
  TextInput,
  TouchableOpacity,
} from 'react-native';

import ModalAnular from '../src/components/ModalAnular';

describe('ModalAnular', () => {
  let screen;
  let onChangeMotivo;
  let onConfirmar;
  let onCerrar;

  beforeEach(() => {
    onChangeMotivo = jest.fn();
    onConfirmar = jest.fn();
    onCerrar = jest.fn();
  });

  afterEach(() => {
    if (screen) {
      ReactTestRenderer.act(() => {
        screen.unmount();
      });
      screen = null;
    }
  });

  const renderModal = (props = {}) => {
    const propiedades = {
      visible: true,
      titulo: 'Anular venta',
      descripcion: 'Indica el motivo de la anulacion.',
      placeholder: 'Escribe el motivo',
      textoBoton: 'Confirmar anulacion',
      motivo: '',
      onChangeMotivo,
      anulando: false,
      onConfirmar,
      onCerrar,
      ...props,
    };

    ReactTestRenderer.act(() => {
      screen = ReactTestRenderer.create(
        <ModalAnular {...propiedades} />,
      );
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

  const buscarBoton = texto =>
    screen.root.findAllByType(TouchableOpacity).find(boton =>
      boton.findAllByType(Text).some(
        nodo => textoCompleto(nodo) === texto,
      ),
    );

  const pulsarBoton = texto => {
    const boton = buscarBoton(texto);

    if (!boton || typeof boton.props.onPress !== 'function') {
      throw new Error(`No se encontro el boton "${texto}".`);
    }

    if (boton.props.disabled) {
      throw new Error(`El boton "${texto}" esta deshabilitado.`);
    }

    ReactTestRenderer.act(() => {
      boton.props.onPress();
    });
  };

  test('muestra el titulo, la descripcion y el campo de motivo', () => {
    renderModal();

    expect(screen.root.findByType(Modal).props.visible).toBe(true);
    expect(screen.root.findByType(Modal).props.transparent).toBe(true);
    expect(screen.root.findByType(Modal).props.animationType).toBe('fade');

    expect(
      screen.root.findAllByType(Text).map(textoCompleto),
    ).toEqual([
      'Anular venta',
      'Indica el motivo de la anulacion.',
      'Motivo *',
      'Cancelar',
      'Confirmar anulacion',
    ]);

    expect(screen.root.findByType(KeyboardAvoidingView).props.behavior)
      .toBe(
        require('react-native').Platform.OS === 'ios'
          ? 'padding'
          : undefined,
      );
  });

  test('respeta la propiedad de visibilidad cuando el modal esta cerrado', () => {
    renderModal({ visible: false });

    expect(screen.root.findByType(Modal).props.visible).toBe(false);
  });

  test('muestra el motivo recibido y configura el campo como multilinea', () => {
    renderModal({
      motivo: 'Producto entregado por error',
      placeholder: 'Describe lo ocurrido',
    });

    const input = screen.root.findByType(TextInput);

    expect(input.props.value).toBe('Producto entregado por error');
    expect(input.props.placeholder).toBe('Describe lo ocurrido');
    expect(input.props.multiline).toBe(true);
    expect(input.props.onChangeText).toBe(onChangeMotivo);
  });

  test('notifica los cambios escritos en el campo de motivo', () => {
    renderModal();

    const input = screen.root.findByType(TextInput);

    ReactTestRenderer.act(() => {
      input.props.onChangeText('Se registro una venta duplicada');
    });

    expect(onChangeMotivo).toHaveBeenCalledTimes(1);
    expect(onChangeMotivo).toHaveBeenCalledWith(
      'Se registro una venta duplicada',
    );
  });

  test('ejecuta la confirmacion cuando se pulsa el boton', () => {
    renderModal();

    pulsarBoton('Confirmar anulacion');

    expect(onConfirmar).toHaveBeenCalledTimes(1);
    expect(onCerrar).not.toHaveBeenCalled();
  });

  test('ejecuta el cierre al pulsar Cancelar', () => {
    renderModal();

    pulsarBoton('Cancelar');

    expect(onCerrar).toHaveBeenCalledTimes(1);
    expect(onConfirmar).not.toHaveBeenCalled();
  });

  test('ejecuta el cierre cuando el sistema solicita cerrar el modal', () => {
    renderModal();

    const modal = screen.root.findByType(Modal);

    ReactTestRenderer.act(() => {
      modal.props.onRequestClose();
    });

    expect(onCerrar).toHaveBeenCalledTimes(1);
  });

  test('deshabilita la confirmacion y cambia el texto mientras esta anulando', () => {
    renderModal({ anulando: true });

    const boton = buscarBoton('Anulando...');

    expect(boton).toBeDefined();
    expect(boton.props.disabled).toBe(true);
    expect(onConfirmar).not.toHaveBeenCalled();
  });
});