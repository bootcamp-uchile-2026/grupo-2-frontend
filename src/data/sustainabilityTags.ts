/**
 * Atributos de sustentabilidad de grupo-2-backend (tabla sustainability_attributes, migración
 * InsertUsersAndMasterData). El backend no publica un endpoint para listarlos; los identificadores
 * coinciden con los que devuelve `GET /products/{id}/green-footprint`.
 */
export type SustainabilityTag = {
  id: number;
  name: string;
  icon: 'leaf' | 'recycle' | 'hand';
};

export const sustainabilityTags: SustainabilityTag[] = [
  { id: 1, name: 'Vegano', icon: 'leaf' },
  { id: 2, name: 'Libre de crueldad animal', icon: 'hand' },
  { id: 3, name: 'Reciclado', icon: 'recycle' },
  { id: 4, name: 'Reutilizable', icon: 'recycle' },
  { id: 5, name: 'Libre de plástico', icon: 'leaf' },
  { id: 6, name: 'Orgánico certificado', icon: 'leaf' },
  { id: 7, name: 'Compostable certificado', icon: 'leaf' },
];

export function tagNames(ids: number[]) {

  return sustainabilityTags
    .filter((tag) => ids.includes(tag.id))
    .map((tag) => tag.name);
}
