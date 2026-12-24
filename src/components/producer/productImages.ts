import { acceptedImageTypes, maxImageBytes } from '../../api/producer';

/** Imagen del formulario: subida (imageId) o local pendiente de subir (file). La primera es la principal. */
export type EditorImage = {
  key: string;
  url: string;
  file?: File;
  imageId?: number;
};

export const maxProductImages = 3;

/** Separa los archivos válidos de los rechazados por formato, tamaño o cantidad. */
export function acceptImageFiles(files: File[], available: number) {

  const accepted: File[] = [];
  const errors: string[] = [];

  for (const file of files) {
    if (!acceptedImageTypes.includes(file.type)) {
      errors.push(`«${file.name}» no es JPG ni PNG.`);
    } else if (file.size > maxImageBytes) {
      errors.push(`«${file.name}» supera los 5 MB.`);
    } else if (accepted.length >= available) {
      errors.push(
        `Puedes subir hasta ${maxProductImages} imágenes por producto.`,
      );

      break;
    } else {
      accepted.push(file);
    }
  }

  return { accepted, errors };
}
