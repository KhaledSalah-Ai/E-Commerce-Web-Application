using System.Security.Claims;
using AutoMapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using NovaCart.Application.DTOs;
using NovaCart.Application.Interfaces;
using NovaCart.Domain.Entities;

namespace NovaCart.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class OrdersController : ControllerBase
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IMapper _mapper;
        private readonly UserManager<ApplicationUser>? _userManager;

        public OrdersController(
            IUnitOfWork unitOfWork,
            IMapper mapper,
            UserManager<ApplicationUser>? userManager = null)
        {
            _unitOfWork = unitOfWork;
            _mapper = mapper;
            _userManager = userManager;
        }

        private string? GetCurrentUserId() => User.FindFirstValue(ClaimTypes.NameIdentifier);
        private bool IsCurrentUserManager() => User.IsInRole("Manager");

        private async Task PopulateCustomerInfoAsync(IEnumerable<OrderDto> orderDtos)
        {
            if (_userManager == null) return;

            var list = orderDtos.ToList();
            if (list.Count == 0) return;

            var userIds = list
                .Select(o => o.UserId)
                .Where(id => !string.IsNullOrWhiteSpace(id))
                .Distinct()
                .ToList();

            if (userIds.Count == 0) return;

            try
            {
                var users = await _userManager.Users
                    .AsNoTracking()
                    .Where(u => userIds.Contains(u.Id))
                    .ToListAsync();

                var usersById = users.ToDictionary(u => u.Id);

                foreach (var dto in list)
                {
                    if (!string.IsNullOrWhiteSpace(dto.UserId) && usersById.TryGetValue(dto.UserId, out var user))
                    {
                        var fullName = $"{user.FirstName} {user.LastName}".Trim();
                        dto.CustomerName = !string.IsNullOrWhiteSpace(fullName)
                            ? fullName
                            : (user.UserName ?? user.Email);
                        dto.CustomerEmail = user.Email;
                    }
                }
            }
            catch
            {
                // عدم إسقاط الطلب بالكامل في حال تعذر جلب بيانات العميل الإضافية
            }
        }

        private async Task PopulateOrderItemsDetailsAsync(IEnumerable<OrderDto> orderDtos)
        {
            var list = orderDtos.ToList();
            if (list.Count == 0) return;

            var productIds = list
                .SelectMany(o => o.OrderItems ?? new List<OrderItemDto>())
                .Select(i => i.ProductId)
                .Where(id => id > 0)
                .Distinct()
                .ToList();

            if (productIds.Count == 0) return;

            try
            {
                var allProducts = await _unitOfWork.Products.GetAllAsync();
                var productsById = allProducts
                    .Where(p => productIds.Contains(p.Id))
                    .ToDictionary(p => p.Id);

                foreach (var orderDto in list)
                {
                    if (orderDto.OrderItems == null) continue;

                    foreach (var item in orderDto.OrderItems)
                    {
                        if (productsById.TryGetValue(item.ProductId, out var product))
                        {
                            if (string.IsNullOrWhiteSpace(item.ProductName))
                            {
                                item.ProductName = product.Name;
                            }

                            if (string.IsNullOrWhiteSpace(item.ProductImageUrl))
                            {
                                item.ProductImageUrl = product.ImageUrl;
                            }
                        }
                    }
                }
            }
            catch
            {
                // عدم إسقاط الطلب في حال تعذر تحميل بيانات المنتجات الإضافية
            }
        }

        private static OrderDto BuildOrderDtoManual(
            Order order,
            Dictionary<int, Product> productsById,
            ApplicationUser? user)
        {
            var fullName = user is null ? null : $"{user.FirstName} {user.LastName}".Trim();

            return new OrderDto
            {
                Id = order.Id,
                UserId = order.UserId,
                CustomerName = !string.IsNullOrWhiteSpace(fullName)
                    ? fullName
                    : (user?.UserName ?? user?.Email),
                CustomerEmail = user?.Email,
                TotalAmount = order.TotalAmount,
                OrderStatus = order.OrderStatus,
                ShippingAddress = order.ShippingAddress,
                CreatedAt = order.CreatedAt,
                OrderItems = (order.OrderItems ?? new List<OrderItem>()).Select(oi =>
                {
                    productsById.TryGetValue(oi.ProductId, out var prod);
                    return new OrderItemDto
                    {
                        ProductId = oi.ProductId,
                        ProductName = prod?.Name,
                        ProductImageUrl = prod?.ImageUrl,
                        UnitPrice = oi.UnitPrice,
                        Quantity = oi.Quantity
                    };
                }).ToList()
            };
        }

        // 1A. جلب طلبات المستخدم الحالي فقط (GET: api/orders/my)
        [Authorize]
        [HttpGet("my")]
        public async Task<IActionResult> GetMyOrders()
        {
            var userId = GetCurrentUserId();
            if (string.IsNullOrEmpty(userId))
            {
                return Unauthorized(new { message = "User identifier not found in token." });
            }

            var orders = await _unitOfWork.Orders.GetAllAsync();
            var userOrders = orders
                .Where(o => o.UserId == userId)
                .OrderByDescending(o => o.CreatedAt);

            var orderDtos = _mapper.Map<List<OrderDto>>(userOrders);
            await PopulateOrderItemsDetailsAsync(orderDtos);
            await PopulateCustomerInfoAsync(orderDtos);
            return Ok(orderDtos);
        }

        // 1B. جلب كل الطلبات (GET: api/orders) - متاح للـ Manager فقط
        [Authorize(Roles = "Manager")]
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var orders = await _unitOfWork.Orders.GetAllAsync();
            var ordered = orders.OrderByDescending(o => o.CreatedAt);
            var orderDtos = _mapper.Map<List<OrderDto>>(ordered);
            await PopulateOrderItemsDetailsAsync(orderDtos);
            await PopulateCustomerInfoAsync(orderDtos);
            return Ok(orderDtos);
        }

        // 2. جلب طلب بالـ ID (GET: api/orders/{id})
        [Authorize]
        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var order = await _unitOfWork.Orders.GetByIdAsync(id);
            if (order == null)
            {
                return NotFound(new { message = "Order not found" });
            }

            var userId = GetCurrentUserId();
            if (!IsCurrentUserManager() && order.UserId != userId)
            {
                return Forbid();
            }

            var orderDto = _mapper.Map<OrderDto>(order);
            await PopulateOrderItemsDetailsAsync([orderDto]);
            await PopulateCustomerInfoAsync([orderDto]);
            return Ok(orderDto);
        }

        // 3. إنشاء طلب جديد (POST: api/orders) - محمي ويتطلب تسجيل دخول
        [Authorize]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateOrderDto createOrderDto)
        {
            if (createOrderDto == null || createOrderDto.OrderItems == null || !createOrderDto.OrderItems.Any())
            {
                return BadRequest(new { message = "Invalid order data. Order must contain at least one item." });
            }

            var userId = GetCurrentUserId();
            if (string.IsNullOrEmpty(userId))
            {
                return Unauthorized(new { message = "User identifier not found in token." });
            }

            try
            {
                var order = new Order
                {
                    UserId = userId,
                    ShippingAddress = string.IsNullOrWhiteSpace(createOrderDto.ShippingAddress)
                        ? "Default Address"
                        : createOrderDto.ShippingAddress.Trim(),
                    OrderStatus = "Pending",
                    CreatedAt = DateTime.UtcNow,
                    OrderItems = new List<OrderItem>()
                };

                decimal totalAmount = 0;
                var loadedProducts = new Dictionary<int, Product>();

                foreach (var itemDto in createOrderDto.OrderItems)
                {
                    var product = await _unitOfWork.Products.GetByIdAsync(itemDto.ProductId);
                    if (product == null)
                    {
                        return BadRequest(new { message = $"Product with ID {itemDto.ProductId} not found." });
                    }

                    if (product.StockQuantity < itemDto.Quantity)
                    {
                        return BadRequest(new { message = $"Insufficient stock for product: {product.Name}" });
                    }

                    product.StockQuantity -= itemDto.Quantity;
                    _unitOfWork.Products.Update(product);
                    loadedProducts[product.Id] = product;

                    var orderItem = new OrderItem
                    {
                        ProductId = product.Id,
                        UnitPrice = product.Price,
                        Quantity = itemDto.Quantity,
                        CreatedAt = DateTime.UtcNow
                    };

                    order.OrderItems.Add(orderItem);
                    totalAmount += product.Price * itemDto.Quantity;
                }

                order.TotalAmount = totalAmount;

                await _unitOfWork.Orders.AddAsync(order);
                await _unitOfWork.CompleteAsync();

                ApplicationUser? user = null;
                if (_userManager != null)
                {
                    try
                    {
                        user = await _userManager.FindByIdAsync(userId);
                    }
                    catch
                    {
                        user = null;
                    }
                }

                var orderDto = BuildOrderDtoManual(order, loadedProducts, user);
                return CreatedAtAction(nameof(GetById), new { id = orderDto.Id }, orderDto);
            }
            catch (DbUpdateException dbEx)
            {
                return StatusCode(500, new
                {
                    message = "Database error while creating order.",
                    detail = dbEx.InnerException?.Message ?? dbEx.Message
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    message = "Unexpected error while creating order.",
                    detail = ex.InnerException?.Message ?? ex.Message
                });
            }
        }

        // 4. تأكيد الدفع عند الاستلام (POST: api/orders/{id}/confirm-cod)
        [Authorize]
        [HttpPost("{id}/confirm-cod")]
        public async Task<IActionResult> ConfirmCashOnDelivery(int id)
        {
            var order = await _unitOfWork.Orders.GetByIdAsync(id);
            if (order == null)
            {
                return NotFound(new { message = "Order not found" });
            }

            var userId = GetCurrentUserId();
            if (!IsCurrentUserManager() && order.UserId != userId)
            {
                return Forbid();
            }

            if (order.OrderStatus == "Cancelled")
            {
                return BadRequest(new { message = "Cannot confirm payment for a cancelled order." });
            }

            if (string.IsNullOrWhiteSpace(order.OrderStatus))
            {
                order.OrderStatus = "Pending";
            }

            _unitOfWork.Orders.Update(order);
            await _unitOfWork.CompleteAsync();

            return Ok(new
            {
                orderId = order.Id,
                paymentMethod = "COD",
                orderStatus = order.OrderStatus,
                message = "Cash on delivery confirmed successfully."
            });
        }

        // 5. تحديث حالة الطلب فقط (PUT: api/orders/{id}/status) - متاح للـ Manager فقط
        [Authorize(Roles = "Manager")]
        [HttpPut("{id}/status")]
        public async Task<IActionResult> UpdateOrderStatus(int id, [FromBody] string newStatus)
        {
            if (string.IsNullOrWhiteSpace(newStatus))
            {
                return BadRequest(new { message = "Order status is required." });
            }

            var order = await _unitOfWork.Orders.GetByIdAsync(id);
            if (order == null)
            {
                return NotFound(new { message = "Order not found" });
            }

            order.OrderStatus = newStatus.Trim();
            _unitOfWork.Orders.Update(order);
            await _unitOfWork.CompleteAsync();

            return Ok(new { message = $"Order status updated to '{order.OrderStatus}' successfully" });
        }

        // 6. إلغاء الطلب (DELETE: api/orders/{id}/cancel) - بديل آمن للحذف
        [Authorize]
        [HttpDelete("{id}/cancel")]
        public async Task<IActionResult> CancelOrder(int id)
        {
            var order = await _unitOfWork.Orders.GetByIdAsync(id);
            if (order == null)
            {
                return NotFound(new { message = "Order not found" });
            }

            var userId = GetCurrentUserId();
            if (!IsCurrentUserManager() && order.UserId != userId)
            {
                return Forbid();
            }

            if (order.OrderStatus == "Cancelled")
            {
                return BadRequest(new { message = "Order is already cancelled." });
            }

            if (order.OrderItems != null)
            {
                foreach (var item in order.OrderItems)
                {
                    var product = await _unitOfWork.Products.GetByIdAsync(item.ProductId);
                    if (product != null)
                    {
                        product.StockQuantity += item.Quantity;
                        _unitOfWork.Products.Update(product);
                    }
                }
            }

            order.OrderStatus = "Cancelled";
            _unitOfWork.Orders.Update(order);
            await _unitOfWork.CompleteAsync();

            return Ok(new { message = "Order cancelled successfully and stock restored" });
        }
    }
}