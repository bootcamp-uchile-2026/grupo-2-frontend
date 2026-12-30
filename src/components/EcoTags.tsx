import { sustainabilityGroups } from '../data/hito3';

export function EcoTags({ tags }: { tags: string[] }) {

  if (!tags.length) {
    return null;
  }

  return (
    <ul
      className="hito-attributes eco-tags"
      aria-label="Atributos sustentables"
    >
      {[...new Set(tags)].slice(0, 2).map((label) => {

        const matches = (value: string) => value.toLowerCase() === label.toLowerCase();

        const composition = sustainabilityGroups.Composición.some(matches);
        const ethical =
          sustainabilityGroups['Ético y productivo'].some(matches);
        const icon = ethical
          ? '/img/hito3/fair-trade.svg'
          : '/img/catalog-figma/attribute-' +
            (composition || matches('Reciclado') ? 'recycle' : 'leaf') +
            '.svg';

        return (
          <li
            key={label}
            className={
              composition ? 'composition' : ethical ? 'ethical' : 'environment'
            }
          >
            <img src={icon} alt="" />
            {label}
          </li>
        );
      })}
    </ul>
  );
}
