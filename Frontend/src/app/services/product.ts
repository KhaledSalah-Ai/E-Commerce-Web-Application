import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CreateProduct, Product, UpdateProduct } from '../models/product.model';

@Injectable({
  providedIn: 'root',
})
export class ProductService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://localhost:7053/api/Products';

  private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');
    return new HttpHeaders({
      Authorization: token ? `Bearer ${token}` : '',
    });
  }

  getAll(): Observable<Product[]> {
    return this.http.get<Product[]>(this.apiUrl);
  }

  getById(id: number): Observable<Product> {
    return this.http.get<Product>(`${this.apiUrl}/${id}`);
  }

  create(product: CreateProduct, image?: File | null): Observable<Product> {
    const formData = new FormData();
    formData.append('Name', product.name);
    formData.append('Description', product.description ?? '');
    formData.append('Price', product.price.toString());
    formData.append('StockQuantity', product.stockQuantity.toString());
    formData.append('CategoryId', product.categoryId.toString());

    const fileToUpload = image ?? product.image;
    if (fileToUpload) {
      formData.append('Image', fileToUpload, fileToUpload.name);
    }

    return this.http.post<Product>(this.apiUrl, formData, {
      headers: this.getAuthHeaders(),
    });
  }

  update(id: number, product: UpdateProduct): Observable<Product> {
    return this.http.put<Product>(`${this.apiUrl}/${id}`, product, {
      headers: this.getAuthHeaders(),
    });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`, {
      headers: this.getAuthHeaders(),
    });
  }
}