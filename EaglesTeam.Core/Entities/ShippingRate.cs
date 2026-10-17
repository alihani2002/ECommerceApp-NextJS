using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EaglesTeam.Core.Entities
{
    /// <summary>Shipping price charged once per order for one Egyptian governorate.</summary>
    public class ShippingRate
    {
        public int Id { get; set; }

        [Required, StringLength(100)]
        public string Governorate { get; set; } = string.Empty;

        [Range(0, 100000)]
        public decimal Price { get; set; }

        [NotMapped]
        public string ArabicName => ArabicNames.TryGetValue(Governorate, out var ar) ? ar : Governorate;

        public static readonly Dictionary<string, string> ArabicNames = new()
        {
            ["Cairo"] = "القاهرة", ["Giza"] = "الجيزة", ["Qalyubia"] = "القليوبية", ["Alexandria"] = "الإسكندرية",
            ["Port Said"] = "بورسعيد", ["Suez"] = "السويس", ["Ismailia"] = "الإسماعيلية", ["Damietta"] = "دمياط",
            ["Dakahlia"] = "الدقهلية", ["Sharqia"] = "الشرقية", ["Gharbia"] = "الغربية", ["Monufia"] = "المنوفية",
            ["Beheira"] = "البحيرة", ["Kafr El Sheikh"] = "كفر الشيخ", ["Faiyum"] = "الفيوم", ["Beni Suef"] = "بني سويف",
            ["Minya"] = "المنيا", ["Assiut"] = "أسيوط", ["Sohag"] = "سوهاج", ["Qena"] = "قنا", ["Luxor"] = "الأقصر",
            ["Aswan"] = "أسوان", ["Red Sea"] = "البحر الأحمر", ["New Valley"] = "الوادي الجديد", ["Matrouh"] = "مطروح",
            ["North Sinai"] = "شمال سيناء", ["South Sinai"] = "جنوب سيناء"
        };

        // Initial prices = courier delivery rates (excl. VAT): Cairo 97, Alexandria 102, Delta & Canal 110, Upper Egypt & Red Sea 140.
        // Admin can change every price from Site Settings; these only seed the table.
        public static readonly (string Name, decimal Price)[] DefaultRates =
        {
            ("Cairo", 97), ("Giza", 97), ("Qalyubia", 97),
            ("Alexandria", 102),
            ("Port Said", 110), ("Suez", 110), ("Ismailia", 110), ("Damietta", 110), ("Dakahlia", 110),
            ("Sharqia", 110), ("Gharbia", 110), ("Monufia", 110), ("Beheira", 110), ("Kafr El Sheikh", 110),
            ("Faiyum", 140), ("Beni Suef", 140), ("Minya", 140), ("Assiut", 140), ("Sohag", 140),
            ("Qena", 140), ("Luxor", 140), ("Aswan", 140), ("Red Sea", 140), ("New Valley", 140),
            ("Matrouh", 140), ("North Sinai", 140), ("South Sinai", 140)
        };
    }
}
