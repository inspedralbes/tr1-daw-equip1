import { describe, expect, it } from 'vitest';
import { puedeTransmitirVoz } from '@/game/voz.js';

describe('puedeTransmitirVoz', () => {
  it('permite a jugadores vivos hablar con vivos y espectadores', () => {
    expect(puedeTransmitirVoz(false, false)).toBe(true);
    expect(puedeTransmitirVoz(false, true)).toBe(true);
  });

  it('permite a espectadores hablar entre ellos, pero no con jugadores vivos', () => {
    expect(puedeTransmitirVoz(true, true)).toBe(true);
    expect(puedeTransmitirVoz(true, false)).toBe(false);
  });
});
