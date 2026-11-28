import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  Modal,
  Text,
  TouchableOpacity,
} from 'react-native';

jest.mock('../src/utils/date', () => {
  const pad2 = value => String(value).padStart(2, '0');

  const armarFecha = (y, m, d) =>
    `${y}-${pad2(m + 1)}-${pad2(d)}`;

  const partesFecha = fecha => {
    const [y, m, d] = String(fecha).slice(0, 10).split('-').map(Number);
    return { y, m: m - 1, d };
  };

  const sumarDias = (fecha, cantidad) => {
    const { y, m, d } = partesFecha(fecha);
    const date = new Date(Date.UTC(y, m, d + cantidad));

    return armarFecha(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
    );
  };

  const casillasMes = (y, m) => {
    const espacios = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
    const totalDias = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

    return [
      ...Array(espacios).fill(null),
      ...Array.from({ length: totalDias }, (_, i) => i + 1),
    ];
  };

  const mesAnterior = fecha => {
    const { y, m } = partesFecha(fecha);
    const anio = m === 0 ? y - 1 : y;
    const mes = m === 0 ? 11 : m - 1;
    const ultimoDia = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();

    return {
      desde: armarFecha(anio, mes, 1),
      hasta: armarFecha(anio, mes, ultimoDia),
    };
  };

  return {
    getFechaHoyLocal: jest.fn(() => '2026-11-28'),
    fmtFecha: jest.fn(fecha => `Fecha ${fecha}`),
    armarFecha: jest.fn(armarFecha),
    partesFecha: jest.fn(partesFecha),
    sumarDias: jest.fn(sumarDias),
    casillasMes: jest.fn(casillasMes),
    mesAnterior: jest.fn(mesAnterior),
  };
});

import {
  getFechaHoyLocal,
  fmtFecha,
} from '../src/utils/date';
import CalendarioRango from '../src/components/CalendarioRango';

const flushPromises = async () => {
  for (let i = 0; i < 12; i += 1) {
    await Promise.resolve();
  }
};

