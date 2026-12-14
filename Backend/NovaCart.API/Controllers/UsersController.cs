using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using NovaCart.Domain.Entities;

namespace NovaCart.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Manager,Admin")]
    public class UsersController : ControllerBase
    {
        private readonly UserManager<ApplicationUser> _userManager;

        public UsersController(UserManager<ApplicationUser> userManager)
        {
            _userManager = userManager;
        }

        // GET: api/Users
        [HttpGet]
        public async Task<IActionResult> GetUsers()
        {
            var users = await _userManager.Users
                .OrderBy(u => u.Email)
                .Select(u => new
                {
                    u.Id,
                    fullName = (u.FirstName + " " + u.LastName).Trim(),
                    u.UserName,
                    u.Email,
                    u.PhoneNumber,
                    u.IsActive
                })
                .ToListAsync();

            return Ok(users);
        }

        // PUT: api/Users/{id}/active
        [HttpPut("{id}/active")]
        public async Task<IActionResult> SetUserActiveStatus(string id, [FromBody] bool isActive)
        {
            var user = await _userManager.FindByIdAsync(id);
            if (user == null)
            {
                return NotFound(new { message = "المستخدم غير موجود." });
            }

            user.IsActive = isActive;
            var result = await _userManager.UpdateAsync(user);

            if (!result.Succeeded)
            {
                var errors = string.Join(" | ", result.Errors.Select(e => e.Description));
                return BadRequest(new { message = errors });
            }

            return Ok(new { user.Id, user.IsActive });
        }
    }
}