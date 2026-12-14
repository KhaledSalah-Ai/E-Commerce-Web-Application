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
import { ProductDetails } from './components/product-details/product-details';

export const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },

  { path: 'home', component: Home },
  { path: 'products/:id', component: ProductDetails },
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

  { path: '**', redirectTo: 'home' }
];