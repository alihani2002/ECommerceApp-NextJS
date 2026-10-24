namespace EaglesTeam.Services.Interfaces
{
    public interface ITelegramService
    {
        Task SendMessageAsync(string message);
        Task SendPhotoAsync(string photoUrl, string caption);
        Task<(bool Success, string Message)> SendTestAsync(string? token, string? chatIds);
        Task<(bool Success, string Message)> EnableOrderActionsAsync(string webhookUrl);
        Task SendOrderNotificationAsync(string? photoUrl, string caption, int orderId);
        Task<(bool Valid, int OrderId, bool Confirm)> ValidateOrderCallbackAsync(string? callbackData);
        Task<(bool Valid, int OrderId, string Action)> ValidateOrderActionCallbackAsync(string? callbackData);
        Task<object> CreateShipKeyboardAsync(int orderId);
        Task<object> CreateDeliverKeyboardAsync(int orderId);
        Task CompleteCallbackAsync(string callbackQueryId, string message);
        Task UpdateOrderActionMessagesAsync(int orderId, string statusText, object? replyMarkup = null);
    }
}
