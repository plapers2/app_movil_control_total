import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  Modal,
  Share,
  Text,
  TouchableOpacity,
} from 'react-native';

import CredencialesModal from '../src/components/CredencialesModal';

describe('CredencialesModal', () => {
  let screen;
  let onClose;
  let shareSpy;

  const credenciales = {
    visible: true,
    titulo: 'Credenciales de acceso',
    email: 'admin@controltotal.com',
    password: 'ClaveTemporal123',
  };

  beforeEach(() => {
    onClose = jest.fn();
    shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({
      action: 'sharedAction',
    });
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

  const renderModal = (props = {}) => {
    ReactTestRenderer.act(() => {
      screen = ReactTestRenderer.create(
        <CredencialesModal
          {...credenciales}
          onClose={onClose}
          {...props}
        />,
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

  const buscarBoton = etiqueta =>
    screen.root.findAllByType(TouchableOpacity).find(boton =>
      boton.findAllByType(Text).some(
        nodo => textoCompleto(nodo) === etiqueta,
      ),
    );

  const pulsarBoton = etiqueta => {
    const boton = buscarBoton(etiqueta);

    if (!boton || typeof boton.props.onPress !== 'function') {
      throw new Error(`No se encontro el boton "${etiqueta}".`);
    }

    ReactTestRenderer.act(() => {
      boton.props.onPress();
    });
  };

  test('muestra el modal con el titulo y la configuracion esperada', () => {
    renderModal();

    const modal = screen.root.findByType(Modal);

    expect(modal.props.visible).toBe(true);
    expect(modal.props.transparent).toBe(true);
    expect(modal.props.animationType).toBe('fade');

    expect(
      screen.root.findAllByType(Text).map(textoCompleto),
    ).toContain('Credenciales de acceso');
  });

  test('respeta la propiedad visible cuando el modal esta cerrado', () => {
    renderModal({ visible: false });

    expect(screen.root.findByType(Modal).props.visible).toBe(false);
  });

  test('muestra el email y la contrasena temporal recibidos', () => {
    renderModal();

    const textos = screen.root.findAllByType(Text);

    expect(textos.map(textoCompleto)).toContain(
      'admin@controltotal.com',
    );

    expect(textos.map(textoCompleto)).toContain(
      'ClaveTemporal123',
    );

    expect(textos.map(textoCompleto)).toContain('Email');
    expect(
      textos.map(textoCompleto).some(texto => texto.includes('temporal')),
    ).toBe(true);
  });

  test('permite seleccionar y copiar el email y la contrasena mostrados', () => {
    renderModal();

    const email = screen.root.findAllByType(Text).find(
      nodo => textoCompleto(nodo) === 'admin@controltotal.com',
    );

    const password = screen.root.findAllByType(Text).find(
      nodo => textoCompleto(nodo) === 'ClaveTemporal123',
    );

    expect(email.props.selectable).toBe(true);
    expect(password.props.selectable).toBe(true);
  });

  test('comparte un mensaje con el email y la contrasena temporal', async () => {
    renderModal();

    const boton = buscarBoton('Compartir');

    expect(boton).toBeDefined();

    await ReactTestRenderer.act(async () => {
      await boton.props.onPress();
    });

    expect(shareSpy).toHaveBeenCalledTimes(1);

    const argumento = shareSpy.mock.calls[0][0];

    expect(argumento).toHaveProperty('message');
    expect(argumento.message).toContain('Acceso a Control Total');
    expect(argumento.message).toContain('Email: admin@controltotal.com');
    expect(argumento.message).toContain('ClaveTemporal123');
    expect(argumento.message).toContain('cambiarla al ingresar por primera vez');

    expect(onClose).not.toHaveBeenCalled();
  });

  test('cierra el modal al pulsar Listo', () => {
    renderModal();

    pulsarBoton('Listo');

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(shareSpy).not.toHaveBeenCalled();
  });

  test('permite cerrar desde la solicitud del sistema cuando no esta bloqueado', () => {
    renderModal();

    const modal = screen.root.findByType(Modal);

    expect(modal.props.onRequestClose).toBe(onClose);

    ReactTestRenderer.act(() => {
      modal.props.onRequestClose();
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('bloquea el cierre solicitado por el sistema pero mantiene disponible Listo', () => {
    renderModal({ bloquear: true });

    const modal = screen.root.findByType(Modal);

    expect(modal.props.onRequestClose).not.toBe(onClose);

    ReactTestRenderer.act(() => {
      modal.props.onRequestClose();
    });

    expect(onClose).not.toHaveBeenCalled();

    pulsarBoton('Listo');

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});