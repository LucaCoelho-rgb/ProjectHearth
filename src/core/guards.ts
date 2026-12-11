/**
 * Limites de segurança dos laços da simulação. Em jogo normal eles nunca são atingidos;
 * existem para um bug (ex.: um evento que não avança o tempo) não travar a aba do navegador.
 * Quando um limite é atingido, a simulação para naquele passo e um erro vai para o console.
 */
export const LOOP_GUARDS = {
  /** Trocas de fase dentro de um único `step`. */
  phasesPerStep: 10_000,
  /** Eventos resolvidos dentro de uma fase num único `step`. */
  eventsPerPhaseStep: 100_000,
  /** Inimigos numa onda. */
  waveEntries: 200,
} as const;

/** Tolerância para comparar tempos em ponto flutuante. */
export const EPS = 1e-9;

const reported = new Set<string>();

/**
 * Registra no console que o laço `where` bateu no limite e devolve `value` para a simulação
 * seguir. Cada laço avisa uma vez por sessão, para não inundar o console a cada tick.
 */
export function guardExceeded<T>(where: string, limit: number, value: T): T {
  if (!reported.has(where)) {
    reported.add(where);
    console.error(
      `[Hearth] Limite de segurança atingido em ${where} (${limit} voltas). ` +
        'O passo de simulação foi interrompido para não travar o jogo; isso indica um bug.',
    );
  }
  return value;
}
