import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { PaymentRequest, PaymentResult } from '../models/payment.models.model';

@Injectable({
  providedIn: 'root'
})
export class PaymentService {
  private readonly baseUrl = `${environment.apiUrl}/api/Payments`;

  constructor(private http: HttpClient) {}

  charge(gatewayName: string, payload: PaymentRequest): Observable<PaymentResult> {
    const normalizedGateway = encodeURIComponent(gatewayName.trim());
    return this.http.post<PaymentResult>(`${this.baseUrl}/${normalizedGateway}/charge`, payload);
  }
}