describe('CalendarioRango', () => {
  let screen;
  let onApply;
  let onClose;

  beforeEach(() => {
    jest.clearAllMocks();
    onApply = jest.fn();
    onClose = jest.fn();
  });

  afterEach(() => {
    if (screen) {
      ReactTestRenderer.act(() => {
        screen.unmount();
      });
      screen = null;
    }
  });

  const renderCalendar = async ({
    visible = true,
    desde = null,
    hasta = null,
    minFecha = null,
  } = {}) => {
    await ReactTestRenderer.act(async () => {
      screen = ReactTestRenderer.create(
        <CalendarioRango
          visible={visible}
          desde={desde}
          hasta={hasta}
          minFecha={minFecha}
          onApply={onApply}
          onClose={onClose}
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

  const buscarBoton = texto =>
    screen.root.findAllByType(TouchableOpacity).find(boton =>
      boton.findAllByType(Text).some(
        nodo => textoCompleto(nodo) === texto,
      ),
    );

  const buscarDia = dia =>
    screen.root.findAllByType(TouchableOpacity).find(boton =>
      boton.findAllByType(Text).some(
        nodo => textoCompleto(nodo) === String(dia),
      ),
    );

  const pulsarBoton = async texto => {
    const boton = buscarBoton(texto);

    if (!boton || typeof boton.props.onPress !== 'function') {
      throw new Error(`No se encontro el boton "${texto}".`);
    }

    if (boton.props.disabled) {
      throw new Error(`El boton "${texto}" esta deshabilitado.`);
    }

    await ReactTestRenderer.act(async () => {
      boton.props.onPress();
      await flushPromises();
    });
  };

  const pulsarDia = async dia => {
    const boton = buscarDia(dia);

    if (!boton || typeof boton.props.onPress !== 'function') {
      throw new Error(`No se encontro el dia "${dia}".`);
    }

    if (boton.props.disabled) {
      throw new Error(`El dia "${dia}" esta deshabilitado.`);
    }

    await ReactTestRenderer.act(async () => {
      boton.props.onPress();
      await flushPromises();
    });
  };

  const obtenerTexto = texto =>
    screen.root.findAllByType(Text).find(
      nodo => textoCompleto(nodo) === texto,
    );

  const obtenerTituloMes = () =>
    screen.root.findAllByType(Text).find(nodo =>
      /^(Enero|Febrero|Marzo|Abril|Mayo|Junio|Julio|Agosto|Septiembre|Octubre|Noviembre|Diciembre) \d{4}$/.test(
        textoCompleto(nodo),
      ),
    );

  const obtenerBotonesMes = () =>
    screen.root.findAllByType(TouchableOpacity).slice(3, 5);

  test('muestra el calendario con el mes actual y respeta la visibilidad recibida', async () => {
    await renderCalendar();

    expect(screen.root.findByType(Modal).props.visible).toBe(true);
    expect(textoCompleto(obtenerTituloMes())).toBe('Noviembre 2026');
    expect(getFechaHoyLocal).toHaveBeenCalled();
    expect(obtenerTexto('Elige la fecha de inicio')).toBeDefined();

    await ReactTestRenderer.act(async () => {
      screen.update(
        <CalendarioRango
          visible={false}
          desde={null}
          hasta={null}
          minFecha={null}
          onApply={onApply}
          onClose={onClose}
        />,
      );
      await flushPromises();
    });

    expect(screen.root.findByType(Modal).props.visible).toBe(false);
  });

  test('recupera las fechas del rango que ya estaba aplicado al abrir', async () => {
    await renderCalendar({
      desde: '2026-11-10',
      hasta: '2026-11-15',
    });

    expect(
      obtenerTexto('Fecha 2026-11-10  →  Fecha 2026-11-15'),
    ).toBeDefined();

    expect(buscarDia(10).props.disabled).toBe(false);
    expect(buscarDia(15).props.disabled).toBe(false);
  });

  test('selecciona una fecha inicial y otra posterior como rango', async () => {
    await renderCalendar();

    await pulsarDia(10);
    expect(obtenerTexto('Fecha 2026-11-10  \u2192  elige el final')).toBeDefined();

    await pulsarDia(15);

    expect(
      obtenerTexto('Fecha 2026-11-10  →  Fecha 2026-11-15'),
    ).toBeDefined();

    await pulsarBoton('Aplicar');

    expect(onApply).toHaveBeenCalledWith({
      desde: '2026-11-10',
      hasta: '2026-11-15',
    });
  });

  test('permite seleccionar el mismo dia como inicio y final', async () => {
    await renderCalendar();

    await pulsarDia(20);
    await pulsarDia(20);
    await pulsarBoton('Aplicar');

    expect(onApply).toHaveBeenCalledWith({
      desde: '2026-11-20',
      hasta: '2026-11-20',
    });
  });

  test('si se selecciona una fecha anterior al inicio, la establece como nuevo inicio', async () => {
    await renderCalendar();

    await pulsarDia(12);
    await pulsarDia(8);

    expect(
      obtenerTexto('Fecha 2026-11-08  \u2192  elige el final'),
    ).toBeDefined();

    await pulsarBoton('Aplicar');

    expect(onApply).toHaveBeenCalledWith({
      desde: '2026-11-08',
      hasta: '2026-11-08',
    });
  });

  test('bloquea fechas anteriores a minFecha y posteriores al dia actual', async () => {
    await renderCalendar({ minFecha: '2026-11-05' });

    expect(buscarDia(4).props.disabled).toBe(true);
    expect(buscarDia(5).props.disabled).toBe(false);
    expect(buscarDia(28).props.disabled).toBe(false);
    expect(buscarDia(29).props.disabled).toBe(true);
    expect(buscarDia(30).props.disabled).toBe(true);
  });

  test('permite aplicar el rango en los limites de minFecha y de hoy', async () => {
    await renderCalendar({ minFecha: '2026-11-05' });

    await pulsarDia(5);
    await pulsarDia(28);
    await pulsarBoton('Aplicar');

    expect(onApply).toHaveBeenCalledWith({
      desde: '2026-11-05',
      hasta: '2026-11-28',
    });
  });

  test('el atajo Ayer selecciona el dia anterior como rango de un solo dia', async () => {
    await renderCalendar();

    await pulsarBoton('Ayer');

    expect(
      obtenerTexto('Fecha 2026-11-27  →  Fecha 2026-11-27'),
    ).toBeDefined();

    await pulsarBoton('Aplicar');

    expect(onApply).toHaveBeenCalledWith({
      desde: '2026-11-27',
      hasta: '2026-11-27',
    });
  });

  test('el atajo de ultimos siete dias selecciona desde seis dias antes hasta hoy', async () => {
    await renderCalendar();

    await pulsarBoton('\u00daltimos 7 d\u00edas');

    expect(
      obtenerTexto('Fecha 2026-11-22  →  Fecha 2026-11-28'),
    ).toBeDefined();

    await pulsarBoton('Aplicar');

    expect(onApply).toHaveBeenCalledWith({
      desde: '2026-11-22',
      hasta: '2026-11-28',
    });
  });

  test('el atajo Mes pasado selecciona el mes calendario anterior completo', async () => {
    await renderCalendar();

    await pulsarBoton('Mes pasado');

    expect(textoCompleto(obtenerTituloMes())).toBe('Octubre 2026');
    expect(
      obtenerTexto('Fecha 2026-10-01  →  Fecha 2026-10-31'),
    ).toBeDefined();

    await pulsarBoton('Aplicar');

    expect(onApply).toHaveBeenCalledWith({
      desde: '2026-10-01',
      hasta: '2026-10-31',
    });
  });

  test('deshabilita los atajos que quedan completamente antes del primer registro', async () => {
    await renderCalendar({ minFecha: '2026-11-28' });

    expect(buscarBoton('Ayer').props.disabled).toBe(true);
    expect(buscarBoton('Mes pasado').props.disabled).toBe(true);
    expect(buscarBoton('\u00daltimos 7 d\u00edas').props.disabled).not.toBe(true);
  });

  test('permite navegar al mes actual desde uno anterior y bloquea avanzar al futuro', async () => {
    await renderCalendar({ desde: '2026-10-15' });

    expect(textoCompleto(obtenerTituloMes())).toBe('Octubre 2026');

    const [anterior, siguiente] = obtenerBotonesMes();
    expect(anterior.props.disabled).toBe(false);
    expect(siguiente.props.disabled).toBe(false);

    await ReactTestRenderer.act(async () => {
      siguiente.props.onPress();
      await flushPromises();
    });

    expect(textoCompleto(obtenerTituloMes())).toBe('Noviembre 2026');
    expect(obtenerBotonesMes()[1].props.disabled).toBe(true);
  });

  test('permite retroceder de enero al ano anterior y bloquea el mes del primer registro', async () => {
    await renderCalendar({
      desde: '2026-01-15',
      minFecha: '2025-12-10',
    });

    expect(textoCompleto(obtenerTituloMes())).toBe('Enero 2026');
    expect(obtenerBotonesMes()[0].props.disabled).toBe(false);

    await ReactTestRenderer.act(async () => {
      obtenerBotonesMes()[0].props.onPress();
      await flushPromises();
    });

    expect(textoCompleto(obtenerTituloMes())).toBe('Diciembre 2025');
    expect(obtenerBotonesMes()[0].props.disabled).toBe(true);
  });

  test('ajusta el mes mostrado cuando minFecha llega mientras el calendario esta abierto', async () => {
    await renderCalendar({ desde: '2026-01-15' });

    expect(textoCompleto(obtenerTituloMes())).toBe('Enero 2026');

    await ReactTestRenderer.act(async () => {
      screen.update(
        <CalendarioRango
          visible
          desde="2026-01-15"
          hasta={null}
          minFecha="2026-03-05"
          onApply={onApply}
          onClose={onClose}
        />,
      );
      await flushPromises();
    });

    expect(textoCompleto(obtenerTituloMes())).toBe('Marzo 2026');
    expect(obtenerBotonesMes()[0].props.disabled).toBe(true);
  });

  test('no permite aplicar sin fecha inicial y permite cerrar desde cancelar o la solicitud del modal', async () => {
    await renderCalendar();

    expect(buscarBoton('Aplicar').props.disabled).toBe(true);

    await pulsarBoton('Cancelar');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onApply).not.toHaveBeenCalled();

    const modal = screen.root.findByType(Modal);

    await ReactTestRenderer.act(async () => {
      modal.props.onRequestClose();
      await flushPromises();
    });

    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
