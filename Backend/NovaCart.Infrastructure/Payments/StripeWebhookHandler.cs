using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;
using NovaCart.Application.DTOs.Payments;
using NovaCart.Application.Interfaces.Payments;

namespace NovaCart.Infrastructure.Payments
{
    public class StripeWebhookHandler : IPaymentWebhookHandler
    {
        private readonly StripeSettings _settings;

        public string GatewayName => "Stripe";

        public StripeWebhookHandler(IOptions<StripeSettings> settings)
        {
            _settings = settings.Value;
        }

        public Task<PaymentWebhookResultDto> HandleWebhookAsync(
            string rawBody,
            IDictionary<string, string> headers,
            IDictionary<string, string> queryParameters,
            CancellationToken cancellationToken = default)
        {
            var signatureHeader = headers.FirstOrDefault(h =>
                string.Equals(h.Key, "Stripe-Signature", StringComparison.OrdinalIgnoreCase)).Value;

            if (!VerifyStripeSignature(rawBody, signatureHeader, _settings.WebhookSecret))
            {
                return Task.FromResult(new PaymentWebhookResultDto
                {
                    IsValidSignature = false,
                    IsPaymentSucceeded = false,
                    GatewayName = GatewayName,
                    Status = "InvalidSignature",
                    Message = "فشل التحقق من توقيع Stripe Webhook."
                });
            }

            using var doc = JsonDocument.Parse(rawBody);
            var root = doc.RootElement;

            var eventType = root.TryGetProperty("type", out var typeProp) ? typeProp.GetString() : null;
            var dataObject = root.TryGetProperty("data", out var dataProp) &&
                             dataProp.TryGetProperty("object", out var objProp)
                ? objProp
                : default;

            string? orderId = null;
            if (dataObject.ValueKind == JsonValueKind.Object &&
                dataObject.TryGetProperty("client_reference_id", out var refProp))
            {
                orderId = refProp.GetString();
            }

            string? sessionId = null;
            if (dataObject.ValueKind == JsonValueKind.Object &&
                dataObject.TryGetProperty("id", out var idProp))
            {
                sessionId = idProp.GetString();
            }

            var succeeded = string.Equals(eventType, "checkout.session.completed", StringComparison.OrdinalIgnoreCase);

            return Task.FromResult(new PaymentWebhookResultDto
            {
                IsValidSignature = true,
                IsPaymentSucceeded = succeeded,
                GatewayName = GatewayName,
                OrderId = orderId,
                GatewayTransactionId = sessionId,
                Status = eventType ?? "Unknown",
                Message = succeeded
                    ? "تم تأكيد نجاح الدفع من Stripe."
                    : $"تم استقبال حدث Stripe: {eventType}"
            });
        }

        private static bool VerifyStripeSignature(string payload, string? sigHeader, string secret)
        {
            if (string.IsNullOrWhiteSpace(payload) ||
                string.IsNullOrWhiteSpace(sigHeader) ||
                string.IsNullOrWhiteSpace(secret))
            {
                return false;
            }

            string? timestamp = null;
            var v1Signatures = new List<string>();

            foreach (var part in sigHeader.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                var kv = part.Split('=', 2);
                if (kv.Length != 2) continue;

                if (kv[0] == "t") timestamp = kv[1];
                else if (kv[0] == "v1") v1Signatures.Add(kv[1]);
            }

            if (string.IsNullOrWhiteSpace(timestamp) || v1Signatures.Count == 0)
            {
                return false;
            }

            var signedPayload = $"{timestamp}.{payload}";
            using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
            var hashBytes = hmac.ComputeHash(Encoding.UTF8.GetBytes(signedPayload));
            var expectedSignature = Convert.ToHexString(hashBytes).ToLowerInvariant();

            return v1Signatures.Any(sig =>
                CryptographicOperations.FixedTimeEquals(
                    Encoding.UTF8.GetBytes(sig.ToLowerInvariant()),
                    Encoding.UTF8.GetBytes(expectedSignature)));
        }
    }
}