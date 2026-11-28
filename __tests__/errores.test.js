jest.mock('react-native', () => ({
  Alert: { alert: jest.fn() },
}));

describe('errores', () => {
  let Alert;
  let avisarError;

  beforeEach(() => {
    jest.resetModules();
    Alert = require('react-native').Alert;
    avisarError = require('../src/utils/errores').avisarError;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('muestra el mensaje enviado por el servidor', () => {
    avisarError({
      response: {
        status: 500,
        data: { message: 'Error al consultar los productos' },
      },
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Error',
      'Error al consultar los productos',
    );
  });

  test('utiliza el mensaje alternativo cuando el servidor no envia uno', () => {
    avisarError(
      { response: { status: 500, data: {} } },
      'No fue posible cargar los datos.',
    );

    expect(Alert.alert).toHaveBeenCalledWith(
      'Error',
      'No fue posible cargar los datos.',
    );
  });

  test('muestra un mensaje de conexion cuando el error no tiene respuesta', () => {
    avisarError(new Error('Network Error'));

    expect(Alert.alert).toHaveBeenCalledWith(
      'Error',
      'Sin conexi\u00f3n con el servidor. Revisa tu internet.',
    );
  });

  test('no muestra alerta cuando la sesion expiro con estado 401', () => {
    avisarError({
      response: {
        status: 401,
        data: { message: 'No autorizado' },
      },
    });

    expect(Alert.alert).not.toHaveBeenCalled();
  });

  test('no muestra alerta cuando se requiere cambiar la contrasena', () => {
    avisarError({
      response: {
        status: 403,
        data: { code: 'DEBE_CAMBIAR_PASSWORD' },
      },
    });

    expect(Alert.alert).not.toHaveBeenCalled();
  });

  test('evita alertas repetidas durante tres segundos', () => {
    jest.spyOn(Date, 'now')
      .mockReturnValueOnce(10000)
      .mockReturnValueOnce(11000)
      .mockReturnValueOnce(12999)
      .mockReturnValueOnce(13000);

    avisarError({ response: { status: 500, data: { message: 'Error 1' } } });
    avisarError({ response: { status: 500, data: { message: 'Error 2' } } });
    avisarError({ response: { status: 500, data: { message: 'Error 3' } } });

    expect(Alert.alert).toHaveBeenCalledTimes(1);

    avisarError({ response: { status: 500, data: { message: 'Error 4' } } });

    expect(Alert.alert).toHaveBeenCalledTimes(2);
    expect(Alert.alert).toHaveBeenLastCalledWith('Error', 'Error 4');
  });
});