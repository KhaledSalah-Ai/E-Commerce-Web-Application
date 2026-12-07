namespace NovaCart.Application.DTOs.Payments
{
    public class PaymentResultDto
    {
        public bool IsSuccess { get; set; }
        public string Status { get; set; } = "Pending"; // مثال: Pending, Paid, Failed
        public string? GatewayTransactionId { get; set; }
        public string? CheckoutUrl { get; set; }
        public string? Message { get; set; }
    }
}