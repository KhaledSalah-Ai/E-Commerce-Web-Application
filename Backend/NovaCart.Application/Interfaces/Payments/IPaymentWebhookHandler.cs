using NovaCart.Application.DTOs.Payments;

namespace NovaCart.Application.Interfaces.Payments
{
    public interface IPaymentWebhookHandler
    {
        string GatewayName { get; }

        Task<PaymentWebhookResultDto> HandleWebhookAsync(
            string rawBody,
            IDictionary<string, string> headers,
            IDictionary<string, string> queryParameters,
            CancellationToken cancellationToken = default);
    }
}