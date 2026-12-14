using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using NovaCart.Application.DTOs.Payments;
using NovaCart.Application.Interfaces;
using NovaCart.Application.Interfaces.Payments;

namespace NovaCart.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class PaymentsController : ControllerBase
    {
        private readonly IPaymentService _paymentService;
        private readonly IEnumerable<IPaymentWebhookHandler> _webhookHandlers;
        private readonly IUnitOfWork _unitOfWork;

        public PaymentsController(
            IPaymentService paymentService,
            IEnumerable<IPaymentWebhookHandler> webhookHandlers,
            IUnitOfWork unitOfWork)
        {
            _paymentService = paymentService;
            _webhookHandlers = webhookHandlers;
            _unitOfWork = unitOfWork;
        }

        [HttpPost("{gatewayName}/charge")]
        public async Task<IActionResult> Charge(
            string gatewayName,
            [FromBody] PaymentRequestDto request,
            CancellationToken cancellationToken)
        {
            var result = await _paymentService.ProcessPaymentAsync(gatewayName, request, cancellationToken);
            if (!result.IsSuccess)
            {
                return BadRequest(result);
            }

            return Ok(result);
        }

        [Authorize]
        [HttpPost("{orderId:int}/confirm-online")]
        public async Task<IActionResult> ConfirmOnlinePayment(
            int orderId,
            [FromQuery] string? gateway = null,
            [FromQuery] string? txId = null)
        {
            var order = await _unitOfWork.Orders.GetByIdAsync(orderId);
            if (order is null)
            {
                return NotFound(new { message = "Order not found." });
            }

            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!User.IsInRole("Manager") && order.UserId != currentUserId)
            {
                return Forbid();
            }

            if (string.Equals(order.OrderStatus, "Pending", StringComparison.OrdinalIgnoreCase))
            {
                order.OrderStatus = "Processing";
                _unitOfWork.Orders.Update(order);
                await _unitOfWork.CompleteAsync();
            }

            return Ok(new
            {
                orderId = order.Id,
                orderStatus = order.OrderStatus,
                gateway,
                txId
            });
        }

        [HttpPost("{gatewayName}/webhook")]
        public async Task<IActionResult> ReceiveWebhook(
            string gatewayName,
            CancellationToken cancellationToken)
        {
            var handler = _webhookHandlers.FirstOrDefault(h =>
                string.Equals(h.GatewayName, gatewayName, StringComparison.OrdinalIgnoreCase));

            if (handler is null)
            {
                return BadRequest(new { message = $"بوابة الدفع '{gatewayName}' غير مدعومة في معالجة Webhook." });
            }

            Request.EnableBuffering();
            string rawBody;
            using (var reader = new StreamReader(
                Request.Body,
                Encoding.UTF8,
                detectEncodingFromByteOrderMarks: false,
                leaveOpen: true))
            {
                rawBody = await reader.ReadToEndAsync(cancellationToken);
                Request.Body.Position = 0;
            }

            var headers = Request.Headers.ToDictionary(h => h.Key, h => h.Value.ToString());
            var queryParams = Request.Query.ToDictionary(q => q.Key, q => q.Value.ToString());

            var webhookResult = await handler.HandleWebhookAsync(
                rawBody,
                headers,
                queryParams,
                cancellationToken);

            if (!webhookResult.IsValidSignature)
            {
                return Unauthorized(new { message = webhookResult.Message });
            }

            if (int.TryParse(webhookResult.OrderId, out var orderId))
            {
                var order = await _unitOfWork.Orders.GetByIdAsync(orderId);

                if (order is not null)
                {
                    if (webhookResult.IsPaymentSucceeded)
                    {
                        if (string.Equals(order.OrderStatus, "Pending", StringComparison.OrdinalIgnoreCase))
                        {
                            order.OrderStatus = "Processing";
                            _unitOfWork.Orders.Update(order);
                            await _unitOfWork.CompleteAsync();
                        }
                    }
                    else if (string.Equals(order.OrderStatus, "Pending", StringComparison.OrdinalIgnoreCase))
                    {
                        order.OrderStatus = "Cancelled";
                        _unitOfWork.Orders.Update(order);
                        await _unitOfWork.CompleteAsync();
                    }
                }
            }

            return Ok(webhookResult);
        }
    }
}