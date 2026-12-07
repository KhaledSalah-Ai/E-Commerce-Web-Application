namespace NovaCart.Infrastructure.Payments
{
    public class PaymobSettings
    {
        public string BaseUrl { get; set; } = "https://accept.paymob.com/api";
        public string ApiKey { get; set; } = string.Empty;
        public string HmacSecret { get; set; } = string.Empty;
        public int IntegrationId { get; set; }
        public string IframeId { get; set; } = string.Empty;
    }
}