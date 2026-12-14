import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface CreateOrderItemRequest {
  productId: number;
  quantity: number;
}

export interface CreateOrderRequest {
  shippingAddress: string;
  orderItems: CreateOrderItemRequest[];
}

export interface OrderItemResponse {
  id?: number;
  productId: number;
  productName?: string;
  unitPrice: number;
  quantity: number;
}

export interface OrderResponse {
  id: number;
  userId?: string;
  orderStatus: string;
  totalAmount: number;
  shippingAddress?: string;
  createdAt: string;
  orderItems?: OrderItemResponse[];
}

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private readonly apiUrl = 'https://localhost:7053/api/orders';

  constructor(private http: HttpClient) {}

  private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');
    return new HttpHeaders({
      Authorization: token ? `Bearer ${token}` : ''
    });
  }

  createOrder(model: CreateOrderRequest): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(this.apiUrl, model, {
      headers: this.getAuthHeaders()
    });
  }

  getMyOrders(): Observable<OrderResponse[]> {
    return this.http.get<OrderResponse[]>(`${this.apiUrl}/my`, {
      headers: this.getAuthHeaders()
    });
  }

  getOrders(): Observable<OrderResponse[]> {
    return this.http.get<OrderResponse[]>(this.apiUrl, {
      headers: this.getAuthHeaders()
    });
  }

  getOrderById(id: number): Observable<OrderResponse> {
    return this.http.get<OrderResponse>(`${this.apiUrl}/${id}`, {
      headers: this.getAuthHeaders()
    });
  }

  cancelOrder(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}/cancel`, {
      headers: this.getAuthHeaders()
    });
  }
}