using EaglesTeam.Core.Entities;

namespace EaglesTeam.Services.Interfaces
{
    public interface ICartService
    {
        Task<IEnumerable<CartItem>> GetCartItemsAsync(string userId);
        Task AddToCartAsync(string userId, int productId, int quantity, int? productSizeId = null, int? woodColorId = null);
        Task RemoveFromCartAsync(int cartItemId);
        Task ClearCartAsync(string userId);
        Task<int> GetCartCountAsync(string userId);
    }
}
