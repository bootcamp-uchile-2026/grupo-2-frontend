import type { ProductDetail } from '../api/client';
import { money } from '../data/products';
import { sustainabilityGroups } from '../data/hito3';
import { filterOptions, productTypesFor, sorts } from '../data/catalogFilters';
import type { Filters } from '../data/catalogFilters';

const labels = {
  gender: 'Género',
  size: 'Talla',
  colors: 'Color',
  material: 'Materiales',
};

const colorIcons: Record<string, string> = {
  rojo: 'red',
  azul: 'blue',
  verde: 'green',
  negro: 'black',
  blanco: 'white',
};

export function CatalogFilters({ products, category, categories, draft, change, selectCategory, apply, clear, }: { products: ProductDetail[]; category: string; categories: { id: string; name: string }[]; draft: Filters; change: (filters: Filters) => void; selectCategory: (category: string) => void; apply: () => void; clear: () => void; }) {

  const productTypes = productTypesFor(products);
  const variants = category ? filterOptions(products, draft.type) : null;

  function replace(key: keyof Filters, value: Filters[keyof Filters]) {

    change({ ...draft, [key]: value });
  }

  function toggle(key: 'attributes' | 'colors', value: string) {

    const values = draft[key];

    replace(
      key,
      values.includes(value)
        ? values.filter((entry) => entry !== value)
        : [...values, value],
    );
  }

  return (
    <form
      className="hito-filters"
      onSubmit={(event) => {

        event.preventDefault();

        apply();
      }}
    >
      <div className="catalog-filter-heading">
        <span>
          <img src="/img/catalog-figma/filters.svg" alt="" /> Filtros
        </span>
        <button type="button" className="hito-clear" onClick={clear}>
          Limpiar filtros
        </button>
      </div>
      {!category && (
        <label>
          Categoría
          <select
            value={category}
            onChange={(event) => selectCategory(event.target.value)}
          >
            <option value="">Todas las categorías</option>
            {categories.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {category && (
        <label>
          <span className="catalog-visually-hidden">Tipo de producto</span>
          <select
            value={draft.type}
            disabled={!productTypes.size}
            onChange={(event) => change({
                ...draft,
                type: event.target.value,
                gender: '',
                size: '',
                colors: [],
                material: '',
              })
            }
          >
            <option value="">
              {category ? 'Tipo de producto' : 'Selecciona una categoría'}
            </option>
            {Array.from(productTypes, ([type, label]) => (
              <option key={type} value={type}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      {variants &&
        Object.entries(variants).map(([key, options]) => {

          const variant = key as keyof typeof variants;

          if (options.length < 2) {
            return null;
          }

          return (
            <fieldset key={key}>
              <legend>{labels[variant]}</legend>
              <div className={`hito-filter-chips catalog-filter-${variant}`}>
                {options.map((option) => {

                  const selected =
                    variant === 'colors'
                      ? draft.colors.includes(option)
                      : draft[variant] === option;

                  const swatch =
                    variant === 'colors'
                      ? colorIcons[option.toLowerCase()]
                      : undefined;

                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={selected}
                      aria-label={option}
                      title={option}
                      onClick={() => {

                        if (variant === 'colors') {
                          toggle(variant, option);
                        } else {
                          replace(variant, selected ? '' : option);
                        }
                      }}
                    >
                      {swatch ? (
                        <img
                          src={'/img/catalog-figma/color-' + swatch + '.svg'}
                          alt=""
                        />
                      ) : (
                        option
                      )}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      <fieldset>
        <legend>Atributos sustentables</legend>
        {Object.entries(sustainabilityGroups).map(([group, attributes]) => (
          <fieldset className="hito-filter-attribute-group" key={group}>
            <legend>{group}</legend>
            {attributes.map((attribute) => (
              <label key={attribute}>
                <input
                  type="checkbox"
                  checked={draft.attributes.includes(attribute)}
                  onChange={() => toggle('attributes', attribute)}
                />
                {attribute}
              </label>
            ))}
          </fieldset>
        ))}
      </fieldset>
      <fieldset>
        <legend>Disponibilidad</legend>
        <label>
          <input
            type="checkbox"
            checked={draft.available}
            onChange={(event) => replace('available', event.target.checked)}
          />{' '}
          Solo productos disponibles
        </label>
        <label>
          <input
            type="checkbox"
            checked={draft.offers}
            onChange={(event) => replace('offers', event.target.checked)}
          />{' '}
          Solo ofertas
        </label>
      </fieldset>
      <details className="catalog-extra-filters">
        <summary>Más filtros</summary>
        <label>
          Precio máximo
          <output>{money(draft.maxPrice)}</output>
          <input
            type="range"
            min={1000}
            max={80000}
            step={1000}
            value={draft.maxPrice}
            onChange={(event) => replace('maxPrice', event.target.valueAsNumber)
            }
          />
        </label>
      </details>
      <label>
        <span className="catalog-visually-hidden">Ordenar por</span>
        <select
          value={draft.sort}
          onChange={(event) => replace('sort', event.target.value)}
        >
          {Object.entries(sorts).map(([value, label]) => (
            <option key={value} value={value}>
              {value === 'featured' ? 'Ordenar por…' : label}
            </option>
          ))}
        </select>
      </label>
      <button className="home-button catalog-apply" type="submit">
        Aplicar filtros
      </button>
    </form>
  );
}
