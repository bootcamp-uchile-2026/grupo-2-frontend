import { ShopCard } from './ProductCard';
import { productUrl } from '../data/products';
import { productCategorySlugs } from '../data/categories';
import type { ApiProduct } from '../api/client';

export function CatalogProductCard({ product, presentation, }: { product: ApiProduct; presentation?: 'home' | 'catalog'; }) {

  const category = productCategorySlugs[product.categoryId];

  return (
    <ShopCard
      presentation={presentation}
      name={product.name}
      originalPrice={product.price}
      category={category}
      fileId={product.primaryImageFileId}
      href={productUrl({
        name: product.name,
        department: category,
        productId: product.id,
      })}
      price={product.finalPrice}
      rating={product.rating}
      available={product.available}
      discount={product.discountPercentage}
      attributes={product.attributes}
      selection={{
        name: product.name,
        productId: product.id,
        category,
        fileId: product.primaryImageFileId,
        originalPrice: product.price,
        size: 'Única',
        color: 'Único',
        price: product.finalPrice,
        co2Avoided: product.co2Avoided,
        greenPoints: product.greenPoints,
      }}
    />
  );
}
