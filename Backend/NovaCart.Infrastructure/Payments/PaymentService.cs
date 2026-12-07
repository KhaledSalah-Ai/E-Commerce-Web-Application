using NovaCart.Application.DTOs.Payments;
using NovaCart.Application.Interfaces.Payments;

namespace NovaCart.Infrastructure.Payments
{
    public class PaymentService : IPaymentService
    {
        private readonly IPaymentGatewayResolver _gatewayResolver;

        public PaymentService(IPaymentGatewayResolver gatewayResolver)
        {
            _gatewayResolver = gatewayResolver;
        }

        public async Task<PaymentResultDto> ProcessPaymentAsync(
            string gatewayName,
            PaymentRequestDto request,
            CancellationToken cancellationToken = default)
        {
            if (request is null)
            {
                throw new ArgumentNullException(nameof(request));
            }

            if (request.Amount <= 0)
            {
                return new PaymentResultDto
                {
                    IsSuccess = false,
                    Status = "Failed",
                    Message = "قيمة الدفع يجب أن تكون أكبر من صفر."
                };
            }

            var gateway = _gatewayResolver.Resolve(gatewayName);
            return await gateway.ChargeAsync(request, cancellationToken);
        }
    }
}