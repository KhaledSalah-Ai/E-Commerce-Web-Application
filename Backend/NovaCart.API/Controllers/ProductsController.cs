using AutoMapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using NovaCart.Application.DTOs;
using NovaCart.Application.Interfaces;
using NovaCart.Domain.Entities;
using System.Linq;

namespace NovaCart.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class ProductsController : ControllerBase
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IMapper _mapper;
        private readonly IWebHostEnvironment _environment;

        private static readonly string[] AllowedImageExtensions = [".jpg", ".jpeg", ".png", ".webp"];
        private const long MaxImageSizeBytes = 5 * 1024 * 1024; // 5 MB

        public ProductsController(
            IUnitOfWork unitOfWork,
            IMapper mapper,
            IWebHostEnvironment environment)
        {
            _unitOfWork = unitOfWork;
            _mapper = mapper;
            _environment = environment;
        }

        // 1. جلب كل المنتجات (GET: api/products)
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var products = await _unitOfWork.Products.GetAllAsync();
            var productDtos = _mapper.Map<IEnumerable<ProductDto>>(products);
            return Ok(productDtos);
        }

        // 2. جلب منتج بالـ ID (GET: api/products/{id})
        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var product = await _unitOfWork.Products.GetByIdAsync(id);
            if (product == null)
            {
                return NotFound(new { message = "Product not found" });
            }

            var productDto = _mapper.Map<ProductDto>(product);
            return Ok(productDto);
        }

        // 3. إضافة منتج جديد مع صورة اختيارية (POST: api/products) - متاح للـ Manager فقط
        [Authorize(Roles = "Manager")]
        [HttpPost]
        public async Task<IActionResult> Create([FromForm] CreateProductFormDto formDto)
        {
            if (formDto == null)
                return BadRequest(new { message = "Invalid product data." });

            var category = await _unitOfWork.Categories.GetByIdAsync(formDto.CategoryId);
            if (category == null)
                return BadRequest(new { message = "The specified Category does not exist." });

            var product = new Product
            {
                Name = formDto.Name ?? string.Empty,
                Description = formDto.Description,
                Price = formDto.Price,
                StockQuantity = formDto.StockQuantity,
                CategoryId = formDto.CategoryId
            };

            if (formDto.Image is { Length: > 0 })
            {
                var extension = Path.GetExtension(formDto.Image.FileName).ToLowerInvariant();
                var allowed = new[] { ".jpg", ".jpeg", ".png", ".webp" };

                if (!allowed.Contains(extension))
                    return BadRequest(new { message = "صيغة الصورة غير مدعومة." });

                var webRoot = _environment.WebRootPath ?? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot");
                var folder = Path.Combine(webRoot, "images", "products");
                Directory.CreateDirectory(folder);

                var fileName = $"{Guid.NewGuid()}{extension}";
                var fullPath = Path.Combine(folder, fileName);

                await using var stream = new FileStream(fullPath, FileMode.Create);
                await formDto.Image.CopyToAsync(stream);

                product.ImageUrl = $"/images/products/{fileName}";
            }

            await _unitOfWork.Products.AddAsync(product);
            await _unitOfWork.CompleteAsync();

            var productDto = _mapper.Map<ProductDto>(product);
            productDto.CategoryName = category.Name;

            return CreatedAtAction(nameof(GetById), new { id = productDto.Id }, productDto);
        }

        // 4. تحديث منتج موجود (PUT: api/products/{id}) - متاح للـ Manager فقط
        [Authorize(Roles = "Manager")]
        [HttpPut("{id}")]
        public async Task<IActionResult> Update(int id, [FromBody] UpdateProductDto updateProductDto)
        {
            if (updateProductDto == null)
            {
                return BadRequest(new { message = "Invalid product data." });
            }

            var existingProduct = await _unitOfWork.Products.GetByIdAsync(id);
            if (existingProduct == null)
            {
                return NotFound(new { message = "Product not found" });
            }

            var category = await _unitOfWork.Categories.GetByIdAsync(updateProductDto.CategoryId);
            if (category == null)
            {
                return BadRequest(new { message = "The specified Category does not exist." });
            }

            existingProduct.Name = updateProductDto.Name?.Trim() ?? existingProduct.Name;
            existingProduct.Description = updateProductDto.Description ?? string.Empty;
            existingProduct.Price = updateProductDto.Price;
            existingProduct.StockQuantity = updateProductDto.StockQuantity;
            existingProduct.CategoryId = updateProductDto.CategoryId;
            existingProduct.Category = null!;

            if (!string.IsNullOrWhiteSpace(updateProductDto.ImageUrl))
            {
                existingProduct.ImageUrl = updateProductDto.ImageUrl;
            }

            _unitOfWork.Products.Update(existingProduct);
            await _unitOfWork.CompleteAsync();

            return Ok(new { message = "Product updated successfully" });
        }

        // 5. حذف منتج (DELETE: api/products/{id}) - متاح للـ Manager فقط
        [Authorize(Roles = "Manager")]
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var product = await _unitOfWork.Products.GetByIdAsync(id);
            if (product == null)
            {
                return NotFound(new { message = "Product not found" });
            }

            _unitOfWork.Products.Delete(product);
            await _unitOfWork.CompleteAsync();

            return Ok(new { message = "Product deleted successfully" });
        }
    }
}

public class CreateProductFormDto
{
    public string? Name { get; set; }
    public string? Description { get; set; }
    public decimal Price { get; set; }
    public int StockQuantity { get; set; }
    public int CategoryId { get; set; }
    public IFormFile? Image { get; set; }
}