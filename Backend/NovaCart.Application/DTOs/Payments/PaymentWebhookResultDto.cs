namespace NovaCart.Application.DTOs.Payments
{
    public class PaymentWebhookResultDto
    {
        public bool IsValidSignature { get; set; }
        public bool IsPaymentSucceeded { get; set; }
        public string GatewayName { get; set; } = string.Empty;
        public string? OrderId { get; set; }
        public string? GatewayTransactionId { get; set; }
        public string Status { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
    }
}