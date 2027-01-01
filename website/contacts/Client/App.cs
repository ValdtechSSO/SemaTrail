using static Live.ObservedChannel;
using Dnet.NetWasm.Assistance;
using Dnet.NetWasm.Components.Button;
using Dnet.NetWasm.Components.Form;
using Dnet.NetWasm.Infrastructure.Assistance;
using InteractiveAssistance.Core;
using NetWasm.UI;
using NetWasm.UI.Reactive;
using static NetWasm.UI.Html;

namespace Live;

public sealed class FormScope : Component
{
    public Slot? ChildContent { get; set; }
    protected override Node Build()
    {
        DnetAssistance.ProvideScope(Inject<Session>().AppId + ".form");
        return Div(Class("surface form"), ChildContent!);
    }
}

// Only the caption owns the active section marker. Menu actions remain in the
// application scope, so a guide can point to them from any directory.
public sealed class SectionMarker : Component
{
    public string Section { get; set; } = "";
    protected override Node Build()
    {
        DnetAssistance.ProvideScope("contacts.list-" + Section);
        return Span(Attr("hidden", "hidden"));
    }
}

public sealed partial class App
{
    private sealed record Entry(int Id, string Name, string Email, string Company, bool Customer, bool Star, string Phone)
    {
        public string Initials
        {
            get
            {
                var parts = Name.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                return (parts[0][..1] + (parts.Length == 1 ? "" : parts[^1][..1])).ToUpperInvariant();
            }
        }
    }

    private readonly Signal<string> section = new("contacts"), phone = new("");
    private readonly Signal<bool> widget = new(true);
    private readonly Dictionary<string, IReadOnlyList<Entry>> data = new()
    {
        ["contacts"] = [
            new(1, "Lucía Martín", "lucia@example.com", "Norte Studio", true, true, "+34 600 000 101"),
            new(2, "Mateo Torres", "mateo@example.com", "Bruma Labs", false, false, "+34 600 000 102"),
            new(3, "Sofía Vidal", "sofia@example.com", "Forma Digital", true, true, "+34 600 000 103"),
            new(4, "Daniel Vega", "daniel@example.com", "Cobalto", true, false, "+34 600 000 104"),
            new(5, "Elena Ruiz", "elena@example.com", "Lumen Solar", false, false, "+34 600 000 105"),
            new(6, "Pablo Navarro", "pablo@example.com", "Atlas Verde", true, false, "+34 600 000 106"),
            new(7, "Inés Costa", "ines@example.com", "Clara Estudio", false, true, "+34 600 000 107"),
            new(8, "Adrián Díaz", "adrian@example.com", "Altamar", true, false, "+34 600 000 108")
        ],
        ["customers"] = [
            new(1, "Norte Studio", "hola@norte.example", "Madrid", true, true, "+34 600 000 201"),
            new(2, "Forma Digital", "info@forma.example", "Barcelona", true, false, "+34 600 000 202"),
            new(3, "Cobalto", "hola@cobalto.example", "Valencia", false, false, "+34 600 000 203"),
            new(4, "Atlas Verde", "info@atlas.example", "Sevilla", true, true, "+34 600 000 204"),
            new(5, "Altamar", "hola@altamar.example", "Bilbao", true, false, "+34 600 000 205")
        ],
        ["employees"] = [
            new(1, "Alicia Serrano", "alicia@example.com", "Marketing", true, false, "+34 600 000 301"),
            new(2, "Hugo López", "hugo@example.com", "IT", true, true, "+34 600 000 302"),
            new(3, "Ana Molina", "ana@example.com", "Marketing", false, false, "+34 600 000 303"),
            new(4, "Martín Gómez", "martin@example.com", "IT", true, false, "+34 600 000 304")
        ],
        ["items"] = [
            new(1, "Atlas Mini", "ATL-100", "Atlas", true, true, "129,00"),
            new(2, "Atlas Pro", "ATL-200", "Atlas", true, false, "219,00"),
            new(3, "Terra Light", "TER-100", "Terra", false, false, "84,50"),
            new(4, "Terra Plus", "TER-200", "Terra", true, false, "112,00"),
            new(5, "Terra Max", "TER-300", "Terra", true, true, "169,90")
        ]
    };
    private readonly Signal<IReadOnlyList<Entry>> contacts = new([]);
    private bool IsItem => section.Value == "items";
    private bool IsContact => section.Value == "contacts";
    private string Label(string key) => key switch
    {
        "customers" => T("Clientes", "Customers"),
        "employees" => T("Empleados", "Employees"),
        "items" => T("Artículos", "Items"),
        _ => T("Contactos", "Contacts")
    };
    private string Entity() => section.Value switch
    {
        "customers" => T("cliente", "customer"), "employees" => T("empleado", "employee"),
        "items" => T("artículo", "item"), _ => T("contacto", "contact")
    };
    private string CreateLabel() => T("Nuevo ", "New ") + Entity();
    private string DetailLabel() => section.Value switch
    {
        "customers" => T("Ciudad", "City"), "employees" => T("Departamento", "Department"),
        "items" => T("Colección", "Collection"), _ => T("Empresa", "Company")
    };
    private string NumberLabel() => IsItem ? T("Precio (€)", "Price (€)") : T("Teléfono", "Phone");
    private string Kind(bool active) => IsContact
        ? (active ? T("Cliente", "Customer") : T("Prospecto", "Lead"))
        : (active ? T("Activo", "Active") : T("Inactivo", "Inactive"));
    private string FilterName(bool active) => IsContact
        ? (active ? T("Clientes", "Customers") : T("Prospectos", "Leads"))
        : (active ? T("Activos", "Active") : T("Inactivos", "Inactive"));
    private void Navigate(string key)
    {
        if (editing.Value >= 0) return;
        data[section.Value] = contacts.Value;
        section.Value = key;
        contacts.Value = data[key];
        Filter("all");
    }
    private Node Menu(string key) => Control("nav-" + key, Label(key), () => Navigate(key),
        "nav-item nav-" + key, true, accessible: T("Abrir ", "Open ") + Label(key));

