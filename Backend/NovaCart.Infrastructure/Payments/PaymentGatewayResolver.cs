using NovaCart.Application.Interfaces.Payments;

namespace NovaCart.Infrastructure.Payments
{
    public class PaymentGatewayResolver : IPaymentGatewayResolver
    {
        private readonly IEnumerable<IPaymentGateway> _gateways;

        public PaymentGatewayResolver(IEnumerable<IPaymentGateway> gateways)
        {
            _gateways = gateways;
        }

        public IPaymentGateway Resolve(string gatewayName)
        {
            if (string.IsNullOrWhiteSpace(gatewayName))
            {
                throw new ArgumentException("اسم بوابة الدفع مطلوب.", nameof(gatewayName));
            }

            var gateway = _gateways.FirstOrDefault(g =>
                g.GatewayName.Equals(gatewayName, StringComparison.OrdinalIgnoreCase));

            if (gateway is null)
            {
                throw new NotSupportedException($"بوابة الدفع '{gatewayName}' غير مدعومة حالياً.");
            }

            return gateway;
        }
    }
}