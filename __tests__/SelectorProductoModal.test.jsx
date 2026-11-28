import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  FlatList,
  Image,
  Modal,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

jest.mock('react-native/Libraries/Lists/FlatList', () => {
  const React = require('react');

  const FlatListMock = ({
    data,
    renderItem,
    keyExtractor,
    ListEmptyComponent,
  }) =>
    React.createElement(
      'FlatList',
      { testID: 'mock-flat-list' },
      data.length
        ? data.map((item, index) =>
            React.createElement(
              React.Fragment,
              { key: keyExtractor(item, index) },
              renderItem({ item, index }),
            ),
          )
        : ListEmptyComponent,
    );

  return {
    __esModule: true,
    default: FlatListMock,
  };
});

jest.mock('../src/utils/formato', () => ({
  fmt: jest.fn(valor => `Precio ${valor}`),
}));

jest.mock('../src/utils/imagenes', () => ({
  urlImagen: jest.fn(ruta =>
    ruta
      ? `https://api.test${ruta.startsWith('/') ? '' : '/'}${ruta}`
      : null,
  ),
}));

jest.mock('../src/utils/safeArea', () => ({
  HEADER_TOP: 24,
  BOTTOM_INSET: 0,
}));

import { fmt } from '../src/utils/formato';
import { urlImagen } from '../src/utils/imagenes';
import SelectorProductoModal from '../src/components/SelectorProductoModal';

