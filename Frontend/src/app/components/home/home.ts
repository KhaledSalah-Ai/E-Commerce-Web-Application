import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../services/cart';
import { ProductService } from '../../services/product';
import { AuthService } from '../../services/auth';
import { Product } from '../../models/product.model';


type SortOption = 'default' | 'price-asc' | 'price-desc';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [DecimalPipe, RouterLink, FormsModule],
  templateUrl: './home.html',
  styleUrl: './home.css'
})
export class Home implements OnInit {
  private readonly router = inject(Router);
  private readonly cartService = inject(CartService);
  private readonly authService = inject(AuthService);
  private readonly productService = inject(ProductService);
  private readonly destroyRef = inject(DestroyRef);

private readonly apiBaseUrl = 'https://localhost:7053';
  private toastTimer?: ReturnType<typeof setTimeout>;

  // الاشتراك يُلغى تلقائياً عند تدمير الكومبوننت
  readonly cartCount = toSignal(this.cartService.cartCount$, { initialValue: 0 });

  readonly products = signal<Product[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal('');

  readonly searchTerm = signal('');
  readonly selectedCategory = signal<string | null>(null);
  readonly sortBy = signal<SortOption>('default');

  readonly toastMessage = signal('');
  readonly failedImages = signal<ReadonlySet<Product['id']>>(new Set());

  readonly skeletons = Array.from({ length: 8 });
  readonly currentYear = new Date().getFullYear();

  readonly categories = computed(() => {
    const names = this.products()
      .map(p => p.categoryName)
      .filter((name): name is string => !!name);
    return [...new Set(names)];
  });

  readonly filteredProducts = computed(() => {
    const query = this.searchTerm().trim().toLowerCase();
    const category = this.selectedCategory();

    let result = this.products().filter(p => {
      const matchesCategory = !category || p.categoryName === category;
      const matchesQuery =
        !query ||
        p.name.toLowerCase().includes(query) ||
        (p.categoryName ?? '').toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });

    switch (this.sortBy()) {
      case 'price-asc':
        result = [...result].sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        result = [...result].sort((a, b) => b.price - a.price);
        break;
    }
    return result;
  });

  readonly hasFilters = computed(
    () => this.searchTerm().trim().length > 0 || this.selectedCategory() !== null
  );

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.toastTimer));
  }

  get isLoggedIn(): boolean {
    return this.authService.isLoggedIn();
  }

  get userDisplayName(): string {
    return this.authService.getUserDisplayName();
  }

  get isManager(): boolean {
    return this.authService.isManager();
  }

  ngOnInit(): void {
    this.loadProducts();
  }

  loadProducts(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.productService.getAll().subscribe({
      next: (data) => {
        this.products.set(data);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error loading products:', err);
        this.errorMessage.set('تعذر تحميل المنتجات من الخادم. تأكد من اتصالك وحاول مرة أخرى.');
        this.isLoading.set(false);
      }
    });
  }

  selectCategory(category: string | null): void {
    this.selectedCategory.set(category);
  }

  clearSearch(): void {
    this.searchTerm.set('');
  }

  resetFilters(): void {
    this.searchTerm.set('');
    this.selectedCategory.set(null);
  }

  getImageUrl(imageUrl?: string): string {
    if (!imageUrl) {
      return '';
    }
    if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
      return imageUrl;
    }
    const normalizedPath = imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`;
    return `${this.apiBaseUrl}${normalizedPath}`;
  }

  hasImage(product: Product): boolean {
    return !!product.imageUrl && !this.failedImages().has(product.id);
  }

  onImageError(product: Product): void {
    this.failedImages.update(current => new Set(current).add(product.id));
  }

  addToCart(product: Product): void {
    this.cartService.addToCart(product as any);
    this.showToast(`تمت إضافة "${product.name}" إلى السلة`);
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  private showToast(message: string): void {
    clearTimeout(this.toastTimer);
    this.toastMessage.set(message);
    this.toastTimer = setTimeout(() => this.toastMessage.set(''), 2500);
  }
}