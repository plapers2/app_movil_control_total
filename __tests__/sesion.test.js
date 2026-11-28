jest.mock('react-native', () => ({
  Alert: { alert: jest.fn() },
}));

jest.mock('../src/navigation/navigationRef', () => ({
  navigationRef: {
    isReady: jest.fn(),
    navigate: jest.fn(),
  },
  resetTo: jest.fn(),
}));

jest.mock('../src/store/authStore', () => ({
  clearSession: jest.fn(),
}));

import { Alert } from 'react-native';
import {
  navigationRef,
  resetTo,
} from '../src/navigation/navigationRef';
import { clearSession } from '../src/store/authStore';
import {
  cerrarSesion,
  cambiarEmpresa,
  abrirMenuCuenta,
} from '../src/utils/sesion';

describe('sesion', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearSession.mockResolvedValue(undefined);
    navigationRef.isReady.mockReturnValue(true);
  });

  test('solicita confirmacion antes de cerrar la sesion', () => {
    cerrarSesion();

    expect(Alert.alert).toHaveBeenCalledTimes(1);

    const [titulo, mensaje, botones] = Alert.alert.mock.calls[0];

    expect(titulo).toBe('Cerrar sesi\u00f3n');
    expect(mensaje).toBe('\u00bfQuieres salir de la app?');
    expect(botones.map(boton => boton.text)).toEqual([
      'Cancelar',
      'Salir',
    ]);

    expect(botones[0].style).toBe('cancel');
    expect(botones[1].style).toBe('destructive');
    expect(clearSession).not.toHaveBeenCalled();
    expect(resetTo).not.toHaveBeenCalled();
  });

  test('no cierra la sesion cuando el usuario cancela', () => {
    cerrarSesion();

    const botones = Alert.alert.mock.calls[0][2];
    const cancelar = botones.find(boton => boton.text === 'Cancelar');

    expect(cancelar.onPress).toBeUndefined();
    expect(clearSession).not.toHaveBeenCalled();
    expect(resetTo).not.toHaveBeenCalled();
  });

  test('elimina la sesion y redirige al login al confirmar la salida', async () => {
    cerrarSesion();

    const botones = Alert.alert.mock.calls[0][2];
    const salir = botones.find(boton => boton.text === 'Salir');

    await salir.onPress();

    expect(clearSession).toHaveBeenCalledTimes(1);
    expect(resetTo).toHaveBeenCalledWith('Login');
  });

  test('cambia de empresa cuando la navegacion esta lista', () => {
    navigationRef.isReady.mockReturnValue(true);

    cambiarEmpresa();

    expect(navigationRef.navigate).toHaveBeenCalledWith(
      'SelectEmpresa',
      { desdeCambio: true },
    );
  });

  test('no intenta cambiar de empresa cuando la navegacion no esta lista', () => {
    navigationRef.isReady.mockReturnValue(false);

    cambiarEmpresa();

    expect(navigationRef.navigate).not.toHaveBeenCalled();
  });

  test('muestra las tres opciones del menu de cuenta', () => {
    abrirMenuCuenta();

    expect(Alert.alert).toHaveBeenCalledWith(
      'Cuenta',
      undefined,
      expect.any(Array),
    );

    const botones = Alert.alert.mock.calls[0][2];

    expect(botones.map(boton => boton.text)).toEqual([
      'Cambiar de empresa',
      'Cerrar sesi\u00f3n',
      'Cancelar',
    ]);

    expect(botones[1].style).toBe('destructive');
    expect(botones[2].style).toBe('cancel');
  });

  test('permite cambiar de empresa desde el menu de cuenta', () => {
    abrirMenuCuenta();

    const botones = Alert.alert.mock.calls[0][2];
    const cambiar = botones.find(
      boton => boton.text === 'Cambiar de empresa',
    );

    cambiar.onPress();

    expect(navigationRef.navigate).toHaveBeenCalledWith(
      'SelectEmpresa',
      { desdeCambio: true },
    );
  });

  test('permite iniciar el flujo de cierre de sesion desde el menu', () => {
    abrirMenuCuenta();

    const botones = Alert.alert.mock.calls[0][2];
    const salir = botones.find(
      boton => boton.text === 'Cerrar sesi\u00f3n',
    );

    salir.onPress();

    expect(Alert.alert).toHaveBeenCalledTimes(2);
    expect(Alert.alert.mock.calls[1][0]).toBe('Cerrar sesi\u00f3n');
  });
});