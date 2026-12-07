using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;
using NovaCart.Application.DTOs.Payments;
using NovaCart.Application.Interfaces.Payments;

namespace NovaCart.Infrastructure.Payments
{
    public class PaymobPaymentGateway : IPaymentGateway
    {
        private readonly HttpClient _httpClient;
        private readonly PaymobSettings _settings;

        public string GatewayName => "Paymob";

        public PaymobPaymentGateway(HttpClient httpClient, IOptions<PaymobSettings> settings)
        {
            _httpClient = httpClient;
            _settings = settings.Value;
        }

        public async Task<PaymentResultDto> ChargeAsync(
            PaymentRequestDto request,
            CancellationToken cancellationToken = default)
        {
            var baseUrl = _settings.BaseUrl.TrimEnd('/');
            var amountCents = (long)Math.Round(request.Amount * 100m, MidpointRounding.AwayFromZero);

            // 1) Auth Token
            var authResponse = await _httpClient.PostAsJsonAsync(
                $"{baseUrl}/auth/tokens",
                new { api_key = _settings.ApiKey },
                cancellationToken);
            authResponse.EnsureSuccessStatusCode();

            var authData = await authResponse.Content.ReadFromJsonAsync<PaymobAuthResponse>(cancellationToken)
                ?? throw new InvalidOperationException("فشل قراءة Auth Token من Paymob.");

            // 2) Order Registration
            var orderPayload = new
            {
                auth_token = authData.Token,
                delivery_needed = false,
                amount_cents = amountCents.ToString(),
                currency = request.Currency,
                merchant_order_id = $"{request.OrderId}-{Guid.NewGuid():N}",
                items = Array.Empty<object>()
            };

            var orderResponse = await _httpClient.PostAsJsonAsync(
                $"{baseUrl}/ecommerce/orders",
                orderPayload,
                cancellationToken);
            orderResponse.EnsureSuccessStatusCode();

            var orderData = await orderResponse.Content.ReadFromJsonAsync<PaymobOrderResponse>(cancellationToken)
                ?? throw new InvalidOperationException("فشل إنشاء الطلب على Paymob.");

            // 3) Payment Key
            var nameParts = (request.CustomerEmail ?? "Customer").Split('@')[0].Split('.', '_', '-');
            var firstName = nameParts.FirstOrDefault(p => !string.IsNullOrWhiteSpace(p)) ?? "Customer";
            var lastName = nameParts.Skip(1).FirstOrDefault(p => !string.IsNullOrWhiteSpace(p)) ?? "NovaCart";

            var billingData = new
            {
                apartment = "NA",
                email = string.IsNullOrWhiteSpace(request.CustomerEmail) ? "customer@novacart.com" : request.CustomerEmail,
                floor = "NA",
                first_name = firstName,
                street = "NA",
                building = "NA",
                phone_number = string.IsNullOrWhiteSpace(request.CustomerPhone) ? "+201000000000" : request.CustomerPhone,
                shipping_method = "NA",
                postal_code = "NA",
                city = "Alexandria",
                country = "EG",
                last_name = lastName,
                state = "Alexandria"
            };

            var paymentKeyPayload = new
            {
                auth_token = authData.Token,
                amount_cents = amountCents.ToString(),
                expiration = 3600,
                order_id = orderData.Id,
                billing_data = billingData,
                currency = request.Currency,
                integration_id = _settings.IntegrationId
            };

            var keyResponse = await _httpClient.PostAsJsonAsync(
                $"{baseUrl}/acceptance/payment_keys",
                paymentKeyPayload,
                cancellationToken);
            keyResponse.EnsureSuccessStatusCode();

            var keyData = await keyResponse.Content.ReadFromJsonAsync<PaymobPaymentKeyResponse>(cancellationToken)
                ?? throw new InvalidOperationException("فشل إصدار Payment Key من Paymob.");

            var checkoutUrl = $"https://accept.paymob.com/api/acceptance/iframes/{_settings.IframeId}?payment_token={keyData.Token}";

            return new PaymentResultDto
            {
                IsSuccess = true,
                Status = "Pending",
                GatewayTransactionId = orderData.Id.ToString(),
                CheckoutUrl = checkoutUrl,
                Message = "تم إنشاء طلب الدفع عبر Paymob بنجاح."
            };
        }

        private sealed class PaymobAuthResponse
        {
            [JsonPropertyName("token")]
            public string Token { get; set; } = string.Empty;
        }

        private sealed class PaymobOrderResponse
        {
            [JsonPropertyName("id")]
            public long Id { get; set; }
        }

        private sealed class PaymobPaymentKeyResponse
        {
            [JsonPropertyName("token")]
            public string Token { get; set; } = string.Empty;
        }
    }
}