jest.mock('@react-navigation/native', () => {
  const ref = {
    isReady: jest.fn(),
    getCurrentRoute: jest.fn(),
    dispatch: jest.fn(),
  };

  return {
    createNavigationContainerRef: jest.fn(() => ref),
    CommonActions: {
      reset: jest.fn(payload => ({
        type: 'RESET',
        payload,
      })),
    },
  };
});

import {
  CommonActions,
  createNavigationContainerRef,
} from '@react-navigation/native';

import {
  navigationRef,
  resetTo,
} from '../src/navigation/navigationRef';

describe('navigationRef', () => {
  beforeEach(() => {
    navigationRef.isReady.mockClear();
    navigationRef.getCurrentRoute.mockClear();
    navigationRef.dispatch.mockClear();
    CommonActions.reset.mockClear();

    navigationRef.isReady.mockReturnValue(true);
    navigationRef.getCurrentRoute.mockReturnValue({
      name: 'Home',
    });
  });

  test('crea y exporta una referencia de navegacion', () => {
    expect(createNavigationContainerRef).toHaveBeenCalledTimes(1);
    expect(navigationRef).toBeDefined();
    expect(navigationRef.isReady).toBeDefined();
    expect(navigationRef.getCurrentRoute).toBeDefined();
    expect(navigationRef.dispatch).toBeDefined();
  });

  test('no reinicia la navegacion cuando el contenedor no esta preparado', () => {
    navigationRef.isReady.mockReturnValue(false);

    resetTo('Login');

    expect(navigationRef.getCurrentRoute).not.toHaveBeenCalled();
    expect(CommonActions.reset).not.toHaveBeenCalled();
    expect(navigationRef.dispatch).not.toHaveBeenCalled();
  });

  test('no reinicia la navegacion cuando ya se encuentra en la pantalla destino', () => {
    navigationRef.getCurrentRoute.mockReturnValue({
      name: 'Login',
    });

    resetTo('Login');

    expect(navigationRef.getCurrentRoute).toHaveBeenCalledTimes(1);
    expect(CommonActions.reset).not.toHaveBeenCalled();
    expect(navigationRef.dispatch).not.toHaveBeenCalled();
  });

  test('reinicia la navegacion hacia otra pantalla sin parametros', () => {
    resetTo('Login');

    expect(CommonActions.reset).toHaveBeenCalledWith({
      index: 0,
      routes: [
        {
          name: 'Login',
          params: undefined,
        },
      ],
    });

    expect(navigationRef.dispatch).toHaveBeenCalledTimes(1);
    expect(navigationRef.dispatch).toHaveBeenCalledWith({
      type: 'RESET',
      payload: {
        index: 0,
        routes: [
          {
            name: 'Login',
            params: undefined,
          },
        ],
      },
    });
  });

  test('reinicia la navegacion conservando los parametros de destino', () => {
    const params = {
      desdeCambio: true,
      empresaId: 15,
    };

    resetTo('SelectEmpresa', params);

    expect(CommonActions.reset).toHaveBeenCalledWith({
      index: 0,
      routes: [
        {
          name: 'SelectEmpresa',
          params,
        },
      ],
    });

    expect(navigationRef.dispatch).toHaveBeenCalledWith({
      type: 'RESET',
      payload: {
        index: 0,
        routes: [
          {
            name: 'SelectEmpresa',
            params,
          },
        ],
      },
    });
  });
});