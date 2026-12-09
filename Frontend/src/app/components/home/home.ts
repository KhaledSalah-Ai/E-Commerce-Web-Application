import { Component, DestroyRef, HostListener, OnInit, computed, inject, signal } from '@angular/core';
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

  readonly cartCount = toSignal(this.cartService.cartCount$, { initialValue: 0 });

  readonly products = signal<Product[]>([]);
  readonly categoryList = signal<CategoryItem[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal('');

  readonly searchTerm = signal('');
  readonly selectedCategory = signal<string | null>(null);
  readonly sortBy = signal<SortOption>('default');

  readonly toastMessage = signal('');
  readonly failedImages = signal<ReadonlySet<Product['id']>>(new Set());
  readonly userMenuOpen = signal(false);

  readonly skeletons = Array.from({ length: 8 });
  readonly currentYear = new Date().getFullYear();

  get isLoggedIn(): boolean {
    return this.authService.isLoggedIn();
  }

  get isManager(): boolean {
    return this.authService.hasRole?.('Manager') ?? this.authService.isManager?.() ?? false;
  }

  get userDisplayName(): string {
    return this.authService.getUserEmail?.() ?? this.authService.userEmail ?? '';
  }

  get shortUserName(): string {
    const raw = this.userDisplayName.trim();
    if (!raw) return 'عميلنا';
    const localPart = raw.includes('@') ? raw.split('@')[0] : raw;
    return localPart.charAt(0).toUpperCase() + localPart.slice(1);
  }

  get userInitial(): string {
    return (this.shortUserName.charAt(0) || 'N').toUpperCase();
  }

  private readonly categoryMap = computed(
    () => new Map(this.categoryList().map(c => [c.id, c.name] as const))
  );

  categoryNameOf(p: Product): string {
    return p.categoryName || this.categoryMap().get(p.categoryId) || '';
  }

  readonly categories = computed(() => {
    const fromApi = this.categoryList().map(c => c.name);
    if (fromApi.length > 0) return fromApi;
    const names = this.products().map(p => this.categoryNameOf(p)).filter(n => !!n);
    return [...new Set(names)];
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

  ngOnInit(): void {
    this.loadProducts();
    this.loadCategories();
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.userMenuOpen()) {
      this.userMenuOpen.set(false);
    }
  }

  toggleUserMenu(): void {
    this.userMenuOpen.update(v => !v);
  }

  closeUserMenu(): void {
    this.userMenuOpen.set(false);
  }

  loadProducts(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');
    this.productService.getProducts().subscribe({
      next: (data) => {
        this.products.set(data ?? []);
        this.isLoading.set(false);
      },
      error: () => {
        this.errorMessage.set('تعذر تحميل المنتجات حالياً. تأكد من تشغيل السيرفر.');
        this.isLoading.set(false);
      }
    });
  }

  private loadCategories(): void {
    this.http.get<CategoryItem[]>(`${this.apiBaseUrl}/api/Categories`).subscribe({
      next: (data) => this.categoryList.set(data ?? []),
      error: () => {}
    });
  }

  pickCategory(category: string | null, section?: HTMLElement): void {
    this.selectedCategory.set(category);
    section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  clearSearch(): void {
    this.searchTerm.set('');
  }

  resetFilters(): void {
    this.searchTerm.set('');
    this.selectedCategory.set(null);
    this.sortBy.set('default');
  }

  hasImage(p: Product): boolean {
    return !!p.imageUrl && !this.failedImages().has(p.id);
  }

  getImageUrl(imageUrl?: string): string {
    if (!imageUrl) return '';
    return imageUrl.startsWith('http') ? imageUrl : `${this.apiBaseUrl}${imageUrl}`;
  }

  onImageError(p: Product): void {
    this.failedImages.update(set => {
      const next = new Set(set);
      next.add(p.id);
      return next;
    });
  }

  addToCart(p: Product): void {
    this.cartService.addToCart(p);
    this.showToast(`تمت إضافة "${p.name}" إلى العربة`);
  }

  logout(): void {
    this.closeUserMenu();
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  private showToast(message: string): void {
    this.toastMessage.set(message);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastMessage.set(''), 2600);
  }
}