import { z } from 'zod';
import type { ManagedProduct, ProductDetails, UpdateProductInput } from '../../api/producer';

/** Valores del formulario de producto. Precio y descuento se escriben como texto. */
export type ProductFormValues = {
  name: string;
  categoryId: string;
  stock: number;
  tags: number[];
  description: string;
  price: string;
  discount: string;
  materials: string;
  size: string;
  color: string;
};

export type ProductField = keyof ProductFormValues | 'images';

export type ProductErrors = Partial<Record<ProductField, string>>;

/** El borrador pide lo que exige CreateProductDto; publicar exige además stock, descripción completa e imagen. */
export type SaveMode = 'draft' | 'publish';

type MaterialsField = 'ingredients' | 'material' | 'composition';

/** Campos especializados que el backend admite por categoría (ProductsService.validateSpecializedDetails). */
const detailFields: Record<
  number,
  { materials?: MaterialsField; size?: boolean; color?: boolean }
> = {
  1: { materials: 'ingredients' },
  2: { materials: 'ingredients' },
  3: { materials: 'material' },
  4: { materials: 'composition' },
  5: {},
  6: { materials: 'material', size: true, color: true },
  7: { materials: 'material', size: true },
  8: { materials: 'material', color: true },
};

export function categoryFields(categoryId: string | number) {

  return detailFields[Number(categoryId)] ?? {};
}

export const materialsLabel: Record<MaterialsField, string> = {
  ingredients: 'Materiales / Ingredientes',
  material: 'Materiales / Ingredientes',
  composition: 'Composición',
};

export const emptyProduct: ProductFormValues = {
  name: '',
  categoryId: '',
  stock: 0,
  tags: [],
  description: '',
  price: '',
  discount: '',
  materials: '',
  size: '',
  color: '',
};

export const digits = (value: string) => value.replace(/\D/g, '');

export const clp = (value: number) => '$' + value.toLocaleString('es-CL');

/** Precio con el descuento aplicado, redondeado al peso. */
export function finalPrice(price: string, discount: string) {

  const base = Number(digits(price));
  const percent = Number(digits(discount));

  if (!base) {
    return 0;
  }

  if (!percent || percent >= 100) {
    return base;
  }

  return Math.round(base * (1 - percent / 100));
}

const text = (max: number, label: string) => z.string().trim().max(max, `${label} admite hasta ${max} caracteres.`);

const productObject = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'El nombre debe tener al menos 3 caracteres.')
    .max(200, 'El nombre admite hasta 200 caracteres.'),
  categoryId: z.string().regex(/^\d+$/, 'Selecciona una categoría.'),
  stock: z
    .number()
    .int('El stock debe ser un número entero.')
    .min(0, 'El stock no puede ser negativo.')
    .max(99999, 'El stock máximo es 99.999.'),
  tags: z.array(z.number().int().positive()),
  description: text(2000, 'La descripción').min(
    1,
    'Agrega una descripción del producto.',
  ),
  price: z.string().trim(),
  discount: z.string().trim(),
  materials: text(150, 'Este campo'),
  size: text(30, 'La talla'),
  color: text(50, 'El color'),
  imageCount: z.number().int().min(0),
});

/** Esquema del formulario según la acción: borrador o publicación. */
export function productSchema(mode: SaveMode) {

  return productObject.superRefine((values, context) => {

    const issue = (path: ProductField, message: string) => context.addIssue({ code: 'custom', path: [path], message });

    const price = Number(digits(values.price));
    const discount = values.discount.replace('%', '').trim();

    if (!digits(values.price)) {
      issue('price', 'Ingresa el precio del producto.');
    } else if (price < 1) {
      issue('price', 'El precio debe ser superior a $0.');
    } else if (price > 10000000) {
      issue('price', 'El precio máximo es $10.000.000.');
    }

    if (discount) {
      const final = finalPrice(values.price, values.discount);

      if (!/^\d+$/.test(discount)) {
        issue('discount', 'Ingresa un porcentaje entero.');
      } else if (Number(discount) <= 0) {
        issue('discount', 'Debe ser superior a 0');
      } else if (Number(discount) >= 100) {
        issue('discount', 'Debe ser inferior a 100');
      } else if (price >= 1 && (final < 1 || final >= price)) {
        issue(
          'discount',
          'El precio final debe quedar entre $1 y el precio normal.',
        );
      }
    }

    if (mode !== 'publish') {
      return;
    }

    if (values.stock < 1) {
      issue('stock', 'Agrega al menos 1 unidad para publicar.');
    }

    if (values.description.trim().length > 0 && values.description.trim().length < 20) {
      issue('description', 'Describe el producto con al menos 20 caracteres.');
    }

    if (values.imageCount < 1) {
      issue('images', 'Sube una imagen principal para publicar.');
    }
  });
}