describe('SelectorProductoModal', () => {
  let screen;
  let onClose;
  let onAgregar;
  let onQuitar;

  const productos = [
    {
      id: 1,
      nombre: 'Café Molido',
      activo: true,
      precio_venta: 12500,
      imagen_url: '/uploads/cafe.jpg',
    },
    {
      id: 2,
      nombre: 'Arroz',
      activo: true,
      precio_venta: 4800,
      imagen_url: null,
    },
    {
      id: 3,
      nombre: 'Producto inactivo',
      activo: false,
      precio_venta: 1000,
      imagen_url: null,
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    onClose = jest.fn();
    onAgregar = jest.fn();
    onQuitar = jest.fn();
  });

  afterEach(() => {
    if (screen) {
      ReactTestRenderer.act(() => {
        screen.unmount();
      });
      screen = null;
    }
  });

  const renderSelector = ({
    visible = true,
    listaProductos = productos,
    items = [],
  } = {}) => {
    ReactTestRenderer.act(() => {
      screen = ReactTestRenderer.create(
        <SelectorProductoModal
          visible={visible}
          onClose={onClose}
          productos={listaProductos}
          items={items}
          onAgregar={onAgregar}
          onQuitar={onQuitar}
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

  const buscarBoton = texto =>
    screen.root.findAllByType(TouchableOpacity).find(boton =>
      boton.findAllByType(Text).some(
        nodo => textoCompleto(nodo) === texto,
      ),
    );

  const buscarProducto = nombre =>
    screen.root.findAllByType(TouchableOpacity).find(boton =>
      boton.findAllByType(Text).some(
        nodo => textoCompleto(nodo) === nombre,
      ),
    );

  const pulsar = boton => {
    if (!boton || typeof boton.props.onPress !== 'function') {
      throw new Error('No se encontro un boton disponible para pulsar.');
    }

    ReactTestRenderer.act(() => {
      boton.props.onPress();
    });
  };

  const escribirBusqueda = valor => {
    const input = screen.root.findByType(TextInput);

    ReactTestRenderer.act(() => {
      input.props.onChangeText(valor);
    });
  };

  test('muestra el modal, el encabezado y solo los productos activos', () => {
    renderSelector();

    expect(screen.root.findByType(Modal).props.visible).toBe(true);
    expect(screen.root.findByType(Modal).props.animationType).toBe('slide');

    expect(
      screen.root.findAllByType(Text).map(textoCompleto),
    ).toContain('Seleccionar producto');

    expect(buscarProducto('Café Molido')).toBeDefined();
    expect(buscarProducto('Arroz')).toBeDefined();
    expect(buscarProducto('Producto inactivo')).toBeUndefined();

    expect(screen.root.findByType(TextInput).props.placeholder)
      .toBe('Buscar producto...');

    expect(screen.root.findByType(TextInput).props.autoFocus).toBe(true);
    expect(buscarBoton('Listo')).toBeDefined();
  });

  test('respeta la propiedad visible cuando el modal esta cerrado', () => {
    renderSelector({ visible: false });

    expect(screen.root.findByType(Modal).props.visible).toBe(false);
  });

  test('busca productos ignorando tildes y mayusculas', () => {
    renderSelector();

    escribirBusqueda('CAFE');

    expect(buscarProducto('Café Molido')).toBeDefined();
    expect(buscarProducto('Arroz')).toBeUndefined();
    expect(buscarProducto('Producto inactivo')).toBeUndefined();
  });

  test('muestra el mensaje cuando no hay productos que coincidan con la busqueda', () => {
    renderSelector();

    escribirBusqueda('producto inexistente');

    expect(
      screen.root.findAllByType(Text).map(textoCompleto),
    ).toContain('Sin resultados');

    expect(buscarProducto('Café Molido')).toBeUndefined();
    expect(buscarProducto('Arroz')).toBeUndefined();
  });

  test('permite limpiar la busqueda y recuperar los productos disponibles', () => {
    renderSelector();

    escribirBusqueda('arroz');

    expect(buscarProducto('Arroz')).toBeDefined();
    expect(buscarProducto('Café Molido')).toBeUndefined();

    const botones = screen.root.findAllByType(TouchableOpacity);
    const botonLimpiar = botones[1];

    pulsar(botonLimpiar);

    expect(screen.root.findByType(TextInput).props.value).toBe('');
    expect(buscarProducto('Café Molido')).toBeDefined();
    expect(buscarProducto('Arroz')).toBeDefined();
  });

  test('agrega un producto no seleccionado y mantiene abierto el modal', () => {
    renderSelector();

    pulsar(buscarProducto('Café Molido'));

    expect(onAgregar).toHaveBeenCalledTimes(1);
    expect(onAgregar).toHaveBeenCalledWith(productos[0]);
    expect(onQuitar).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.root.findByType(Modal).props.visible).toBe(true);
  });

  test('identifica un producto seleccionado y permite quitarlo', () => {
    renderSelector({
      items: [{ productos_id: 1 }],
    });

    const textos = screen.root.findAllByType(Text).map(textoCompleto);

    expect(textos).toContain('✓ Agregado');

    pulsar(buscarProducto('Café Molido'));

    expect(onQuitar).toHaveBeenCalledTimes(1);
    expect(onQuitar).toHaveBeenCalledWith(1);
    expect(onAgregar).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  test('muestra la imagen del producto cuando tiene una ruta y el precio formateado', () => {
    renderSelector();

    const imagenes = screen.root.findAllByType(Image);

    expect(imagenes).toHaveLength(1);
    expect(imagenes[0].props.source).toEqual({
      uri: 'https://api.test/uploads/cafe.jpg',
    });

    expect(urlImagen).toHaveBeenCalledWith('/uploads/cafe.jpg');
    expect(fmt).toHaveBeenCalledWith(12500);

    expect(
      screen.root.findAllByType(Text).map(textoCompleto),
    ).toContain('Precio 12500');

    expect(fmt).toHaveBeenCalledWith(4800);
    expect(urlImagen).not.toHaveBeenCalledWith(null);
  });

  test('cierra con Listo, limpia la busqueda y notifica el cierre', () => {
    renderSelector();

    escribirBusqueda('arroz');
    pulsar(buscarBoton('Listo'));

    expect(screen.root.findByType(TextInput).props.value).toBe('');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onAgregar).not.toHaveBeenCalled();
    expect(onQuitar).not.toHaveBeenCalled();
  });

  test('cierra desde la solicitud del modal y reinicia la busqueda', () => {
    renderSelector();

    escribirBusqueda('cafe');

    ReactTestRenderer.act(() => {
      screen.root.findByType(Modal).props.onRequestClose();
    });

    expect(screen.root.findByType(TextInput).props.value).toBe('');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});