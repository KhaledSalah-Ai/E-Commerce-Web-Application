namespace NovaCart.Application.Interfaces.Payments
{
    public interface IPaymentGatewayResolver
    {
        IPaymentGateway Resolve(string gatewayName);
    }
}