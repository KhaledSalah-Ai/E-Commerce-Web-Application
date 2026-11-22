import { Component, OnInit, inject } from '@angular/core';
import { CurrencyPipe, CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../services/cart';
import { ProductService } from '../../services/product';
import { Product } from '../../models/product.model';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, RouterLink, FormsModule],
  templateUrl: './home.html',
  styleUrl: './home.css'
})
export class Home implements OnInit {
  private readonly productService = inject(ProductService);

  cartCount = 0;
  searchTerm: string = '';
  products: Product[] = [];
  isLoading = false;
  errorMessage = '';

  constructor(
    private router: Router,
    private cartService: CartService
  ) {}

  ngOnInit() {
    this.cartService.cartCount$.subscribe(count => {
      this.cartCount = count;
    });

    this.loadProducts();
  }

  loadProducts() {
    this.isLoading = true;
    this.errorMessage = '';

    this.productService.getAll().subscribe({
      next: (data) => {
        this.products = data;
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading products:', err);
        this.errorMessage = 'تعذر تحميل المنتجات من الخادم.';
        this.isLoading = false;
      }
    });
  }

  get filteredProducts(): Product[] {
    const query = this.searchTerm.trim().toLowerCase();
    if (!query) {
      return this.products;
    }
    return this.products.filter(p =>
      p.name.toLowerCase().includes(query)
    );
  }

  clearSearch() {
    this.searchTerm = '';
  }

  addToCart(product: Product) {
    this.cartService.addToCart(product as any);
  }

  logout() {
    localStorage.removeItem('token');
    this.router.navigate(['/login']);
  }
}