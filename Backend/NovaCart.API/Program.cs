        using System.Text;
        using Microsoft.AspNetCore.Authentication.JwtBearer;
        using Microsoft.AspNetCore.Identity;
        using Microsoft.EntityFrameworkCore;
        using Microsoft.Extensions.DependencyInjection;
        using Microsoft.IdentityModel.Tokens;
        using NovaCart.Application.Interfaces;
        using NovaCart.Domain.Entities;
        using NovaCart.Infrastructure.Data;
        using NovaCart.Infrastructure.Repositories;
        using NovaCart.Infrastructure.Services;
        using NovaCart.Infrastructure.Payments;

var builder = WebApplication.CreateBuilder(args);

        // Add services to the container.

        // 1. ربط قاعدة البيانات (SQL Server)
        builder.Services.AddDbContext<ApplicationDbContext>(options =>
            options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

        // 2. إعداد الـ Identity للمستخدمين والصلاحيات
        builder.Services.AddIdentity<ApplicationUser, IdentityRole>()
            .AddEntityFrameworkStores<ApplicationDbContext>()
            .AddDefaultTokenProviders();

        // 3. إعداد الـ JWT Authentication
        builder.Services.AddAuthentication(options =>
        {
            options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
            options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
        })
        .AddJwtBearer(options =>
        {
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]!)),
                ValidateIssuer = true,
                ValidIssuer = builder.Configuration["Jwt:Issuer"],
                ValidateAudience = true,
                ValidAudience = builder.Configuration["Jwt:Audience"],
                ValidateLifetime = true
            };
        });

        // 4. تسجيل الـ Repositories و UnitOfWork والخدمات (Dependency Injection)
        builder.Services.AddScoped(typeof(IGenericRepository<>), typeof(GenericRepository<>));
        builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();
        builder.Services.AddScoped<ITokenService, TokenService>();

        // 5. تسجيل الـ AutoMapper
        // 5. تسجيل الـ AutoMapper بالطريقة الحديثة
        builder.Services.AddAutoMapper(cfg => {
            cfg.AddMaps(typeof(NovaCart.Application.DTOs.ProductDto).Assembly);
        });
        // Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swag
        builder.Services.AddEndpointsApiExplorer();
        builder.Services.AddSwaggerGen();

        //  for using Angular 
        builder.Services.AddCors(options =>
        {
            options.AddPolicy("AllowAngularDev", policy =>
            {
                policy.WithOrigins("http://localhost:4200")
                      .AllowAnyHeader()
                      .AllowAnyMethod();
            });
        });
        builder.Services.AddAuthorization();
        builder.Services.AddControllers();
        builder.Services.AddPaymentServices(builder.Configuration );


var app = builder.Build();

        // Seed Roles & Default Manager User
        using (var scope = app.Services.CreateScope())
        {
            var services = scope.ServiceProvider;
            var roleManager = services.GetRequiredService<RoleManager<IdentityRole>>();
            var userManager = services.GetRequiredService<UserManager<ApplicationUser>>();

            string[] roles = { "Manager", "Customer" };
            foreach (var role in roles)
            {
                if (!await roleManager.RoleExistsAsync(role))
                {
                    await roleManager.CreateAsync(new IdentityRole(role));
                }
            }

            const string managerEmail = "manager@novacart.com";
            const string managerPassword = "Manager@123";

            var managerUser = await userManager.FindByEmailAsync(managerEmail);
            if (managerUser == null)
            {
                managerUser = new ApplicationUser
                {
                    UserName = managerEmail,
                    Email = managerEmail,
                    EmailConfirmed = true
                    // لو عندك حقول مطلوبة في ApplicationUser زي FirstName و LastName أضفهم هنا
                };

            var createResult = await userManager.CreateAsync(managerUser, managerPassword);
            if (createResult.Succeeded)
            {
                await userManager.AddToRoleAsync(managerUser, "Manager");
            }
        }
        else if (!await userManager.IsInRoleAsync(managerUser, "Manager"))
        {
            await userManager.AddToRoleAsync(managerUser, "Manager");
        }
    }

        // Configure the HTTP request pipeline.
        if (app.Environment.IsDevelopment())
        {
            app.UseSwagger();
            app.UseSwaggerUI();
        }

        app.UseHttpsRedirection();
        app.UseStaticFiles();

        app.UseCors("AllowAngularDev");

        // 6. تفعيل الـ Authentication قبل الـ Authorization (ترتيب هام جداً!)
        app.UseAuthentication();
        app.UseAuthorization();

        app.MapControllers();

        app.Run();