    private readonly Signal<string> search = new(""), filter = new("all"), name = new(""),
        email = new(""), company = new(""), question = new(""), notice = new("");
    private readonly Signal<int> editing = new(-1);
    private readonly Signal<bool> customer = new(true), suggestions = new(true);
    private Computed<IReadOnlyList<Entry>> rows = null!;
    private DnetAssistanceService guide = null!;
    private Session session = null!;
    private string T(string es, string en) => session.English ? en : es;


    partial void OnInit()
    {
        session = Inject<Session>();
        widget.Value = session.Widget;
        role.Value = session.Reader ? "reader" : "editor";
        contacts.Value = data["contacts"];
        guide = Inject<DnetAssistanceService>();
        DnetAssistance.ProvideScope(session.AppId);
        rows = new Computed<IReadOnlyList<Entry>>(() =>
        {
            var term = search.Value.Trim();
            var tab = filter.Value;
            return contacts.Value.Where(c => (tab switch
            {
                "customers" => c.Customer, "leads" => !c.Customer, "stars" => c.Star, _ => true
            }) && $"{c.Name} {c.Email} {c.Company} {c.Phone}".Contains(term, StringComparison.OrdinalIgnoreCase)).ToList();
        });
        OnMount(() =>
        {
            Program.Guide = guide;
            Program.Reconnect();
        });
    }

    private void Filter(string tab)
    {
        notice.Value = search.Value = "";
        filter.Value = tab;
    }

    private void Edit(Entry? c)
    {
        if (session.Reader || editing.Value >= 0) return;
        phone.Value = c?.Phone ?? "";
        notice.Value = "";
        name.Value = c?.Name ?? "";
        email.Value = c?.Email ?? "";
        company.Value = c?.Company ?? "";
        customer.Value = c?.Customer ?? true;
        editing.Value = c?.Id ?? 0;
    }

