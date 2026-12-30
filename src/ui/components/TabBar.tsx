import { Icon } from '../Icon';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  /** Ícone em public/icons (ex.: "basicos/taverna"). */
  icon: string;
}

interface Props<T extends string> {
  tabs: readonly TabItem<T>[];
  active: T;
  onSelect: (id: T) => void;
}

/** Barra de abas (Taverna, Cozinha, Balcão, Melhorias). */
export function TabBar<T extends string>({ tabs, active, onSelect }: Props<T>) {
  return (
    <nav role="tablist" className="flex flex-wrap gap-1 border-b-2 border-neutral-400">
      {tabs.map((tab) => {
        const selected = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            data-tab={tab.id}
            onClick={() => onSelect(tab.id)}
            className={`-mb-0.5 flex-1 rounded-t border-2 px-2 py-1.5 text-sm ${
              selected
                ? 'border-neutral-400 border-b-white bg-white font-bold'
                : 'border-transparent opacity-70 hover:opacity-100'
            }`}
          >
            <Icon name={tab.icon} size={16} /> {tab.label}
          </button>
        );
      })}
    </nav>
  );
}
