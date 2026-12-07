using NovaCart.Application.DTOs.Payments;

namespace NovaCart.Application.Interfaces.Payments
{
    public interface IPaymentGateway
    {
        string GatewayName { get; } // مثل: "Stripe" أو "Paymob"
        Task<PaymentResultDto> ChargeAsync(PaymentRequestDto request, CancellationToken cancellationToken = default);
    }
}