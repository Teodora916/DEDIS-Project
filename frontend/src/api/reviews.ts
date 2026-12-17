import { apiClient } from './client';
import type { PagedResult } from './products';

export interface ReviewDto {
  id: string;
  /** First name and last-name initial. */
  authorName: string;
  rating: number;
  title: string | null;
  comment: string | null;
  isVerifiedPurchase: boolean;
  createdAt: string;
  isMine: boolean;
}

export interface ProductReviewsDto {
  averageRating: number;
  reviewCount: number;
  /** Count per rating, keys "1" to "5". */
  ratingDistribution: Record<string, number>;
  reviews: PagedResult<ReviewDto>;
  /** The logged-in user's own review, if any. */
  myReview: ReviewDto | null;
}

export interface CreateReviewInput {
  rating: number;
  title?: string;
  comment?: string;
}

export const REVIEWS_PAGE_SIZE = 5;

export const reviewsApi = {
  get: (productId: string, page = 1) =>
    apiClient.get<ProductReviewsDto>(`/api/products/${productId}/reviews?page=${page}&pageSize=${REVIEWS_PAGE_SIZE}`),
  create: (productId: string, input: CreateReviewInput) =>
    apiClient.post<ReviewDto>(`/api/products/${productId}/reviews`, input),
  remove: (productId: string, reviewId: string) =>
    apiClient.delete<void>(`/api/products/${productId}/reviews/${reviewId}`),
};
