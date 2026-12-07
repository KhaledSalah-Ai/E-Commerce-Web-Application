import { Component, OnInit } from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CartService, CartItem } from '../../services/cart';
import { PaymentService } from '../../services/payment';

export interface OrderConfirmation {
  orderId?: number;
  orderNumber: string | number;
  itemCount: number;
  totalAmount: number;
}

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, RouterLink, FormsModule],
  templateUrl: './cart.html',
  styleUrl: './cart.css'
})
export class Cart implements OnInit {
  items: CartItem[] = [];
  shippingAddress = '';
  errorMessage = '';
  orderConfirmation: OrderConfirmation | null = null;
  isProcessing = false;
  isRedirectingToPayment = false;
  selectedGateway: 'Stripe' | 'Paymob' = 'Stripe';

  constructor(
    private cartService: CartService,
    private paymentService: PaymentService,
    private router: Router
  ) {}

  ngOnInit() {
    this.loadCart();
  }

  loadCart() {
    this.items = this.cartService.getItems();
  }

  increase(productId: number) {
    this.errorMessage = '';
    this.cartService.updateQuantity(productId, 1);
    this.loadCart();
  }

  decrease(productId: number) {
    this.errorMessage = '';
    this.cartService.updateQuantity(productId, -1);
    this.loadCart();
  }

  remove(productId: number) {
    this.errorMessage = '';
    this.cartService.removeItem(productId);
    this.loadCart();
  }

  clear() {
    this.errorMessage = '';
    this.cartService.clearCart();
    this.loadCart();
  }

  get total(): number {
    return this.cartService.getTotalPrice();
  }

  get totalItemsCount(): number {
    return this.items.reduce((sum, item) => sum + item.quantity, 0);
  }

  private isAuthenticated(): boolean {
    return Boolean(localStorage.getItem('token'));
  }

  checkout() {
    this.errorMessage = '';

    if (!this.isAuthenticated()) {
      this.router.navigate(['/login'], {
        queryParams: { returnUrl: '/cart' }
      });
      return;
    }

    if (this.items.length === 0 || this.isProcessing) {
      return;
    }

    const address = this.shippingAddress.trim() || 'Default Address';
    const itemCount = this.totalItemsCount;
    const totalAmount = this.total;

    this.isProcessing = true;

    this.cartService.checkoutOrder(address).subscribe({
      next: (response) => {
        this.isProcessing = false;
        this.orderConfirmation = {
          orderId: response?.id,
          orderNumber: response?.id ?? `NC-${Date.now().toString().slice(-6)}`,
          itemCount,
          totalAmount: response?.totalAmount ?? totalAmount
        };
        this.shippingAddress = '';
        this.loadCart();
      },
      error: (err) => {
        this.isProcessing = false;
        if (err.status === 401) {
          this.router.navigate(['/login'], {
            queryParams: { returnUrl: '/cart' }
          });
          return;
        }
        this.errorMessage =
          err.error?.message || 'تعذر إتمام الطلب، تأكد من توفر الكميات وحاول مرة أخرى.';
      }
    });
  }

  payOrderNow() {
    if (!this.orderConfirmation?.orderId || this.isRedirectingToPayment) {
      return;
    }

    this.errorMessage = '';
    this.isRedirectingToPayment = true;

    this.paymentService
      .charge(this.selectedGateway, {
        orderId: this.orderConfirmation.orderId,
        amount: this.orderConfirmation.totalAmount,
        currency: this.selectedGateway === 'Paymob' ? 'EGP' : 'USD'
      })
      .subscribe({
        next: (result) => {
          this.isRedirectingToPayment = false;
          if (result.isSuccess && result.checkoutUrl) {
            window.location.href = result.checkoutUrl;
          } else {
            this.errorMessage = result.message || 'تعذر بدء عملية الدفع، حاول مرة أخرى.';
          }
        },
        error: (err) => {
          this.isRedirectingToPayment = false;
          this.errorMessage =
            err.error?.message || 'حدث خطأ أثناء الاتصال ببوابة الدفع.';
        }
      });
  }
}