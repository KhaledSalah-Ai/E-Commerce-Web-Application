import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class LoginComponent implements OnInit {
  loginForm: FormGroup;
  errorMessage = '';
  isSubmitting = false;
  showPassword = false;
  returnUrl = '/home';

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute
  ) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required]]
    });
  }

  ngOnInit() {
    const paramUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    if (paramUrl && paramUrl.startsWith('/')) {
      this.returnUrl = paramUrl;
    }
  }

  isInvalid(name: string): boolean {
    const c = this.loginForm.get(name);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  onSubmit() {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.errorMessage = '';
    this.isSubmitting = true;

    this.authService.login(this.loginForm.value).subscribe({
      next: (response) => {
        if (response?.token) {
          localStorage.setItem('token', response.token);
        }
        this.isSubmitting = false;
        this.router.navigateByUrl(this.returnUrl);
      },
      error: (err) => {
        this.isSubmitting = false;
        this.errorMessage =
          err.error?.message || 'حدث خطأ أثناء تسجيل الدخول، تأكد من البريد الإلكتروني وكلمة المرور.';
      }
    });
  }

  socialLogin(provider: 'google' | 'apple') {
    // TODO: اربطها بالـ backend (OAuth) لما يكون جاهز
    console.log('Social login:', provider);
  }
}