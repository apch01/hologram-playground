import { Bubbles, Check, CloudRain, Sun, Waves, X } from "lucide-react";
import {
  backdrop,
  backgrounds,
  stillWater,
  type Background,
  type WaterOptions,
} from "./aquariumOptions";

const effects = [
  ["waves", "Waves", Waves],
  ["sunlight", "Sunlight", Sun],
  ["rain", "Rain", CloudRain],
  ["bubbles", "Bubbles", Bubbles],
] as const;

export function AquariumPanel({
  options,
  change,
  close,
}: {
  options: WaterOptions;
  change: (v: WaterOptions) => void;
  close: () => void;
}) {
  return (
    <section
      className="water-panel"
      id="water-panel"
      aria-label="Aquarium settings"
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <header>
        <h2>Background</h2>
        <button aria-label="Close water settings" onClick={close}>
          <X />
        </button>
      </header>
      <div className="water-choices" role="group" aria-label="Background">
        {(Object.keys(backgrounds) as Background[]).map((id) => {
          const url = backdrop(id);
          const selected = options.background === id;
          return (
            <button
              key={id}
              aria-pressed={selected}
              onClick={() => change({ ...options, background: id })}
            >
              <span
                data-scene={id}
                style={
                  url
                    ? { backgroundImage: "url(" + url + ")" }
                    : { backgroundColor: id }
                }
              >
                {selected && <Check />}
              </span>
              {backgrounds[id]}
            </button>
          );
        })}
      </div>
      <header>
        <h2>Water effects</h2>
        <button
          className="water-clear"
          onClick={() =>
            change({ ...stillWater, background: options.background })
          }
        >
          Clear effects
        </button>
      </header>
      <div className="water-effects" role="group" aria-label="Water effects">
        {effects.map(([key, name, Icon]) => (
          <button
            key={key}
            aria-pressed={options[key]}
            onClick={() => change({ ...options, [key]: !options[key] })}
          >
            <Icon />
            {name}
            <span>{options[key] && <Check />}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