    private bool Valid()
    {
        var address = email.Value.Trim();
        if (IsItem)
        {
            var price = phone.Value.Trim().Replace(',', '.');
            return name.Value.Trim().Length > 0 && address.Length > 0
                && price.Length > 0 && price.Any(char.IsAsciiDigit)
                && price.All(c => char.IsAsciiDigit(c) || c == '.') && price.Count(c => c == '.') <= 1
                && (price.IndexOf('.') < 0 || price.Length - price.IndexOf('.') <= 3)
                && !contacts.Value.Any(row => row.Id != editing.Value && string.Equals(row.Email, address, StringComparison.OrdinalIgnoreCase));
        }
        var at = address.IndexOf('@');
        var dot = address.LastIndexOf('.');
        return name.Value.Trim().Length > 0 && at > 0 && at == address.LastIndexOf('@')
            && dot > at + 1 && dot < address.Length - 1 && !address.Contains(' ');
    }

    private void Save()
    {
        if (session.Reader || !Valid()) return;
        var id = editing.Value;
        var all = contacts.Value;
        var row = new Entry(id == 0 ? all.Count + 1 : id, name.Value.Trim(), email.Value.Trim(),
            company.Value.Trim(), customer.Value, all.FirstOrDefault(c => c.Id == id)?.Star ?? false, phone.Value.Trim());
        contacts.Value = [row, .. all.Where(c => c.Id != id)];
        Filter("all");
        editing.Value = -1;
        notice.Value = IsContact ? T("Contacto guardado", "Contact saved") : T("Cambios guardados", "Changes saved");
        Activity(id == 0 ? "form.created" : "form.updated");
    }

    private void Cancel()
    {
        editing.Value = -1;
        if (Running()) StopGuide();
    }

    private void StopGuide()
    {
        Activity("channel.stopped");
        _ = guide.StopAsync();
    }

    private void Star(int id)
    {
        if (!session.Reader && editing.Value < 0)
            contacts.Value = contacts.Value.Select(c => c.Id == id ? c with { Star = !c.Star } : c).ToList();
    }

    private bool Running() => guide.State.Value is SessionState.Executing or SessionState.WaitingForUser or SessionState.Paused;
    private bool Paused() => guide.State.Value == SessionState.Paused;
    private void TogglePause() => _ = Paused() ? guide.ResumeAsync() : guide.PauseAsync();

    private async Task Ask(string text)
    {
        if (string.IsNullOrWhiteSpace(text) || !QuestionText.Check(text, out _))
        {
            Activity("question.invalid");
            return;
        }
        suggestions.Value = false;
        if (!await guide.TryAskAsync(text)) Activity("question.failed");
        else if (question.Value == text) question.Value = "";
    }

    private Node Input(string id, Signal<string> value, string label, bool guided = false) => new DnetInputText
    {
        Value = value, PlaceHolder = label,
        Attributes = [Id(id), Attr("aria-label", label), Attr("autocomplete", "off"), Attr("maxlength", "120")],
        Assistance = guided ? new() { Id = id, Label = () => label } : null
    }.Render();

    internal static Node Control(string id, string label, Action click, string style, bool guided = false, string? target = null, string? accessible = null) => new DnetButton
    {
        Attributes = [Id(id), Class(style), Attr("aria-label", accessible ?? label), Attr("title", accessible ?? label)],
        Assistance = guided ? new() { Id = target ?? id, Label = () => accessible ?? label } : null,
        OnClick = click, ChildContent = new Slot(() => Text(label))
    }.Render();

    private Node Suggest(string icon, string label) =>
        Control("suggest-" + icon, label, () => _ = Ask(label), "option " + icon);
}

public sealed partial class AudioTools
{
    private string T(string es, string en) => Inject<Session>().English ? en : es;
}
