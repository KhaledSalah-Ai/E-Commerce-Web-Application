import { Component, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { OrderService, OrderResponse } from '../../services/order.service';
import { PaymentService } from '../../services/payment';

@Component({
  selector: 'app-my-orders',
  standalone: true,
  imports: [CommonModule, DatePipe, RouterLink, FormsModule],
  templateUrl: './my-orders.html',
  styleUrl: './my-orders.css'
})
export class MyOrders implements OnInit {
  orders: OrderResponse[] = [];
  selectedOrder: OrderResponse | null = null;
  isLoading = false;
  isLoadingDetails = false;
  isCancelling = false;
  isPaying = false;
  selectedGateway: 'Stripe' | 'Paymob' = 'Stripe';
  errorMessage = '';
  actionMessage = '';

  private readonly apiBaseUrl = 'https://localhost:7053';

  constructor(
    private orderService: OrderService,
    private paymentService: PaymentService,
    private router: Router
  ) {}

  ngOnInit(): void {
    if (!localStorage.getItem('token')) {
      this.router.navigate(['/login'], {
        queryParams: { returnUrl: '/my-orders' }
      });
      return;
    }

    this.loadOrders();
  }

  loadOrders(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.orderService.getMyOrders().subscribe({
      next: (data) => {
        this.isLoading = false;
        this.orders = [...data].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      },
      error: (err) => {
        this.isLoading = false;
        if (err.status === 401) {
          this.router.navigate(['/login'], {
            queryParams: { returnUrl: '/my-orders' }
          });
          return;
        }
        this.errorMessage =
          err.error?.message || 'تعذر تحميل سجل الطلبات، حاول مرة أخرى.';
      }
    });
  }

  viewOrderDetails(orderId: number): void {
    this.isLoadingDetails = true;
    this.actionMessage = '';
    this.errorMessage = '';

    this.orderService.getOrderById(orderId).subscribe({
      next: (order) => {
        this.isLoadingDetails = false;
        this.selectedOrder = order;
      },
      error: (err) => {
        this.isLoadingDetails = false;
        this.errorMessage =
          err.error?.message || 'تعذر جلب تفاصيل الطلب.';
      }
    });
  }

  closeDetails(): void {
    this.selectedOrder = null;
  }

  paySelectedOrder(): void {
    if (!this.selectedOrder || this.isPaying) {
      return;
    }

    this.isPaying = true;
    this.errorMessage = '';
    this.actionMessage = '';

    this.paymentService
      .charge(this.selectedGateway, {
        orderId: this.selectedOrder.id,
        amount: this.selectedOrder.totalAmount,
        currency: this.selectedGateway === 'Paymob' ? 'EGP' : 'USD'
      })
      .subscribe({
        next: (result) => {
          this.isPaying = false;
          if (result.isSuccess && result.checkoutUrl) {
            window.location.href = result.checkoutUrl;
          } else {
            this.errorMessage = result.message || 'تعذر بدء عملية الدفع.';
          }
        },
        error: (err) => {
          this.isPaying = false;
          this.errorMessage =
            err.error?.message || 'حدث خطأ أثناء الاتصال ببوابة الدفع.';
        }
      });
  }

  cancelOrder(orderId: number): void {
    if (this.isCancelling) {
      return;
    }

    this.isCancelling = true;
    this.actionMessage = '';
    this.errorMessage = '';

    this.orderService.cancelOrder(orderId).subscribe({
      next: (res) => {
        this.isCancelling = false;
        this.actionMessage = res?.message || 'تم إلغاء الطلب بنجاح.';
        this.loadOrders();
        if (this.selectedOrder?.id === orderId) {
          this.viewOrderDetails(orderId);
        }
      },
      error: (err) => {
        this.isCancelling = false;
        this.errorMessage =
          err.error?.message || 'تعذر إلغاء الطلب.';
      }
    });
  }

  getPrimaryItem(order: OrderResponse): any {
    return order?.orderItems && order.orderItems.length > 0 ? order.orderItems[0] : null;
  }

  getItemName(item: any): string {
    if (!item) return 'منتج غير محدد';
    return item.productName || item.name || (item.productId ? `منتج #${item.productId}` : 'منتج');
  }

  getProductImageUrl(item: any): string | null {
    const rawUrl = item?.productImageUrl || item?.imageUrl || item?.product?.imageUrl;
    if (!rawUrl) return null;
    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
      return rawUrl;
    }
    return `${this.apiBaseUrl}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
  }

  getTotalItemsCount(order: OrderResponse): number {
    if (!order?.orderItems || order.orderItems.length === 0) return 0;
    return order.orderItems.reduce((sum: number, item: any) => sum + (item.quantity || 0), 0);
  }

  getExtraItemsCount(order: OrderResponse): number {
    if (!order?.orderItems || order.orderItems.length <= 1) return 0;
    return order.orderItems.length - 1;
  }

  getTotalOrdersAmount(): number {
    return this.orders.reduce((sum, order) => sum + (order.totalAmount || 0), 0);
  }

  getStatusLabel(status: string | null | undefined): string {
    switch (status?.trim().toLowerCase()) {
      case 'pending':
        return 'قيد الانتظار';
      case 'confirmed':
      case 'paid':
      case 'completed':
        return 'مؤكد / مدفوع';
      case 'processing':
        return 'قيد التجهيز';
      case 'shipped':
        return 'تم الشحن';
      case 'delivered':
        return 'تم التوصيل';
      case 'cancelled':
      case 'canceled':
        return 'ملغي';
      default:
        return status || 'غير محدد';
    }
  }

  getStatusClass(status: string): string {
    switch (status?.trim().toLowerCase()) {
      case 'pending':
        return 'status-pending';
      case 'processing':
      case 'shipped':
        return 'status-processing';
      case 'completed':
      case 'confirmed':
      case 'paid':
      case 'delivered':
        return 'status-completed';
      case 'cancelled':
      case 'canceled':
        return 'status-cancelled';
      default:
        return 'status-default';
    }
  }
}