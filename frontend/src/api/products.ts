/** Product as returned in lists, cards and calculator recommendations. */
export interface ProductListDto {
  id: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice: number | null;
  stockQuantity: number;
  categoryName: string;
  imageUrl: string | null;
  averageRating: number;
  reviewCount: number;
  isSmartDevice: boolean;
  smartProtocol: string | null;
  wattageLed: number | null;
  wattageOld: number | null;
  isLowStock: boolean;
  isFeatured: boolean;
}
