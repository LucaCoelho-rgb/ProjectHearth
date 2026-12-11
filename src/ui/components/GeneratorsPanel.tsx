import type { CollectionAreasView, GeneratorId, GeneratorView } from '../../core';
import type { AreaId } from '../../data/areas';
import { RESOURCE_LABELS, formatAmount } from '../format';
import { Icon } from '../Icon';
import { icon } from '../icons';

interface Props {
  generators: GeneratorView[];
  areas: CollectionAreasView;
  onBuy: (id: GeneratorId) => void;
  onSetUnitArea: (id: GeneratorId, index: number, areaId: AreaId) => void;
  onSetAllAreas: (areaId: AreaId) => void;
}

function AreaSelect({
  value,
  areas,
  label,
  onChange,
}: {
  value: AreaId;
  areas: CollectionAreasView['areas'];
  label: string;
  onChange: (a: AreaId) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as AreaId)}
      className="rounded border border-neutral-400 bg-white px-1 py-0.5 text-xs"
    >
      {areas.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name}
        </option>
      ))}
    </select>
  );
}

/** Equipe de coleta: contratar Caçadores/Coletores e escolher a área de cada um. */
export function GeneratorsPanel({ generators, areas, onBuy, onSetUnitArea, onSetAllAreas }: Props) {
  return (
    <section className="rounded border border-neutral-400 p-4" data-collection>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">
          <Icon name="geradores/coletor" /> Equipe de coleta
        </h2>
        <label className="flex items-center gap-1 text-sm">
          <Icon name={icon.area(areas.defaultArea)} className="text-green-700" /> Enviar todos para
          <AreaSelect
            value={areas.defaultArea}
            areas={areas.areas}
            label="Enviar todos para"
            onChange={onSetAllAreas}
          />
        </label>
      </div>
      <p className="mb-3 text-xs opacity-70">Quem for contratado começa na área escolhida acima.</p>
      <ul className="space-y-4">
        {generators.map((g) => (
          <li key={g.id} data-generator={g.id}>
            <div className="flex items-center justify-between gap-4">
              <div>
                <div>
                  <Icon name={icon.generator(g.id)} size={18} /> <span className="font-bold">{g.name}</span>{' '}
                  <span className="tabular-nums" data-owned>
                    × {g.owned}
                  </span>
                  {g.owned > 0 && !g.active && <span className="ml-2 text-xs opacity-60">(parado)</span>}
                </div>
                {g.owned === 0 && <div className="text-xs opacity-70">Traz: {g.outputNames.join(', ')}</div>}
              </div>
              <button
                type="button"
                onClick={() => onBuy(g.id)}
                disabled={!g.affordable}
                className="shrink-0 rounded border border-neutral-600 px-3 py-1 tabular-nums hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
              >
                Contratar ({formatAmount(g.nextCost)}{' '}
                <Icon name="basicos/ouro" className="text-yellow-600" title={RESOURCE_LABELS[g.costResource]} />)
              </button>
            </div>
            {g.units.length > 0 && (
              <ul className="mt-1 space-y-1 border-l-2 border-neutral-300 pl-3">
                {g.units.map((u) => (
                  <li key={u.index} className="flex flex-wrap items-center gap-2 text-xs" data-unit-area={u.areaId}>
                    <span className="w-24">
                      {g.name} {u.index + 1}
                    </span>
                    <Icon name={icon.area(u.areaId)} className="text-green-700" />
                    <AreaSelect
                      value={u.areaId}
                      areas={areas.areas}
                      label={`Área de ${g.name} ${u.index + 1}`}
                      onChange={(a) => onSetUnitArea(g.id, u.index, a)}
                    />
                    <span className="opacity-70">
                      Traz: {u.outputNames.join(', ')}
                      {g.active && <> · entrega em {u.nextDeliveryIn}s</>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
