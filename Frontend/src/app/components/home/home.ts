import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../services/cart';
import { ProductService } from '../../services/product';
import { AuthService } from '../../services/auth';
import { Product } from '../../models/product.model';

type SortOption = 'default' | 'price-asc' | 'price-desc';
interface CategoryItem { id: number; name: string; }
interface Offer {
  tag: string;
  title: string;
  text: string;
  icon: string;
  category: string;
  theme: 'orange' | 'olive';
}

const CATEGORY_ICONS: Record<string, string> = {
  'إلكترونيات': '🎧',
  'أزياء': '👗',
  'المنزل والمطبخ': '🏡',
  'رياضة ولياقة': '🏋️',
  'جمال وعناية': '💄'
};

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [DecimalPipe, RouterLink, FormsModule],
  templateUrl: './home.html',
  styleUrl: './home.css'
})
export class Home implements OnInit {
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly cartService = inject(CartService);
  private readonly authService = inject(AuthService);
  private readonly productService = inject(ProductService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly apiBaseUrl = 'https://localhost:7053';
  private toastTimer?: ReturnType<typeof setTimeout>;

  readonly offers: Offer[] = [
    {
      tag: 'عرض الأسبوع',
      title: 'عروض مميزة على الإلكترونيات',
      text: 'سماعات وهواتف وساعات ذكية',
      icon: '🎧',
      category: 'إلكترونيات',
      theme: 'orange'
    },
    {
      tag: 'وصل حديثاً',
      title: 'تشكيلة الأزياء الجديدة',
      text: 'ملابس وأحذية وإكسسوارات',
      icon: '👗',
      category: 'أزياء',
      theme: 'olive'
    }
  ];

  readonly cartCount = toSignal(this.cartService.cartCount$, { initialValue: 0 });

  readonly products = signal<Product[]>([]);
  readonly categoryList = signal<CategoryItem[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal('');

  readonly searchTerm = signal('');
  readonly selectedCategory = signal<string | null>(null);
  readonly sortBy = signal<SortOption>('default');
  readonly userMenuOpen = signal(false);

  readonly toastMessage = signal('');
  readonly failedImages = signal<ReadonlySet<Product['id']>>(new Set());

  readonly skeletons = Array.from({ length: 8 });
  readonly currentYear = new Date().getFullYear();

  private readonly categoryMap = computed(
    () => new Map(this.categoryList().map(c => [c.id, c.name] as const))
  );

  categoryNameOf(p: Product): string {
    return p.categoryName || this.categoryMap().get(p.categoryId) || '';
  }

  categoryIcon(name: string): string {
    return CATEGORY_ICONS[name] ?? '🏷️';
  }

  readonly categories = computed(() => {
    const fromApi = this.categoryList().map(c => c.name);
    if (fromApi.length > 0) return fromApi;
    const names = this.products().map(p => this.categoryNameOf(p)).filter(n => !!n);
    return [...new Set(names)];
  });

  readonly categoryCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const p of this.products()) {
      const name = this.categoryNameOf(p);
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return counts;
  });

  readonly filteredProducts = computed(() => {
    const query = this.searchTerm().trim().toLowerCase();
    const category = this.selectedCategory();

    let result = this.products().filter(p => {
      const catName = this.categoryNameOf(p);
      const matchesCategory = !category || catName === category;
      const matchesQuery =
        !query ||
        p.name.toLowerCase().includes(query) ||
        catName.toLowerCase().includes(query);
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

  get isLoggedIn(): boolean { return this.authService.isLoggedIn(); }
  get userDisplayName(): string { return this.authService.getUserDisplayName(); }
  get isManager(): boolean { return this.authService.isManager(); }

  get shortUserName(): string {
    const name = this.userDisplayName?.trim();
    if (!name) return 'حسابي';
    const firstPart = name.split(/[\s@]+/)[0];
    return firstPart.slice(0, 14);
  }

  get userInitial(): string {
    const source = (this.shortUserName || this.userDisplayName || 'U').trim();
    return source.charAt(0).toUpperCase() || 'U';
  }

  toggleUserMenu(): void {
    this.userMenuOpen.update(open => !open);
  }

  closeUserMenu(): void {
    this.userMenuOpen.set(false);
  }

  ngOnInit(): void {
    this.loadCategories();
    this.loadProducts();
  }

  loadCategories(): void {
    this.http.get<CategoryItem[]>(`${this.apiBaseUrl}/api/Categories`).subscribe({
      next: (data) => this.categoryList.set(data),
      error: (err) => console.error('Error loading categories:', err)
    });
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

  pickCategory(category: string | null, target?: HTMLElement): void {
    this.selectedCategory.set(category);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  clearSearch(): void { this.searchTerm.set(''); }

  resetFilters(): void {
    this.searchTerm.set('');
    this.selectedCategory.set(null);
  }

  getImageUrl(imageUrl?: string): string {
    if (!imageUrl) return '';
    if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) return imageUrl;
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
    this.closeUserMenu();
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  private showToast(message: string): void {
    clearTimeout(this.toastTimer);
    this.toastMessage.set(message);
    this.toastTimer = setTimeout(() => this.toastMessage.set(''), 2500);
  }
}