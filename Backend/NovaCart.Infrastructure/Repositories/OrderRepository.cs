using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using NovaCart.Application.Interfaces;
using NovaCart.Domain.Entities;
using NovaCart.Infrastructure.Data;

namespace NovaCart.Infrastructure.Repositories
{
    public class OrderRepository(ApplicationDbContext context) : IGenericRepository<Order>
    {
        private readonly ApplicationDbContext _context = context;

        public async Task<IEnumerable<Order>> GetAllAsync()
        {
            return await _context.Orders
                .AsNoTracking()
                .Include(o => o.OrderItems)
                .ToListAsync();
        }

        public async Task<Order?> GetByIdAsync(int id)
        {
            return await _context.Orders
                .Include(o => o.OrderItems)
                .FirstOrDefaultAsync(o => o.Id == id);
        }

        public async Task<IEnumerable<Order>> FindAsync(Expression<Func<Order, bool>> predicate)
        {
            return await _context.Orders
                .AsNoTracking()
                .Include(o => o.OrderItems)
                .Where(predicate)
                .ToListAsync();
        }

        public async Task AddAsync(Order entity)
        {
            await _context.Orders.AddAsync(entity);
        }

        public void Update(Order entity)
        {
            _context.Orders.Update(entity);
        }

        public void Delete(Order entity)
        {
            _context.Orders.Remove(entity);
        }
    }
}