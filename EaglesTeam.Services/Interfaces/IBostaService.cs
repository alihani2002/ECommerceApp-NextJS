using EaglesTeam.Core.Entities;

namespace EaglesTeam.Services.Interfaces
{
    public interface IBostaService
    {
        /// <summary>Checks the saved (or supplied) API key against Bosta.</summary>
        Task<(bool Success, string Message)> TestConnectionAsync(string? apiKey, bool? useStaging);

        /// <summary>Creates a Bosta delivery for the order and stores its tracking data on the order.</summary>
        Task<(bool Success, string Message)> CreateShipmentAsync(int orderId);

        /// <summary>Terminates (cancels) the order's Bosta delivery.</summary>
        Task<(bool Success, string Message)> TerminateShipmentAsync(int orderId);

        /// <summary>Applies a Bosta webhook event. Returns the order when it was matched and whether its status changed.</summary>
        Task<(bool Handled, Order? Order, bool StatusChanged)> ProcessWebhookAsync(string payloadJson);

        /// <summary>Reads Bosta's price for every governorate and saves it as the store shipping price.</summary>
        Task<(bool Success, string Message)> RefreshShippingRatesAsync();

        /// <summary>Creates the shipment when Bosta and auto-create are enabled. Attempted is false when nothing needed doing.</summary>
        Task<(bool Attempted, bool Success, string Message)> TryAutoCreateAsync(int orderId);

        /// <summary>Pulls the latest state of every unfinished Bosta order (safety net for missed webhooks).</summary>
        Task<int> SyncActiveShipmentsAsync();

        Task<bool> IsWebhookAuthorizedAsync(string? providedSecret);
    }
}
