import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { CreateProduct, Product, UpdateProduct } from '../../models/product.model';
import { ProductService } from '../../services/product';
import { CategoryDto, CategoryService } from '../../services/category';
import { AuthService } from '../../services/auth';

export interface OrderItemDto {
  productId: number;
  productName?: string;
  quantity: number;
}

export interface ManagerOrderDto {
  id: number;
  orderNumber?: string;
  orderDate?: string;
  totalAmount?: number;
  orderStatus: string;
  customerName?: string;
  customerEmail?: string;
  userId?: number | string;
  items?: OrderItemDto[];
}

export interface ManagerUserDto {
  id: number | string;
  fullName?: string;
  userName?: string;
  email?: string;
  phoneNumber?: string;
  isActive?: boolean;
  createdAt?: string;
}

interface ProductStat { id: number; name: string; quantity: number; orders: number; }
interface CustomerStat { key: string; name: string; orders: number; cancelled: number; spent: number; }

@Component({
  selector: 'app-manager-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './manager-dashboard.html',
  styleUrl: './manager-dashboard.css'
})
export class ManagerDashboard implements OnInit, OnDestroy {
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(CategoryService);
  private readonly authService = inject(AuthService);
  private readonly http = inject(HttpClient);

  private readonly apiBaseUrl = 'https://localhost:7053';
  private alertTimer?: ReturnType<typeof setTimeout>;

  @ViewChild('fileInput') fileInput?: ElementRef<HTMLInputElement>;

  activeTab: 'products' | 'categories' | 'orders' | 'users' | 'insights' = 'products';
  isManager = false;

  // المنتجات
  products: Product[] = [];
  categories: CategoryDto[] = [];
  selectedImageFile: File | null = null;
  imagePreview: string | null = null;
  productSearch = '';
  loadingProducts = true;
  readonly lowStockThreshold = 5;
  deletingProductId: number | null = null;

  newProduct: CreateProduct = {
    name: '',
    description: '',
    price: 0,
    stockQuantity: 1,
    categoryId: 0,
    image: null
  };

  editingProductId: number | null = null;
  editProductModel: UpdateProduct = {
    name: '',
    description: '',
    price: 0,
    stockQuantity: 0,
    categoryId: 0
  };

  // التصنيفات
  newCategoryName = '';
  newCategoryDescription = '';

  // الطلبات
  orders: ManagerOrderDto[] = [];
  ordersUnavailable = false;
  orderSearch = '';
  orderFilter = 'all';
  orderStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

  private readonly statusLabels: Record<string, string> = {
    Pending: 'قيد الانتظار',
    Confirmed: 'مؤكد',
    Processing: 'قيد التجهيز',
    Shipped: 'تم الشحن',
    Delivered: 'تم التسليم',
    Cancelled: 'ملغي'
  };

  private readonly statusClasses: Record<string, string> = {
    Pending: 'badge-warning',
    Confirmed: 'badge-info',
    Processing: 'badge-info',
    Shipped: 'badge-brand',
    Delivered: 'badge-success',
    Cancelled: 'badge-danger'
  };

  // المستخدمون
  users: ManagerUserDto[] = [];
  usersUnavailable = false;
  userSearch = '';

  // المؤشرات
  topProducts: ProductStat[] = [];
  topCustomers: CustomerStat[] = [];
  topCancellers: CustomerStat[] = [];
  hasItemsData = false;
  private customerStatsMap = new Map<string, CustomerStat>();

  // رسائل الحالة
  message = '';
  errorMessage = '';
  isSubmitting = false;