/** Valida el formulario y devuelve el primer mensaje de cada campo. */
export function validateProduct( values: ProductFormValues, mode: SaveMode, imageCount: number, ): ProductErrors {

  const result = productSchema(mode).safeParse({ ...values, imageCount });
  const errors: ProductErrors = {};

  if (result.success) {
    return errors;
  }

  for (const issue of result.error.issues) {
    const field = issue.path[0] as ProductField;

    errors[field] ??= issue.message;
  }

  return errors;
}

/** Detalle especializado con solo los campos que admite la categoría. Vacío cuando no admite ninguno. */
export function toDetails( values: ProductFormValues, ): ProductDetails | undefined {

  const fields = categoryFields(values.categoryId);
  const details: ProductDetails = {};

  if (fields.materials) {
    details[fields.materials] = values.materials.trim() || null;
  }

  if (fields.size) {
    details.size = values.size.trim() || null;
  }

  if (fields.color) {
    details.color = values.color.trim() || null;
  }

  return Object.keys(details).length ? details : undefined;
}

/** Precio de oferta configurado por el descuento, o null si no hay descuento. */
export function offerPriceOf(values: ProductFormValues) {

  const price = Number(digits(values.price));
  const final = finalPrice(values.price, values.discount);

  return price && final < price ? final : null;
}

const year = 365 * 24 * 60 * 60 * 1000;

/**
 * Cambios de oferta para UpdateProductDto. El backend exige precio, inicio y término juntos:
 * se conserva la vigencia actual si sigue abierta; si no, la oferta dura un año desde hoy.
 */
export function offerChanges( offerPrice: number | null, product?: ManagedProduct | null, now = new Date(), ): UpdateProductInput {

  const current = product?.configuredOfferPrice ?? null;
  const open =
    product?.offerStartAt &&
    product.offerEndAt &&
    new Date(product.offerEndAt) > now;

  if (offerPrice === current && (offerPrice === null || open)) {
    return {};
  }

  if (offerPrice === null) {
    return { offerPrice: null, offerStartAt: null, offerEndAt: null };
  }

  return {
    offerPrice,
    offerStartAt: open ? product!.offerStartAt : now.toISOString(),
    offerEndAt: open
      ? product!.offerEndAt
      : new Date(now.getTime() + year).toISOString(),
  };
}

/** Cuerpo de CreateProductDto. La oferta se envía después con PATCH. */
export function toCreateInput(values: ProductFormValues, isActive: boolean) {

  const details = toDetails(values);

  return {
    categoryId: Number(values.categoryId),
    name: values.name.trim(),
    description: values.description.trim(),
    price: Number(digits(values.price)),
    stock: values.stock,
    co2Avoided: 0,
    isActive,
    sustainabilityAttributeIds: values.tags,
    ...(details ? { details } : {}),
  };
}

/** Cuerpo de UpdateProductDto con los datos del formulario, el estado y la oferta. */
export function toUpdateInput( values: ProductFormValues, isActive: boolean, product: ManagedProduct, ): UpdateProductInput {

  const {
    categoryId: _categoryId,
    co2Avoided: _co2Avoided,
    ...fields
  } = toCreateInput(values, isActive);

  return { ...fields, ...offerChanges(offerPriceOf(values), product) };
}

/** Valores del formulario a partir de ManagedProductDto. */
export function toFormValues(product: ManagedProduct): ProductFormValues {

  const offer = product.configuredOfferPrice;
  const discount =
    offer && product.price ? Math.round((1 - offer / product.price) * 100) : 0;
  const details = product.details ?? {};

  return {
    name: product.name,
    categoryId: String(product.categoryId),
    stock: product.stock,
    tags: product.sustainabilityAttributeIds ?? [],
    description: product.description ?? '',
    price: product.price ? clp(product.price) : '',
    discount: discount > 0 ? discount + '%' : '',
    materials:
      details.ingredients ?? details.material ?? details.composition ?? '',
    size: details.size ?? '',
    color: details.color ?? '',
  };
}
