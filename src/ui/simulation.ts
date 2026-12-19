/** Configuração da simulação com as relíquias do jogador (mesma que o core usa no `step`). */
import { relicConfig, type GameSnapshot, type SimulationConfig } from '../core';
import { SIMULATION } from '../data/simulation';

export function simulationFor(snapshot: GameSnapshot): SimulationConfig {
  return relicConfig(SIMULATION, snapshot.meta.relics);
}
