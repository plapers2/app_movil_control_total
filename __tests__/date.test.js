import {
  toFechaLocal,
  getFechaHoyLocal,
  fmtFecha,
  armarFecha,
  partesFecha,
  ultimoDiaMes,
  sumarDias,
  casillasMes,
  mesAnterior,
} from '../src/utils/date';

describe('date: conversion y formato', () => {
  test('convierte un instante UTC a la fecha de Colombia antes de medianoche', () => {
    expect(toFechaLocal(new Date('2026-11-24T04:59:59.000Z')))
      .toBe('2026-11-23');
  });

  test('cambia de fecha al alcanzar la medianoche colombiana', () => {
    expect(toFechaLocal(new Date('2026-11-24T05:00:00.000Z')))
      .toBe('2026-11-24');
  });

  test('maneja correctamente el cambio de año en Colombia', () => {
    expect(toFechaLocal(new Date('2026-01-01T02:00:00.000Z')))
      .toBe('2025-12-31');
  });

  test('obtiene la fecha actual utilizando la hora de Colombia', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-11-24T03:00:00.000Z'));

    try {
      expect(getFechaHoyLocal()).toBe('2026-11-23');
    } finally {
      jest.useRealTimers();
    }
  });

  test('formatea una fecha guardada sin desplazar el dia por zona horaria', () => {
    expect(fmtFecha('2026-09-10T00:00:00.000Z')).toBe('10/09/2026');
    expect(fmtFecha('2026-12-05')).toBe('05/12/2026');
  });
});

describe('date: construccion y descomposicion', () => {
  test('arma fechas completando con ceros el mes y el dia', () => {
    expect(armarFecha(2026, 0, 5)).toBe('2026-01-05');
    expect(armarFecha(2026, 10, 9)).toBe('2026-11-09');
  });

  test('obtiene las partes de una fecha en formato YYYY-MM-DD', () => {
    expect(partesFecha('2026-11-28')).toEqual({
      y: 2026,
      m: 10,
      d: 28,
    });
  });

  test('obtiene las partes de una fecha que incluye hora', () => {
    expect(partesFecha('2026-09-10T00:00:00.000Z')).toEqual({
      y: 2026,
      m: 8,
      d: 10,
    });
  });

  test('identifica la cantidad de dias de meses normales y bisiestos', () => {
    expect(ultimoDiaMes(2026, 1)).toBe(28);
    expect(ultimoDiaMes(2024, 1)).toBe(29);
    expect(ultimoDiaMes(2026, 3)).toBe(30);
    expect(ultimoDiaMes(2026, 0)).toBe(31);
  });

  test('calcula correctamente febrero en un siglo que no es bisiesto', () => {
    expect(ultimoDiaMes(1900, 1)).toBe(28);
  });

  test('reconoce un siglo divisible por 400 como bisiesto', () => {
    expect(ultimoDiaMes(2000, 1)).toBe(29);
  });
});

describe('date: operaciones con dias', () => {
  test('suma dias dentro del mismo mes', () => {
    expect(sumarDias('2026-11-10', 5)).toBe('2026-11-15');
  });

  test('avanza al siguiente mes y respeta los dias disponibles', () => {
    expect(sumarDias('2026-01-31', 1)).toBe('2026-02-01');
    expect(sumarDias('2026-04-30', 1)).toBe('2026-05-01');
  });

  test('atraviesa correctamente febrero durante un ano bisiesto', () => {
    expect(sumarDias('2024-02-28', 1)).toBe('2024-02-29');
    expect(sumarDias('2024-02-29', 1)).toBe('2024-03-01');
  });

  test('resta dias y retrocede al ano anterior cuando corresponde', () => {
    expect(sumarDias('2026-01-01', -1)).toBe('2025-12-31');
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('date: cuadrícula del calendario', () => {
  test('genera un mes que comienza en lunes sin casillas vacias iniciales', () => {
    const casillas = casillasMes(2026, 5);

    expect(casillas[0]).toBe(1);
    expect(casillas.filter(dia => dia === null)).toHaveLength(0);
    expect(casillas.slice(-1)[0]).toBe(30);
    expect(casillas).toHaveLength(30);
  });

  test('genera los espacios iniciales cuando el mes comienza en domingo', () => {
    const casillas = casillasMes(2026, 10);

    expect(casillas.slice(0, 6)).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(casillas[6]).toBe(1);
    expect(casillas.slice(-1)[0]).toBe(30);
    expect(casillas).toHaveLength(36);
  });

  test('incluye los 29 dias de febrero en un ano bisiesto', () => {
    const casillas = casillasMes(2024, 1);

    expect(casillas.filter(dia => dia !== null)).toHaveLength(29);
    expect(casillas).toContain(29);
  });

  test('genera una cuadrícula con los dias consecutivos y sin omisiones', () => {
    const casillas = casillasMes(2026, 10);
    const dias = casillas.filter(dia => dia !== null);

    expect(dias).toEqual(
      Array.from({ length: 30 }, (_, indice) => indice + 1),
    );
  });
});

describe('date: mes anterior', () => {
  test('obtiene el primer y ultimo dia del mes anterior', () => {
    expect(mesAnterior('2026-11-28')).toEqual({
      desde: '2026-10-01',
      hasta: '2026-10-31',
    });
  });

  test('respeta febrero cuando el ano anterior es bisiesto', () => {
    expect(mesAnterior('2024-03-15')).toEqual({
      desde: '2024-02-01',
      hasta: '2024-02-29',
    });
  });

  test('retrocede al diciembre del ano anterior cuando la fecha es de enero', () => {
    expect(mesAnterior('2026-01-15')).toEqual({
      desde: '2025-12-01',
      hasta: '2025-12-31',
    });
  });
});