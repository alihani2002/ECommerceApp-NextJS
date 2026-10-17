using System.Net;
using System.Text;
using System.Text.RegularExpressions;

namespace EaglesTeam.Web.UI.Helpers;

public static class DescriptionFormatter
{
    /// <summary>
    /// Turns a stored product description (often one long line with **bold** parts and " - " bullets)
    /// into safe HTML: paragraphs, headings and bullet lists.
    /// </summary>
    public static string ToHtml(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;

        var html = WebUtility.HtmlEncode(raw.Trim()).Replace("\r\n", "\n");
        html = Regex.Replace(html, @"\*\*(.+?)\*\*", "<strong>$1</strong>");
        html = Regex.Replace(html, @"[ \t]+-[ \t]+", "\n- ");
        html = Regex.Replace(html, @"\s*(<strong>)", "\n$1");
        html = Regex.Replace(html, @"(</strong>)\s*", "$1\n");

        var sb = new StringBuilder();
        var inList = false;
        foreach (var line in html.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (!Regex.IsMatch(line, @"[\p{L}\p{N}]")) continue; // stray emoji / symbols on their own line

            if (line.StartsWith("- "))
            {
                if (!inList) { sb.Append("<ul class=\"desc-list\">"); inList = true; }
                sb.Append("<li>").Append(line[2..]).Append("</li>");
                continue;
            }

            if (inList) { sb.Append("</ul>"); inList = false; }
            var isHeading = line.StartsWith("<strong>") && line.EndsWith("</strong>") && line.Length < 90;
            sb.Append(isHeading ? $"<h3 class=\"desc-heading\">{line}</h3>" : $"<p>{line}</p>");
        }
        if (inList) sb.Append("</ul>");
        return sb.ToString();
    }
}
