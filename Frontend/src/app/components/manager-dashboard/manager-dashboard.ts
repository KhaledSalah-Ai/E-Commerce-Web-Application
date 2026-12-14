import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { CreateProduct, Product, UpdateProduct } from '../../models/product.model';
import { ProductService } from '../../services/product';
import { CategoryDto, CategoryService } from '../../services/category';
import { AuthService } from '../../services/auth';

export interface ManagerOrderDto {
  id: number;
  orderNumber?: string;
  orderDate?: string;
  totalAmount?: number;
  orderStatus: string;
  customerName?: string;
  customerEmail?: string;
  userId?: number | string;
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

  activeTab: 'products' | 'categories' | 'orders' | 'users' = 'products';
  showLowStockPanel = false;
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
  savingProductId: number | null = null;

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

  get lowStockProducts(): Product[] {
    return this.products.filter((p) => Number(p.stockQuantity) <= this.lowStockThreshold);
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
    return this.lowStockProducts.length;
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

  // ================== تفاعل بطاقات الإحصائيات ==================
  onStatCardClick(card: 'products' | 'categories' | 'pendingOrders' | 'lowStock'): void {
    if (card === 'products') {
      this.activeTab = 'products';
      this.showLowStockPanel = false;
    } else if (card === 'categories') {
      this.activeTab = 'categories';
      this.showLowStockPanel = false;
    } else if (card === 'pendingOrders') {
      this.activeTab = 'orders';
      this.orderFilter = 'Pending';
      this.showLowStockPanel = false;
    } else if (card === 'lowStock') {
      this.activeTab = 'products';
      this.showLowStockPanel = true;
    }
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

  private extractApiError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const body = err.error;
      if (typeof body === 'string' && body.trim()) return body;
      if (body?.message) return body.message;
      if (body?.title) return body.title;
      if (body?.errors && typeof body.errors === 'object') {
        const messages = Object.values(body.errors)
          .flat()
          .filter((m): m is string => typeof m === 'string');
        if (messages.length > 0) return messages.join(' | ');
      }
      if (err.status === 401 || err.status === 403) {
        return 'ليس لديك صلاحية تنفيذ هذا الإجراء. تأكد من تسجيل الدخول بحساب مدير.';
      }
    }
    return fallback;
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
      error: (err) => {
        this.loadingProducts = false;
        this.showError(this.extractApiError(err, 'تعذر تحميل قائمة المنتجات.'));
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
    if (Number(this.newProduct.price) < 0 || Number(this.newProduct.stockQuantity) < 0) {
      this.showError('السعر والكمية يجب ألا يكونا أقل من صفر.');
      return;
    }

    this.clearAlerts();
    this.isSubmitting = true;
    const payload: CreateProduct = {
      ...this.newProduct,
      name: this.newProduct.name.trim(),
      description: this.newProduct.description?.trim() ?? '',
      price: Number(this.newProduct.price),
      stockQuantity: Number(this.newProduct.stockQuantity),
      categoryId: Number(this.newProduct.categoryId)
    };

    this.productService.create(payload, this.selectedImageFile).subscribe({
      next: (created) => {
        this.products = [created, ...this.products];
        this.isSubmitting = false;
        this.resetCreateForm();
        this.showSuccess('تمت إضافة المنتج بنجاح.');
      },
      error: (err) => {
        this.isSubmitting = false;
        this.showError(this.extractApiError(err, 'حدث خطأ أثناء إضافة المنتج. تأكد من صلاحية المدير.'));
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
    const resolvedCategoryId =
      product.categoryId ||
      this.categories.find((c) => c.name === product.categoryName)?.id ||
      (this.categories[0]?.id ?? 0);

    this.editProductModel = {
      name: product.name,
      description: product.description ?? '',
      price: Number(product.price),
      stockQuantity: Number(product.stockQuantity),
      categoryId: Number(resolvedCategoryId)
    };
  }

  cancelEditProduct(): void {
    this.editingProductId = null;
    this.savingProductId = null;
  }

  saveProductUpdate(id: number): void {
    if (this.savingProductId === id) return;

    const trimmedName = (this.editProductModel.name ?? '').trim();
    const numericPrice = Number(this.editProductModel.price);
    const numericStock = Number(this.editProductModel.stockQuantity);
    const numericCategoryId = Number(this.editProductModel.categoryId);

    if (!trimmedName) {
      this.showError('اسم المنتج لا يمكن أن يكون فارغاً.');
      return;
    }
    if (!numericCategoryId) {
      this.showError('يرجى اختيار تصنيف صحيح للمنتج.');
      return;
    }
    if (Number.isNaN(numericPrice) || numericPrice < 0 || Number.isNaN(numericStock) || numericStock < 0) {
      this.showError('السعر والكمية يجب أن يكونا رقماً أكبر من أو يساوي صفر.');
      return;
    }

    const existing = this.products.find((p) => p.id === id);
    const updatePayload: UpdateProduct & { id?: number } = {
      id,
      name: trimmedName,
      description: (this.editProductModel.description ?? existing?.description ?? '').trim(),
      price: numericPrice,
      stockQuantity: numericStock,
      categoryId: numericCategoryId
    };

    this.clearAlerts();
    this.savingProductId = id;

    this.productService.update(id, updatePayload).subscribe({
      next: (updatedFromApi) => {
        this.savingProductId = null;
        this.editingProductId = null;

        this.products = this.products.map((p) => {
          if (p.id !== id) return p;
          const merged: Product = {
            ...p,
            ...updatePayload,
            ...(updatedFromApi && typeof updatedFromApi === 'object' ? updatedFromApi : {}),
            categoryName: this.categoryName(numericCategoryId)
          };
          return merged;
        });

        this.showSuccess('تم تحديث بيانات المنتج بنجاح.');
      },
      error: (err) => {
        this.savingProductId = null;
        this.showError(this.extractApiError(err, 'فشل تحديث المنتج.'));
      }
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
        this.showError(this.extractApiError(err, 'فشل حذف المنتج.'));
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
      error: (err) => this.showError(this.extractApiError(err, 'تعذر تحميل التصنيفات.'))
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
        error: (err) => this.showError(this.extractApiError(err, 'فشل إضافة التصنيف.'))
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
        error: (err) => this.showError(this.extractApiError(err, 'فشل تحديث حالة المستخدم.'))
      });
  }

  // ================== الطلبات ==================
  loadOrders(): void {
    this.http
      .get<ManagerOrderDto[]>(`${this.apiBaseUrl}/api/Orders`, { headers: this.getAuthHeaders() })
      .subscribe({
        next: (data) => {
          this.orders = data;
          this.ordersUnavailable = false;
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
          this.showSuccess(`تم تحديث حالة الطلب #${orderId} إلى «${this.statusLabel(newStatus)}».`);
        },
        error: (err) => {
          this.loadOrders();
          this.showError(this.extractApiError(err, 'فشل تحديث حالة الطلب.'));
        }
      });
  }
}