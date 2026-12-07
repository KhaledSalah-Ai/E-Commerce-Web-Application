using NovaCart.Application.DTOs.Payments;

namespace NovaCart.Application.Interfaces.Payments
{
    public interface IPaymentService
    {
        Task<PaymentResultDto> ProcessPaymentAsync(
            string gatewayName,
            PaymentRequestDto request,
            CancellationToken cancellationToken = default);
    }
}