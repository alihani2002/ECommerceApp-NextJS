namespace EaglesTeam.Core.Entities;

/// <summary>Tracks every Telegram notification for an order so all recipients stay in sync.</summary>
public class TelegramOrderMessage
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public string ChatId { get; set; } = string.Empty;
    public int MessageId { get; set; }
    public bool IsPhoto { get; set; }
}
