import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, MessageSquare, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/shared/Pagination';
import { reviewsApi, type ReviewDto } from '@/api/reviews';
import { useAuthStore } from '@/stores/authStore';
import { getLocale } from '@/i18n/config';
import { cn, formatNumber } from '@/lib/utils';

const TITLE_MAX = 200;
const COMMENT_MAX = 2000;

/** Reviews section of the product page: summary, the user's own review or a form, and the paged list. */
export function ProductReviews({ productId, productSlug }: { productId: string; productSlug: string }) {
  const { t } = useTranslation('shop');
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isAdmin = useAuthStore((s) => s.user?.role === 'ADMIN');
  const [page, setPage] = useState(1);

  const reviews = useQuery({
    queryKey: ['reviews', productId, page, isAuthenticated],
    queryFn: () => reviewsApi.get(productId, page),
    placeholderData: keepPreviousData,
  });

  // The product's average and count at the top of the page change too
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['reviews', productId] }),
      queryClient.invalidateQueries({ queryKey: ['product', productSlug] }),
    ]);

  const remove = useMutation({
    mutationFn: (review: ReviewDto) => reviewsApi.remove(productId, review.id),
    onSuccess: async () => {
      toast.success(t('reviews.deleted'));
      await refresh();
    },
  });
  const confirmRemove = (review: ReviewDto) => window.confirm(t('reviews.confirmDelete')) && remove.mutate(review);

  const data = reviews.data;

  return (
    <section id="reviews" className="mt-16 scroll-mt-28" aria-labelledby="reviews-title">
      <h2 id="reviews-title" className="text-2xl font-display font-bold text-text-primary mb-6">
        {t('reviews.title')}
      </h2>

      {!data ? (
        <div className="h-48 bg-surface-subtle rounded-2xl animate-pulse" aria-busy="true" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="flex flex-col gap-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-end gap-3 mb-2">
                  <span className="text-4xl font-bold text-text-primary">
                    {data.reviewCount > 0 ? formatNumber(data.averageRating, 1) : '–'}
                  </span>
                  <span className="text-text-muted mb-1">/ 5</span>
                </div>
                <Stars rating={data.averageRating} className="mb-1" />
                <p className="text-sm text-text-muted mb-5">
                  {data.reviewCount > 0 ? t('product.reviewCount', { count: data.reviewCount }) : t('card.noReviews')}
                </p>
                <ul className="flex flex-col gap-2">
                  {[5, 4, 3, 2, 1].map((rating) => {
                    const count = data.ratingDistribution[rating] ?? 0;
                    const share = data.reviewCount > 0 ? (count / data.reviewCount) * 100 : 0;
                    return (
                      <li key={rating} className="flex items-center gap-3 text-sm">
                        <span className="w-8 flex items-center gap-1 text-text-secondary">
                          {rating} <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        </span>
                        <span className="flex-1 h-2 rounded-full bg-surface-subtle overflow-hidden">
                          <span className="block h-full bg-amber-400 rounded-full" style={{ width: `${share}%` }} />
                        </span>
                        <span className="w-6 text-right text-text-muted">{count}</span>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>

            {data.myReview ? (
              <Card>
                <CardContent className="p-6">
                  <h3 className="font-bold text-text-primary mb-3">{t('reviews.yourReview')}</h3>
                  <ReviewItem review={data.myReview} onDelete={confirmRemove} deleting={remove.isPending} />
                </CardContent>
              </Card>
            ) : isAuthenticated ? (
              <ReviewForm productId={productId} onCreated={refresh} />
            ) : (
              <LoginPrompt />
            )}
          </div>

          <div className="lg:col-span-2">
            {data.reviews.items.length === 0 ? (
              <div className="h-full min-h-40 flex flex-col items-center justify-center text-center p-8 border border-dashed border-surface-border rounded-2xl">
                <MessageSquare className="w-10 h-10 text-text-muted mb-3" />
                <p className="text-text-muted">{t('reviews.empty')}</p>
              </div>
            ) : (
              <>
                <ul className={cn('flex flex-col gap-4 transition-opacity', reviews.isPlaceholderData && 'opacity-60')}>
                  {data.reviews.items.map((review) => (
                    <li key={review.id}>
                      <Card>
                        <CardContent className="p-6">
                          <ReviewItem
                            review={review}
                            onDelete={review.isMine || isAdmin ? confirmRemove : undefined}
                            deleting={remove.isPending}
                          />
                        </CardContent>
                      </Card>
                    </li>
                  ))}
                </ul>
                <Pagination
                  page={data.reviews.page}
                  totalPages={data.reviews.totalPages}
                  onPageChange={setPage}
                  className="mt-6"
                />
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function ReviewItem({
  review,
  onDelete,
  deleting,
}: {
  review: ReviewDto;
  onDelete?: (review: ReviewDto) => void;
  deleting: boolean;
}) {
  const { t } = useTranslation('shop');
  const date = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium' }).format(new Date(review.createdAt));

  return (
    <article>
      <div className="flex items-start justify-between gap-4 mb-2">
        <div>
          <Stars rating={review.rating} />
          {review.title && <h4 className="font-semibold text-text-primary mt-2">{review.title}</h4>}
        </div>
        {onDelete && (
          <button
            type="button"
            onClick={() => onDelete(review)}
            disabled={deleting}
            aria-label={t('reviews.delete')}
            title={t('reviews.delete')}
            className="p-1.5 rounded-lg text-text-muted hover:text-red-500 hover:bg-red-500/10 disabled:opacity-50 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
      {review.comment && <p className="text-text-secondary text-sm leading-relaxed whitespace-pre-line mb-3">{review.comment}</p>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
        <span className="font-medium text-text-primary">{review.authorName}</span>
        <span>{date}</span>
        {review.isVerifiedPurchase && (
          <span className="flex items-center gap-1 text-accent font-medium">
            <BadgeCheck className="w-3.5 h-3.5" /> {t('reviews.verified')}
          </span>
        )}
      </div>
    </article>
  );
}

function ReviewForm({ productId, onCreated }: { productId: string; onCreated: () => Promise<unknown> }) {
  const { t } = useTranslation('shop');
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [missingRating, setMissingRating] = useState(false);

  const create = useMutation({
    mutationFn: () => reviewsApi.create(productId, { rating, title: title.trim() || undefined, comment: comment.trim() || undefined }),
    onSuccess: async () => {
      toast.success(t('reviews.thanks'));
      await onCreated();
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (rating === 0) {
      setMissingRating(true);
      return;
    }
    create.mutate();
  };

  const shown = hover || rating;

  return (
    <Card>
      <CardContent className="p-6">
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <h3 className="font-bold text-text-primary">{t('reviews.write')}</h3>

          <div>
            <div role="radiogroup" aria-label={t('reviews.rating')} className="flex gap-1" onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  role="radio"
                  aria-checked={rating === star}
                  aria-label={t('reviews.stars', { count: star })}
                  onMouseEnter={() => setHover(star)}
                  onClick={() => {
                    setRating(star);
                    setMissingRating(false);
                  }}
                  className="p-0.5"
                >
                  <Star
                    className={cn(
                      'w-7 h-7 transition-colors',
                      star <= shown ? 'fill-amber-400 text-amber-400' : 'text-surface-border',
                    )}
                  />
                </button>
              ))}
            </div>
            {missingRating && (
              <p className="text-xs text-red-500 mt-1" role="alert">
                {t('reviews.ratingRequired')}
              </p>
            )}
          </div>

          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-text-secondary">{t('reviews.titleLabel')}</span>
            <Input value={title} maxLength={TITLE_MAX} onChange={(e) => setTitle(e.target.value)} />
          </label>

          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-text-secondary">{t('reviews.commentLabel')}</span>
            <textarea
              value={comment}
              maxLength={COMMENT_MAX}
              rows={4}
              onChange={(e) => setComment(e.target.value)}
              className="w-full rounded-md border border-surface-border bg-surface-card px-3 py-2 text-sm text-text-primary outline-none transition-colors focus-visible:border-primary resize-y"
            />
            <span className="text-xs text-text-muted self-end">
              {comment.length} / {COMMENT_MAX}
            </span>
          </label>

          <Button type="submit" disabled={create.isPending}>
            {t('reviews.submit')}
          </Button>
          <p className="text-xs text-text-muted">{t('reviews.verifiedHint')}</p>
        </form>
      </CardContent>
    </Card>
  );
}

function LoginPrompt() {
  const { t } = useTranslation('shop');
  const location = useLocation();
  return (
    <Card>
      <CardContent className="p-6 text-center">
        <p className="text-sm text-text-muted mb-4">{t('reviews.loginPrompt')}</p>
        <Link to={`/auth/login?next=${encodeURIComponent(location.pathname)}`}>
          <Button variant="secondary" className="w-full">
            {t('reviews.login')}
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}

export function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <div className={cn('flex', className)} aria-hidden="true">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn('w-4 h-4', star <= Math.round(rating) ? 'fill-amber-400 text-amber-400' : 'text-surface-border')}
        />
      ))}
    </div>
  );
}