  // ================== بيانات محسوبة ==================
  get filteredProducts(): Product[] {
    const q = this.productSearch.trim().toLowerCase();
    if (!q) return this.products;
    return this.products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.categoryName || this.categoryName(p.categoryId)).toLowerCase().includes(q)
    );
  }

  get filteredOrders(): ManagerOrderDto[] {
    const q = this.orderSearch.trim().toLowerCase();
    return this.orders.filter((o) => {
      const statusOk = this.orderFilter === 'all' || o.orderStatus === this.orderFilter;
      const textOk =
        !q || String(o.id).includes(q) || (o.customerName ?? '').toLowerCase().includes(q);
      return statusOk && textOk;
    });
  }

  get lowStockCount(): number {
    return this.products.filter((p) => p.stockQuantity <= this.lowStockThreshold).length;
  }

  get pendingOrdersCount(): number {
    return this.orders.filter((o) => o.orderStatus === 'Pending').length;
  }

  categoryName(id: number): string {
    return this.categories.find((c) => c.id === id)?.name ?? String(id);
  }

  productCountFor(categoryId: number): number {
    return this.products.filter((p) => p.categoryId === categoryId).length;
  }

  statusLabel(status: string): string {
    return this.statusLabels[status] ?? status;
  }

  statusClass(status: string): string {
    return this.statusClasses[status] ?? 'badge-neutral';
  }

  // ================== دورة الحياة ==================
  ngOnInit(): void {
    this.isManager = this.authService.isManager();
    this.loadCategories();
    this.loadProducts();
    this.loadOrders();
    this.loadUsers();
  }

  ngOnDestroy(): void {
    this.revokePreview();
    clearTimeout(this.alertTimer);
  }

  // ================== أدوات مساعدة ==================
  private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');
    return new HttpHeaders({ Authorization: token ? `Bearer ${token}` : '' });
  }

  private clearAlerts(): void {
    clearTimeout(this.alertTimer);
    this.message = '';
    this.errorMessage = '';
  }

  private showSuccess(text: string): void {
    this.clearAlerts();
    this.message = text;
    this.alertTimer = setTimeout(() => (this.message = ''), 4000);
  }

  private showError(text: string): void {
    this.clearAlerts();
    this.errorMessage = text;
  }

  private revokePreview(): void {
    if (this.imagePreview) URL.revokeObjectURL(this.imagePreview);
    this.imagePreview = null;
  }

  getImageUrl(imageUrl?: string): string {
    if (!imageUrl) return 'assets/placeholder.png';
    if (imageUrl.startsWith('http')) return imageUrl;
    return `${this.apiBaseUrl}${imageUrl}`;
  }

  // ================== المنتجات ==================
  loadProducts(): void {
    this.loadingProducts = true;
    this.productService.getAll().subscribe({
      next: (data) => {
        this.products = data;
        this.loadingProducts = false;
      },
      error: () => {
        this.loadingProducts = false;
        this.showError('تعذر تحميل قائمة المنتجات.');
      }
    });
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files.length > 0 ? input.files[0] : null;

    this.revokePreview();
    this.selectedImageFile = file;
    this.newProduct.image = file;
    if (file) this.imagePreview = URL.createObjectURL(file);
  }

  createProduct(): void {
    if (!this.newProduct.name.trim() || !this.newProduct.categoryId) {
      this.showError('يرجى إدخال اسم المنتج واختيار التصنيف.');
      return;
    }
    if (this.newProduct.price < 0 || this.newProduct.stockQuantity < 0) {
      this.showError('السعر والكمية يجب ألا يكونا أقل من صفر.');
      return;
    }

    this.clearAlerts();
    this.isSubmitting = true;
    this.productService.create(this.newProduct, this.selectedImageFile).subscribe({
      next: (created) => {
        this.products = [created, ...this.products];
        this.isSubmitting = false;
        this.resetCreateForm();
        this.showSuccess('تمت إضافة المنتج بنجاح.');
      },
      error: (err) => {
        this.isSubmitting = false;
        this.showError(err?.error?.message || 'حدث خطأ أثناء إضافة المنتج. تأكد من صلاحية المدير.');
      }
    });
  }

  resetCreateForm(): void {
    this.newProduct = {
      name: '',
      description: '',
      price: 0,
      stockQuantity: 1,
      categoryId: this.categories.length > 0 ? this.categories[0].id : 0,
      image: null
    };
    this.selectedImageFile = null;
    this.revokePreview();
    if (this.fileInput) this.fileInput.nativeElement.value = '';
  }

  startEditProduct(product: Product): void {
    this.clearAlerts();
    this.deletingProductId = null;
    this.editingProductId = product.id;
    this.editProductModel = {
      name: product.name,
      description: product.description,
      price: product.price,
      stockQuantity: product.stockQuantity,
      categoryId: product.categoryId
    };
  }

  cancelEditProduct(): void {
    this.editingProductId = null;
  }

  saveProductUpdate(id: number): void {
    if (!this.editProductModel.name.trim()) {
      this.showError('اسم المنتج لا يمكن أن يكون فارغاً.');
      return;
    }
    this.clearAlerts();
    this.productService.update(id, this.editProductModel).subscribe({
      next: () => {
        this.editingProductId = null;
        this.loadProducts();
        this.showSuccess('تم تحديث بيانات المنتج.');
      },
      error: (err) => this.showError(err?.error?.message || 'فشل تحديث المنتج.')
    });
  }

  deleteProduct(id: number): void {
    this.clearAlerts();
    this.productService.delete(id).subscribe({
      next: () => {
        this.products = this.products.filter((p) => p.id !== id);
        this.deletingProductId = null;
        this.showSuccess('تم حذف المنتج.');
      },
      error: (err) => {
        this.deletingProductId = null;
        this.showError(err?.error?.message || 'فشل حذف المنتج.');
      }
    });
  }

  // ================== التصنيفات ==================
  loadCategories(): void {
    this.categoryService.getAll().subscribe({
      next: (data) => {
        this.categories = data;
        if (!this.newProduct.categoryId && data.length > 0) {
          this.newProduct.categoryId = data[0].id;
        }
      },
      error: () => this.showError('تعذر تحميل التصنيفات.')
    });
  }

  addCategory(): void {
    if (!this.newCategoryName.trim()) {
      this.showError('يرجى إدخال اسم التصنيف.');
      return;
    }

    this.clearAlerts();
    this.categoryService
      .create({
        name: this.newCategoryName.trim(),
        description: this.newCategoryDescription.trim() || undefined
      })
      .subscribe({
        next: (created) => {
          this.categories = [...this.categories, created];
          if (!this.newProduct.categoryId) this.newProduct.categoryId = created.id;
          this.newCategoryName = '';
          this.newCategoryDescription = '';
          this.showSuccess('تمت إضافة التصنيف.');
        },
        error: (err) => this.showError(err?.error?.message || 'فشل إضافة التصنيف.')
      });
  }

  // ================== المستخدمون ==================
  get filteredUsers(): ManagerUserDto[] {
    const q = this.userSearch.trim().toLowerCase();
    if (!q) return this.users;
    return this.users.filter((u) =>
      [u.fullName, u.userName, u.email, u.phoneNumber].some((v) => (v ?? '').toLowerCase().includes(q))
    );
  }

  loadUsers(): void {
    // مهم: لازم الـ API يرجّع مستخدمين هذا المدير فقط (الفلترة على السيرفر وليس هنا)
    this.http
      .get<ManagerUserDto[]>(`${this.apiBaseUrl}/api/Users`, { headers: this.getAuthHeaders() })
      .subscribe({
        next: (data) => {
          this.users = data;
          this.usersUnavailable = false;
        },
        error: () => (this.usersUnavailable = true)
      });
  }

  toggleUserActive(user: ManagerUserDto): void {
    const next = !(user.isActive ?? true);
    this.http
      .put(`${this.apiBaseUrl}/api/Users/${user.id}/active`, JSON.stringify(next), {
        headers: this.getAuthHeaders().set('Content-Type', 'application/json')
      })
      .subscribe({
        next: () => {
          user.isActive = next;
          this.showSuccess(next ? 'تم تفعيل المستخدم.' : 'تم إيقاف المستخدم.');
        },
        error: (err) => this.showError(err?.error?.message || 'فشل تحديث حالة المستخدم.')
      });
  }

  userStats(u: ManagerUserDto): CustomerStat | undefined {
    return (
      this.customerStatsMap.get(String(u.id)) ??
      this.customerStatsMap.get(u.email ?? '') ??
      this.customerStatsMap.get(u.fullName ?? '')
    );
  }

  // ================== المؤشرات ==================
  private computeInsights(): void {
    const products = new Map<number, ProductStat>();
    const customers = new Map<string, CustomerStat>();
    this.hasItemsData = this.orders.some((o) => (o.items?.length ?? 0) > 0);

    for (const o of this.orders) {
      const cancelled = o.orderStatus === 'Cancelled';
      const key = String(o.userId ?? o.customerEmail ?? o.customerName ?? '');

      if (key) {
        const s = customers.get(key) ?? {
          key,
          name: o.customerName || o.customerEmail || `مستخدم #${o.userId}`,
          orders: 0,
          cancelled: 0,
          spent: 0
        };
        s.orders++;
        if (cancelled) s.cancelled++;
        else s.spent += o.totalAmount ?? 0;
        customers.set(key, s);
        // نخزّن نفس الإحصائية تحت الإيميل والاسم لسهولة الربط بجدول المستخدمين
        if (o.customerEmail) customers.set(o.customerEmail, s);
        if (o.customerName) customers.set(o.customerName, s);
      }

      if (!cancelled) {
        for (const it of o.items ?? []) {
          const p = products.get(it.productId) ?? {
            id: it.productId,
            name:
              it.productName ||
              this.products.find((x) => x.id === it.productId)?.name ||
              `منتج #${it.productId}`,
            quantity: 0,
            orders: 0
          };
          p.quantity += it.quantity;
          p.orders++;
          products.set(it.productId, p);
        }
      }
    }

    this.customerStatsMap = customers;
    const unique = [...new Set(customers.values())];

    this.topProducts = [...products.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5);
    this.topCustomers = [...unique].sort((a, b) => b.orders - a.orders).slice(0, 5);
    this.topCancellers = unique
      .filter((c) => c.cancelled > 0)
      .sort((a, b) => b.cancelled - a.cancelled || b.cancelled / b.orders - a.cancelled / a.orders)
      .slice(0, 5);
  }

  barWidth(value: number, max: number): number {
    return max > 0 ? Math.round((value / max) * 100) : 0;
  }

  cancelRate(c: CustomerStat): number {
    return c.orders ? Math.round((c.cancelled / c.orders) * 100) : 0;
  }

  // ================== الطلبات ==================
  loadOrders(): void {
    this.http
      .get<ManagerOrderDto[]>(`${this.apiBaseUrl}/api/Orders`, { headers: this.getAuthHeaders() })
      .subscribe({
        next: (data) => {
          this.orders = data;
          this.ordersUnavailable = false;
          this.computeInsights();
        },
        error: () => (this.ordersUnavailable = true)
      });
  }

  updateOrderStatus(orderId: number, newStatus: string): void {
    this.clearAlerts();
    this.http
      .put(`${this.apiBaseUrl}/api/Orders/${orderId}/status`, JSON.stringify(newStatus), {
        headers: this.getAuthHeaders().set('Content-Type', 'application/json')
      })
      .subscribe({
        next: () => {
          const order = this.orders.find((o) => o.id === orderId);
          if (order) order.orderStatus = newStatus;
          this.computeInsights();
          this.showSuccess(`تم تحديث حالة الطلب #${orderId} إلى «${this.statusLabel(newStatus)}».`);
        },
        error: (err) => {
          this.loadOrders(); // إعادة القائمة لحالتها الفعلية في الخادم
          this.showError(err?.error?.message || 'فشل تحديث حالة الطلب.');
        }
      });
  }
}