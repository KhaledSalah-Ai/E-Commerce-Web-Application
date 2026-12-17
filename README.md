# 🛒 Taswiqa (تسويقة) — Full-Stack E-Commerce Platform

A modern, secure, and scalable **Full-Stack E-Commerce** web application built with **ASP.NET Core 8 Web API** and **Angular**.
Designed on **Clean Architecture** principles from day one, featuring a full **Arabic (RTL)** user experience, **Egyptian Pound (EGP / ج.م)** localization, and multi-gateway payment integration (**Stripe**, **Paymob**, and **Cash on Delivery**).

---

## 🏗️ Architecture & Design Patterns

The backend strictly follows **Clean Architecture** to ensure high maintainability, testability, and separation of concerns, with all dependencies pointing inward:

- **Domain:** Contains enterprise entities, business rules, and core models, completely independent of databases, payment providers, or web frameworks.
- **Application:** Contains DTOs, AutoMapper profiles, service/repository interfaces, and core business logic.
- **Infrastructure:** Handles EF Core `DbContext`, database configurations, repository implementations, and external payment gateway integrations.
- **API:** Presentation layer containing controllers, global exception handling middleware, and dependency injection setup.

### 🛠️ Design Patterns & Principles Used

- **Repository Pattern & Unit of Work:** Abstracts data access operations and ensures consistent database transactions (including eager loading of nested `OrderItems` with product name & image).
- **Open/Closed Principle (OCP) for Payments:** Every payment method sits behind a common abstraction, keeping the checkout flow decoupled from specific providers. Adding a new gateway requires only a new implementation without altering existing logic.
- **DTO Pattern:** Secure and decoupled data transfer across application layers.
- **Global Exception Handling Middleware:** Standardizes API error responses across all endpoints.

---

## 🚀 Tech Stack & Libraries

### Back-End

- **Framework:** .NET 8 (C#), ASP.NET Core Web API
- **Database & ORM:** SQL Server, Entity Framework Core (EF Core)
- **Authentication & Security:** ASP.NET Core Identity & JWT Bearer Token
- **Mapping:** AutoMapper
- **Payment Gateways:** Stripe & Paymob APIs
- **Documentation:** Swagger / OpenAPI

### Front-End

- **Framework:** Angular, TypeScript
- **Styling & UX:** HTML5, CSS3, Responsive Navy & Gold Theme, Full Arabic (`RTL`) Support
- **Localization:** Egyptian Pound (`EGP` / `ج.م`) currency formatting

---

## ✨ Key Features

- **User Authentication:** Secure register and login flows with JWT token generation, validation, and unified Arabic RTL auth screens.
- **Product & Category Management:** Full CRUD operations with foreign key validation, category mapping, search, sorting, and detailed product views.
- **Interactive Shopping Cart:** Real-time quantity updates, automatic subtotal/total calculations in **ج.م**, and empty/error state handling.
- **Smart Order Management:**
  - Automated stock checking and deduction.
  - Server-side price calculation directly from the database (prevents price tampering).
  - Order history & tracking (`/my-orders`) displaying nested `OrderItems` (product name, image, quantity, and price).
  - Order status updates and safe cancellation with automatic stock restoration.
- **Flexible Checkout & Payments:** Support for **Stripe** (international cards), **Paymob** (Egypt), and **Cash on Delivery (COD)**.
- **Security:** Protected endpoints enforced via `[Authorize]` and role-based readiness.

---

## ⚙️ Getting Started & Installation

### Prerequisites

- .NET 8 SDK
- Node.js (a version supported by the project's Angular version) & Angular CLI
- SQL Server (LocalDB or SQL Server Express)

### 1. Clone the Repository

```bash
git clone https://github.com/KhaledSalah-Ai/E-Commerce-Web-Application.git
cd E-Commerce-Web-Application
```

### 2. Run the Back-End (API)

1. Configure your database connection string, JWT settings, and payment gateway keys in `appsettings.json` (or User Secrets).
2. Go to the API project folder inside `Backend`.
3. Apply EF Core migrations:

   ```bash
   dotnet ef database update
   ```

4. Run the API:

   ```bash
   dotnet run
   ```

Swagger UI will be available at `https://localhost:7053/swagger` (or your configured port).

### 3. Run the Front-End (Angular)

From the repository root:

```bash
cd Frontend
npm install
ng serve
```

Then open `http://localhost:4200` in your browser.

---

## 👤 Author

**Khaled Salah**

- GitHub: [@KhaledSalah-Ai](https://github.com/KhaledSalah-Ai)
- LinkedIn: [khaled-salah-dev](https://www.linkedin.com/in/khaled-salah-dev)
