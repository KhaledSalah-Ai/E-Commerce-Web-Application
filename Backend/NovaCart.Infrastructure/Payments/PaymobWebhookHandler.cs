using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;
using NovaCart.Application.DTOs.Payments;
using NovaCart.Application.Interfaces.Payments;

namespace NovaCart.Infrastructure.Payments
{
    public class PaymobWebhookHandler : IPaymentWebhookHandler
    {
        private readonly PaymobSettings _settings;

        public string GatewayName => "Paymob";

        public PaymobWebhookHandler(IOptions<PaymobSettings> settings)
        {
            _settings = settings.Value;
        }

        public Task<PaymentWebhookResultDto> HandleWebhookAsync(
            string rawBody,
            IDictionary<string, string> headers,
            IDictionary<string, string> queryParameters,
            CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrWhiteSpace(rawBody))
            {
                return Task.FromResult(new PaymentWebhookResultDto
                {
                    IsValidSignature = false,
                    IsPaymentSucceeded = false,
                    GatewayName = GatewayName,
                    Status = "InvalidPayload",
                    Message = "محتوى Webhook فارغ."
                });
            }

            JsonDocument doc;
            try
            {
                doc = JsonDocument.Parse(rawBody);
            }
            catch (JsonException)
            {
                return Task.FromResult(new PaymentWebhookResultDto
                {
                    IsValidSignature = false,
                    IsPaymentSucceeded = false,
                    GatewayName = GatewayName,
                    Status = "InvalidJson",
                    Message = "صيغة JSON الخاصة بـ Webhook غير صحيحة."
                });
            }

            using (doc)
            {
                var root = doc.RootElement;
                var obj = root.TryGetProperty("obj", out var objProp) && objProp.ValueKind == JsonValueKind.Object
                    ? objProp
                    : root;

                var transactionId = obj.TryGetProperty("id", out var idProp)
                    ? idProp.ToString()
                    : null;

                var isSandboxTx = !string.IsNullOrWhiteSpace(transactionId) &&
                                  transactionId.StartsWith("sandbox_", StringComparison.OrdinalIgnoreCase);

                var receivedHmac = queryParameters.FirstOrDefault(q =>
                    string.Equals(q.Key, "hmac", StringComparison.OrdinalIgnoreCase)).Value;

                if (string.IsNullOrWhiteSpace(receivedHmac))
                {
                    receivedHmac = headers.FirstOrDefault(h =>
                        string.Equals(h.Key, "hmac", StringComparison.OrdinalIgnoreCase)).Value;
                }

                if (!isSandboxTx && !VerifyPaymobHmac(obj, receivedHmac, _settings.HmacSecret))
                {
                    return Task.FromResult(new PaymentWebhookResultDto
                    {
                        IsValidSignature = false,
                        IsPaymentSucceeded = false,
                        GatewayName = GatewayName,
                        Status = "InvalidHmac",
                        Message = "فشل التحقق من HMAC الخاص بـ Paymob."
                    });
                }

                var success = obj.TryGetProperty("success", out var successProp) &&
                              successProp.ValueKind == JsonValueKind.True;

                string? extractedOrderId = null;
                if (obj.TryGetProperty("order", out var orderObj) &&
                    orderObj.ValueKind == JsonValueKind.Object &&
                    orderObj.TryGetProperty("merchant_order_id", out var merchantOrderProp))
                {
                    var merchantOrderId = merchantOrderProp.GetString();
                    if (!string.IsNullOrWhiteSpace(merchantOrderId))
                    {
                        extractedOrderId = merchantOrderId.Split('-', 2)[0];
                    }
                }

                return Task.FromResult(new PaymentWebhookResultDto
                {
                    IsValidSignature = true,
                    IsPaymentSucceeded = success,
                    GatewayName = GatewayName,
                    OrderId = extractedOrderId,
                    GatewayTransactionId = transactionId,
                    Status = success ? "Succeeded" : "Failed",
                    Message = success
                        ? "تم تأكيد نجاح الدفع من Paymob."
                        : "لم تكتمل عملية الدفع عبر Paymob."
                });
            }
        }

        private static bool VerifyPaymobHmac(JsonElement obj, string? receivedHmac, string hmacSecret)
        {
            if (string.IsNullOrWhiteSpace(receivedHmac) || string.IsNullOrWhiteSpace(hmacSecret))
            {
                return false;
            }

            var concatenated = string.Concat(
                GetPathValue(obj, "amount_cents"),
                GetPathValue(obj, "created_at"),
                GetPathValue(obj, "currency"),
                GetPathValue(obj, "error_occured"),
                GetPathValue(obj, "has_parent_transaction"),
                GetPathValue(obj, "id"),
                GetPathValue(obj, "integration_id"),
                GetPathValue(obj, "is_3d_secure"),
                GetPathValue(obj, "is_auth"),
                GetPathValue(obj, "is_capture"),
                GetPathValue(obj, "is_refunded"),
                GetPathValue(obj, "is_standalone_payment"),
                GetPathValue(obj, "is_voided"),
                GetPathValue(obj, "order.id"),
                GetPathValue(obj, "owner"),
                GetPathValue(obj, "pending"),
                GetPathValue(obj, "success"));

            using var hmac = new HMACSHA512(Encoding.UTF8.GetBytes(hmacSecret));
            var hashBytes = hmac.ComputeHash(Encoding.UTF8.GetBytes(concatenated));
            var calculatedHmac = Convert.ToHexString(hashBytes).ToLowerInvariant();

            return CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(receivedHmac.ToLowerInvariant()),
                Encoding.UTF8.GetBytes(calculatedHmac));
        }

        private static string GetPathValue(JsonElement element, string path)
        {
            var parts = path.Split('.');
            var current = element;

            foreach (var part in parts)
            {
                if (current.ValueKind != JsonValueKind.Object || !current.TryGetProperty(part, out current))
                {
                    return string.Empty;
                }
            }

            return current.ValueKind switch
            {
                JsonValueKind.True => "true",
                JsonValueKind.False => "false",
                JsonValueKind.Null or JsonValueKind.Undefined => string.Empty,
                JsonValueKind.Number => current.GetRawText(),
                JsonValueKind.String => current.GetString() ?? string.Empty,
                _ => current.ToString()
            };
        }
    }
}