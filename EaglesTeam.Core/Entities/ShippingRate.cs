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

        // Governorates the courier does not serve (Arish). Kept in the table but never offered or listed.
        public static readonly string[] UnservedGovernorates = { "North Sinai" };

        // Parcel Shipping rates (up to 3 kg; +5 EGP per extra kg): same governorate as the store (Monufia) 80,
        // Lower Egypt / Delta / Canal / Greater Cairo 100, Upper Egypt up to Assiut 120, beyond Assiut and remote areas 140.
        // Admin can change every price from Site Settings; these only seed the table.
        public static readonly (string Name, decimal Price)[] DefaultRates =
        {
            ("Cairo", 100),
            ("Giza", 100), ("Qalyubia", 100), ("Alexandria", 100),
            ("Port Said", 100), ("Suez", 100), ("Ismailia", 100), ("Damietta", 100), ("Dakahlia", 100),
            ("Sharqia", 100), ("Gharbia", 100), ("Monufia", 80), ("Beheira", 100), ("Kafr El Sheikh", 100),
            ("Faiyum", 120), ("Beni Suef", 120), ("Minya", 120), ("Assiut", 120),
            ("Sohag", 140), ("Qena", 140), ("Luxor", 140), ("Aswan", 140), ("Red Sea", 140), ("New Valley", 140),
            ("Matrouh", 140), ("North Sinai", 140), ("South Sinai", 140)
        };
    }
}
