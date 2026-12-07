import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthResponseDto, LoginDto, RegisterDto } from '../models/auth.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  // رابط الـ API الأساسي الخاص بالـ Back-End بناءً على الـ Swagger عندك
  private apiUrl = 'https://localhost:7053/api/Auth';

  constructor(private http: HttpClient) { }

  // دالة تسجيل الدخول
  login(model: LoginDto): Observable<AuthResponseDto> {
    return this.http.post<AuthResponseDto>(`${this.apiUrl}/login`, model);
  }

  // دالة إنشاء حساب جديد
  register(model: RegisterDto): Observable<AuthResponseDto> {
    return this.http.post<AuthResponseDto>(`${this.apiUrl}/register`, model);
  }

  // التحقق من حالة تسجيل الدخول
  isLoggedIn(): boolean {
    return Boolean(localStorage.getItem('token'));
  }

  private getDecodedPayload(): Record<string, any> | null {
    const token = localStorage.getItem('token');
    if (!token) {
      return null;
    }

    try {
      const parts = token.split('.');
      if (parts.length !== 3) {
        return null;
      }

      const base64Url = parts[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );

      return JSON.parse(jsonPayload);
    } catch {
      return null;
    }
  }

  // استخراج صلاحيات المستخدم من الـ JWT Token
  getRoles(): string[] {
    const payload = this.getDecodedPayload();
    if (!payload) {
      return [];
    }

    const rawRole =
      payload['role'] ??
      payload['Role'] ??
      payload['roles'] ??
      payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'];

    if (!rawRole) {
      return [];
    }

    return Array.isArray(rawRole) ? rawRole : [rawRole];
  }

  // التحقق مما إذا كان المستخدم يمتلك صلاحية Manager
  isManager(): boolean {
    return this.getRoles().some((r) => String(r).toLowerCase() === 'manager');
  }

  // استخراج اسم المستخدم أو الإيميل لعرضه في الـ Navbar
  getUserDisplayName(): string {
    const payload = this.getDecodedPayload();
    if (!payload) {
      return '';
    }

    const firstName = payload['firstName'] || payload['FirstName'] || payload['given_name'] || '';
    const lastName = payload['lastName'] || payload['LastName'] || payload['family_name'] || '';
    const fullName = `${firstName} ${lastName}`.trim();

    return (
      fullName ||
      payload['name'] ||
      payload['unique_name'] ||
      payload['email'] ||
      payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'] ||
      ''
    );
  }

  // تسجيل الخروج
  logout(): void {
    localStorage.removeItem('token');
  }
}