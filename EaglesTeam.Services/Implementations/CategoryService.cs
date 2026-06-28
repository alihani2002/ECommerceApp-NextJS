using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;

using EaglesTeam.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace EaglesTeam.Services.Implementations
{
    public class CategoryService : ICategoryService
    {
        private readonly IApplicationDbContext _context;

        public CategoryService(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task CreateCategoryAsync(Category category)
        {
            _context.Categories.Add(category);
            await _context.SaveChangesAsync();
        }

        public async Task UpdateCategoryAsync(Category category)
        {
            _context.Categories.Update(category);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteCategoryAsync(int id)
        {
            var category = await _context.Categories.FindAsync(id);
            if (category != null)
            {
                // Soft Delete
                category.IsDeleted = true;
                _context.Categories.Update(category);
                await _context.SaveChangesAsync();
            }
        }

        public async Task<IEnumerable<Category>> GetAllCategoriesAsync()
        {
            return await _context.Categories
                .Include(c => c.Products).ThenInclude(p => p.Images.OrderBy(i => i.DisplayOrder))
                .Include(c => c.Products).ThenInclude(p => p.Sizes)
                .ToListAsync();
        }

        public async Task<IEnumerable<Category>> GetAllCategoriesForAdminAsync()
        {
            return await _context.Categories.IgnoreQueryFilters()
                .Include(c => c.Products).ThenInclude(p => p.Images.OrderBy(i => i.DisplayOrder))
                .Include(c => c.Products).ThenInclude(p => p.Sizes)
                .ToListAsync();
        }

        public async Task ToggleCategoryStatusAsync(int id)
        {
            var category = await _context.Categories.IgnoreQueryFilters().FirstOrDefaultAsync(c => c.Id == id);
            if (category != null)
            {
                category.IsDeleted = !category.IsDeleted;
                _context.Categories.Update(category);
                await _context.SaveChangesAsync();
            }
        }

        public async Task<Category?> GetCategoryByIdAsync(int id)
        {
            return await _context.Categories.Include(c => c.Products)
                                            .FirstOrDefaultAsync(c => c.Id == id);
        }
    }
}
