using AutoMapper;
using NovaCart.Application.DTOs;
using NovaCart.Domain.Entities;

namespace NovaCart.Application.Mappings
{
    public class MappingProfile : Profile
    {
        public MappingProfile()
        {
            // Category
            CreateMap<Category, CategoryDto>().ReverseMap();
            CreateMap<CreateCategoryDto, Category>();

            // Product
            CreateMap<Product, ProductDto>()
                .ForMember(dest => dest.CategoryName,
                    opt => opt.MapFrom(src => src.Category != null ? src.Category.Name : string.Empty));
            CreateMap<CreateProductDto, Product>();

            // Order -> OrderDto (اتجاه واحد فقط لتجنب تعارض Navigation Properties)
            CreateMap<Order, OrderDto>();

            // OrderItem -> OrderItemDto (اتجاه واحد فقط)
            CreateMap<OrderItem, OrderItemDto>()
                .ForMember(dest => dest.ProductName,
                    opt => opt.MapFrom(src => src.Product != null ? src.Product.Name : string.Empty));

            // CreateOrderDto -> Order (تجاهل OrderItems لأننا نبنيها يدوياً في الكنترولر)
            CreateMap<CreateOrderDto, Order>()
                .ForMember(dest => dest.OrderItems, opt => opt.Ignore());

            CreateMap<CreateOrderItemDto, OrderItem>();
        }
    }
}