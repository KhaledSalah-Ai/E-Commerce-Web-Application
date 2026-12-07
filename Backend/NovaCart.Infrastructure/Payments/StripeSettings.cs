namespace NovaCart.Infrastructure.Payments
{
    public class StripeSettings
    {
        public string BaseUrl { get; set; } = "https://api.stripe.com/v1";
        public string SecretKey { get; set; } = string.Empty;
        public string WebhookSecret { get; set; } = string.Empty;
        public string SuccessUrl { get; set; } = "https://localhost:4200/payment-success?session_id={CHECKOUT_SESSION_ID}";
        public string CancelUrl { get; set; } = "https://localhost:4200/payment-cancel";
    }
}