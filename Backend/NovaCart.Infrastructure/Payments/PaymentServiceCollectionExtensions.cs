using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using NovaCart.Application.Interfaces.Payments;

namespace NovaCart.Infrastructure.Payments
{
    public static class PaymentServiceCollectionExtensions
    {
        public static IServiceCollection AddPaymentServices(
            this IServiceCollection services,
            IConfiguration configuration)
        {
            services.AddScoped<IPaymentWebhookHandler, PaymobWebhookHandler>();
            services.AddScoped<IPaymentWebhookHandler, StripeWebhookHandler>();

            services.Configure<PaymobSettings>(
                configuration.GetSection("PaymentGateways:Paymob"));
            services.Configure<StripeSettings>(
                configuration.GetSection("PaymentGateways:Stripe"));

            // للتجربة فقط: استبدال البوابات الخارجية مؤقتاً
            services.AddScoped<IPaymentGateway>(_ => new SandboxPaymentGateway("Paymob"));
            services.AddScoped<IPaymentGateway>(_ => new SandboxPaymentGateway("Stripe"));

            services.AddScoped<IPaymentGatewayResolver, PaymentGatewayResolver>();
            services.AddScoped<IPaymentService, PaymentService>();

            return services;
        }
    }
}