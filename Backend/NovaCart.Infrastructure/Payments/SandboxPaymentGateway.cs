using NovaCart.Application.DTOs.Payments;
using NovaCart.Application.Interfaces.Payments;

namespace NovaCart.Infrastructure.Payments
{
    public class SandboxPaymentGateway : IPaymentGateway
    {
        private readonly string _gatewayName;

        public SandboxPaymentGateway(string gatewayName)
        {
            _gatewayName = gatewayName;
        }

        public string GatewayName => _gatewayName;

        public Task<PaymentResultDto> ChargeAsync(
            PaymentRequestDto request,
            CancellationToken cancellationToken = default)
        {
            var transactionId = $"sandbox_{_gatewayName.ToLowerInvariant()}_{Guid.NewGuid():N}";
            var checkoutUrl =
                $"http://localhost:4200/payment-success?orderId={request.OrderId}&gateway={_gatewayName}&txId={transactionId}";

            return Task.FromResult(new PaymentResultDto
            {
                IsSuccess = true,
                Status = "Succeeded",
                GatewayTransactionId = transactionId,
                CheckoutUrl = checkoutUrl,
                Message = $"تم إنشاء عملية دفع تجريبية عبر {_gatewayName} بنجاح."
            });
        }
    }
}