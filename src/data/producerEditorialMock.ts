// Contenido temporal de la ficha de Figma. El catálogo sigue consultándose por el ID real de Huerto Vivo.
export const gardenStory = {
  business: 'Huerta Viva',
  name: 'Sofía Garrido',
  description:
    'Sofía Garrido es una emprendedora que ha convertido su pasión por la naturaleza y la jardinería en Huerta Viva, un proyecto dedicado al cultivo y cuidado de plantas, hierbas y productos naturales. A través de su emprendimiento, busca acercar la naturaleza a las personas, promoviendo hábitos más conscientes y responsables con el medio ambiente. Su trabajo refleja el valor de cultivar de manera respetuosa, fomentando el cuidado de los espacios verdes y la conexión con la naturaleza. Con Huerta Viva, Sofía invita a incorporar pequeños espacios de vida y naturaleza en el día a día.',
  quote:
    '“En este video les cuento cómo llevo a cabo mi producción en Huerta Viva, desde el cultivo hasta el cuidado de mis plantas y hierbas. Les comparto parte de mi proceso de trabajo y cómo busco desarrollar una producción responsable y en armonía con la naturaleza.”',
  badges: [
    ['leaf', 'Agricultura orgánica'],
    ['tree', 'Cuidado de medio ambiente'],
    ['heart', 'Producción responsable'],
  ],
};

export function editorialFor(business: string) {

  return ['Huerto Vivo', 'Huerta Viva'].includes(business)
    ? gardenStory
    : undefined;
}
