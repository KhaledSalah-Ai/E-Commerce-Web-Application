import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { Product } from '../models/product.model';
import { CreateOrderRequest, OrderService } from './order.service';

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface ConfirmCodResponse {
  orderId: number;
  paymentMethod: string;
  orderStatus: string;
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class CartService {
  private readonly apiBaseUrl = 'https://localhost:7053';
  private storageKey = 'novacart_items';
  private items: CartItem[] = [];

  private cartCountSubject = new BehaviorSubject<number>(0);
  cartCount$ = this.cartCountSubject.asObservable();

  constructor(
    private orderService: OrderService,
    private http: HttpClient
  ) {
    this.loadFromStorage();
  }

  private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');
    return new HttpHeaders({
      Authorization: token ? `Bearer ${token}` : ''
    });
  }

  private loadFromStorage() {
    const saved = localStorage.getItem(this.storageKey);
    if (saved) {
      this.items = JSON.parse(saved);
      this.updateCount();
    }
  }

  private saveToStorage() {
    localStorage.setItem(this.storageKey, JSON.stringify(this.items));
    this.updateCount();
  }

  private updateCount() {
    const total = this.items.reduce((sum, item) => sum + item.quantity, 0);
    this.cartCountSubject.next(total);
  }

  getItems(): CartItem[] {
    return this.items;
  }

  addToCart(product: Product) {
    const existing = this.items.find(i => i.product.id === product.id);
    if (existing) {
      existing.quantity++;
    } else {
      this.items.push({ product, quantity: 1 });
    }
    this.saveToStorage();
  }

  updateQuantity(productId: number, change: number) {
    const item = this.items.find(i => i.product.id === productId);
    if (item) {
      item.quantity += change;
      if (item.quantity <= 0) {
        this.removeItem(productId);
      } else {
        this.saveToStorage();
      }
    }
  }

  removeItem(productId: number) {
    this.items = this.items.filter(i => i.product.id !== productId);
    this.saveToStorage();
  }

  getTotalPrice(): number {
    return this.items.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  }

  clearCart() {
    this.items = [];
    this.saveToStorage();
  }

  checkoutOrder(shippingAddress: string): Observable<any> {
    const payload: CreateOrderRequest = {
      shippingAddress: shippingAddress.trim(),
      orderItems: this.items.map(item => ({
        productId: item.product.id,
        quantity: item.quantity
      }))
    };

    return this.orderService.createOrder(payload).pipe(
      tap(() => this.clearCart())
    );
  }

  confirmCashOnDelivery(orderId: number): Observable<ConfirmCodResponse> {
    return this.http.post<ConfirmCodResponse>(
      `${this.apiBaseUrl}/api/orders/${orderId}/confirm-cod`,
      {},
      { headers: this.getAuthHeaders() }
    );
  }
}