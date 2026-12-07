import { Routes } from '@angular/router';
import { Home } from './components/home/home';
import { LoginComponent } from './components/login/login';
import { Register } from './components/register/register';
import { About } from './components/about/about';
import { Contact } from './components/contact/contact';
import { Privacy } from './components/privacy/privacy';
import { Cart } from './components/cart/cart';
import { MyOrders } from './components/my-orders/my-orders';
import { ManagerDashboard } from './components/manager-dashboard/manager-dashboard';
import { PaymentSuccess } from './components/payment-success/payment-success';
import { PaymentCancel } from './components/payment-cancel/payment-cancel';

export const routes: Routes = [
  // أول ما المشروع يفتح (مسار فارغ)، يتم تحويله أوتوماتيك إلى الـ home
  { path: '', redirectTo: 'home', pathMatch: 'full' },

  // مسارات الصفحات
  { path: 'home', component: Home },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: Register },
  { path: 'about', component: About },
  { path: 'contact', component: Contact },
  { path: 'privacy', component: Privacy },
  { path: 'cart', component: Cart },
  { path: 'my-orders', component: MyOrders },
  { path: 'manager', component: ManagerDashboard },
  { path: 'payment-success', component: PaymentSuccess },
  { path: 'payment-cancel', component: PaymentCancel },

  // (اختياري) لو كتب أي مسار مش موجود، يرجعه للـ home أو الـ login
  { path: '**', redirectTo: 'home' }
];