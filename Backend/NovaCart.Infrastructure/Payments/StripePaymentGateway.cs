using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;
using NovaCart.Application.DTOs.Payments;
using NovaCart.Application.Interfaces.Payments;

namespace NovaCart.Infrastructure.Payments
{
    public class StripePaymentGateway : IPaymentGateway
    {
        private readonly HttpClient _httpClient;
        private readonly StripeSettings _settings;

        public string GatewayName => "Stripe";

        public StripePaymentGateway(HttpClient httpClient, IOptions<StripeSettings> settings)
        {
            _httpClient = httpClient;
            _settings = settings.Value;
        }

        public async Task<PaymentResultDto> ChargeAsync(
            PaymentRequestDto request,
            CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrWhiteSpace(_settings.SecretKey))
            {
                throw new InvalidOperationException("مفتاح Stripe SecretKey غير مضبوط في الإعدادات.");
            }

            var baseUrl = _settings.BaseUrl.TrimEnd('/');
            var unitAmount = (long)Math.Round(request.Amount * 100m, MidpointRounding.AwayFromZero);
            var currency = request.Currency.Trim().ToLowerInvariant();

            using var httpRequest = new HttpRequestMessage(HttpMethod.Post, $"{baseUrl}/checkout/sessions");
            httpRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _settings.SecretKey);

            var formData = new Dictionary<string, string>
            {
                ["mode"] = "payment",
                ["success_url"] = _settings.SuccessUrl,
                ["cancel_url"] = _settings.CancelUrl,
                ["client_reference_id"] = request.OrderId.ToString(),
                ["line_items[0][price_data][currency]"] = currency,
                ["line_items[0][price_data][product_data][name]"] = $"NovaCart Order #{request.OrderId}",
                ["line_items[0][price_data][unit_amount]"] = unitAmount.ToString(),
                ["line_items[0][quantity]"] = "1"
            };

            if (!string.IsNullOrWhiteSpace(request.CustomerEmail))
            {
                formData["customer_email"] = request.CustomerEmail;
            }

            httpRequest.Content = new FormUrlEncodedContent(formData);

            var response = await _httpClient.SendAsync(httpRequest, cancellationToken);
            response.EnsureSuccessStatusCode();

            var session = await response.Content.ReadFromJsonAsync<StripeCheckoutSessionResponse>(cancellationToken)
                ?? throw new InvalidOperationException("فشل قراءة بيانات جلسة الدفع من Stripe.");

            return new PaymentResultDto
            {
                IsSuccess = true,
                Status = session.Status ?? "Pending",
                GatewayTransactionId = session.Id,
                CheckoutUrl = session.Url,
                Message = "تم إنشاء جلسة الدفع عبر Stripe بنجاح."
            };
        }

        private sealed class StripeCheckoutSessionResponse
        {
            [JsonPropertyName("id")]
            public string Id { get; set; } = string.Empty;

            [JsonPropertyName("url")]
            public string? Url { get; set; }

            [JsonPropertyName("status")]
            public string? Status { get; set; }
        }
    }
}