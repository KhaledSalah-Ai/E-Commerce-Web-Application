import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { ProductService } from '../../services/product';
import { CartService } from '../../services/cart';
import { Product } from '../../models/product.model';

interface CategoryItem {
  id: number;
  name: string;
}

export interface ProductReview {
  id: string;
  author: string;
  rating: number;
  comment: string;
  date: string;
}

const DEFAULT_REVIEWS: ProductReview[] = [
  {
    id: 'seed-1',
    author: 'أحمد محمود',
    rating: 5,
    comment: 'جودة ممتازة وتوصيل سريع والتغليف كان محكم جداً. يستحق التجربة.',
    date: 'منذ يومين'
  },
  {
    id: 'seed-2',
    author: 'سارة حسن',
    rating: 4,
    comment: 'المنتج مطابق للوصف تماماً وسعره مناسب جداً مقارنة بالسوق.',
    date: 'منذ 5 أيام'
  }
];

@Component({
  selector: 'app-product-details',
  standalone: true,
  imports: [DecimalPipe, RouterLink, FormsModule],
  templateUrl: './product-details.html',
  styleUrl: './product-details.css'
})
export class ProductDetails implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly productService = inject(ProductService);
  private readonly cartService = inject(CartService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly apiBaseUrl = 'https://localhost:7053';
  private toastTimer?: ReturnType<typeof setTimeout>;
  private currentProductId = 0;

  readonly cartCount = toSignal(this.cartService.cartCount$, { initialValue: 0 });

  readonly product = signal<Product | null>(null);
  readonly categoryList = signal<CategoryItem[]>([]);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');
  readonly imageFailed = signal(false);
  readonly quantity = signal(1);
  readonly toastMessage = signal('');

  // بيانات التقييمات
  readonly reviews = signal<ProductReview[]>([]);
  readonly reviewerName = signal('');
  readonly reviewRating = signal(5);
  readonly reviewComment = signal('');
  readonly reviewError = signal('');

  private readonly categoryMap = computed(
    () => new Map(this.categoryList().map(c => [c.id, c.name] as const))
  );

  readonly resolvedCategoryName = computed(() => {
    const p = this.product();
    if (!p) return '';
    return p.categoryName?.trim() || this.categoryMap().get(p.categoryId) || '';
  });

  readonly averageRating = computed(() => {
    const list = this.reviews();
    if (list.length === 0) return 0;
    const sum = list.reduce((acc, r) => acc + r.rating, 0);
    return Number((sum / list.length).toFixed(1));
  });

  readonly isOutOfStock = computed(() => {
    const p = this.product();
    return !p || p.stockQuantity <= 0;
  });

  readonly maxQuantity = computed(() => {
    const p = this.product();
    return p && p.stockQuantity > 0 ? p.stockQuantity : 1;
  });

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.toastTimer));
  }

  ngOnInit(): void {
    this.loadCategories();

    this.route.paramMap.subscribe(params => {
      const rawId = params.get('id');
      const id = Number(rawId);
      if (!rawId || Number.isNaN(id) || id <= 0) {
        this.isLoading.set(false);
        this.errorMessage.set('معرّف المنتج غير صالح.');
        return;
      }
      this.currentProductId = id;
      this.loadReviews(id);
      this.loadProduct(id);
    });
  }

  loadCategories(): void {
    this.http.get<CategoryItem[]>(`${this.apiBaseUrl}/api/Categories`).subscribe({
      next: (data) => this.categoryList.set(data ?? []),
      error: (err) => console.error('Error loading categories:', err)
    });
  }

  loadProduct(id: number): void {
    this.isLoading.set(true);
    this.errorMessage.set('');
    this.imageFailed.set(false);
    this.quantity.set(1);

    this.productService.getById(id).subscribe({
      next: (data) => {
        this.product.set(data);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error loading product details:', err);
        this.errorMessage.set('تعذر تحميل تفاصيل المنتج. قد يكون غير متاح أو حدث خطأ في الاتصال.');
        this.isLoading.set(false);
      }
    });
  }

  private getReviewStorageKey(productId: number): string {
    return `novacart_reviews_${productId}`;
  }

  private loadReviews(productId: number): void {
    try {
      const saved = localStorage.getItem(this.getReviewStorageKey(productId));
      if (saved) {
        const parsed = JSON.parse(saved) as ProductReview[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.reviews.set(parsed);
          return;
        }
      }
    } catch (e) {
      console.error('Error reading reviews from storage:', e);
    }
    this.reviews.set([...DEFAULT_REVIEWS]);
  }

  private saveReviews(productId: number, list: ProductReview[]): void {
    try {
      localStorage.setItem(this.getReviewStorageKey(productId), JSON.stringify(list));
    } catch (e) {
      console.error('Error saving reviews to storage:', e);
    }
  }

  setRating(stars: number): void {
    this.reviewRating.set(stars);
  }

  submitReview(): void {
    const author = this.reviewerName().trim();
    const comment = this.reviewComment().trim();
    const rating = this.reviewRating();

    if (!author) {
      this.reviewError.set('من فضلك اكتب اسمك.');
      return;
    }
    if (!comment) {
      this.reviewError.set('من فضلك اكتب تعليقك عن المنتج.');
      return;
    }

    this.reviewError.set('');

    const newReview: ProductReview = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      author,
      rating,
      comment,
      date: 'الآن'
    };

    const updated = [newReview, ...this.reviews()];
    this.reviews.set(updated);
    if (this.currentProductId > 0) {
      this.saveReviews(this.currentProductId, updated);
    }

    this.reviewerName.set('');
    this.reviewComment.set('');
    this.reviewRating.set(5);
    this.showToast('تمت إضافة تقييمك بنجاح');
  }

  starsArray(count: number): number[] {
    return Array.from({ length: count }, (_, i) => i + 1);
  }

  increaseQty(): void {
    if (this.isOutOfStock()) return;
    this.quantity.update(q => (q < this.maxQuantity() ? q + 1 : q));
  }

  decreaseQty(): void {
    this.quantity.update(q => (q > 1 ? q - 1 : 1));
  }

  getImageUrl(imageUrl?: string): string {
    if (!imageUrl) return '';
    if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) return imageUrl;
    const normalizedPath = imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`;
    return `${this.apiBaseUrl}${normalizedPath}`;
  }

  hasImage(): boolean {
    return !!this.product()?.imageUrl && !this.imageFailed();
  }

  onImageError(): void {
    this.imageFailed.set(true);
  }

  addToCart(): void {
    const p = this.product();
    if (!p || this.isOutOfStock()) return;

    const qty = this.quantity();
    for (let i = 0; i < qty; i++) {
      this.cartService.addToCart(p as any);
    }
    this.showToast(`تمت إضافة "${p.name}" (${qty}) إلى العربة`);
  }

  goBack(): void {
    this.router.navigate(['/home']);
  }

  private showToast(message: string): void {
    clearTimeout(this.toastTimer);
    this.toastMessage.set(message);
    this.toastTimer = setTimeout(() => this.toastMessage.set(''), 2500);
  }
}