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

public sealed partial class App
{
    private sealed record Contact(int Id, string Name, string Email, string Company, bool Customer, bool Star)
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

    private readonly Signal<IReadOnlyList<Contact>> contacts = new([
        new(1, "Lucía Martín", "lucia@example.com", "Norte Studio", true, true),
        new(2, "Mateo Torres", "mateo@example.com", "Bruma Labs", false, false),
        new(3, "Sofía Vidal", "sofia@example.com", "Forma Digital", true, true),
        new(4, "Daniel Vega", "daniel@example.com", "Cobalto", true, false),
        new(5, "Elena Ruiz", "elena@example.com", "Lumen Solar", false, false),
        new(6, "Pablo Navarro", "pablo@example.com", "Atlas Verde", true, false),
        new(7, "Inés Costa", "ines@example.com", "Clara Estudio", false, true),
        new(8, "Adrián Díaz", "adrian@example.com", "Altamar", true, false)
    ]);
    private readonly Signal<string> search = new(""), filter = new("all"), name = new(""),
        email = new(""), company = new(""), question = new(""), notice = new("");
    private readonly Signal<int> editing = new(-1);
    private readonly Signal<bool> customer = new(true), suggestions = new(true);
    private Computed<IReadOnlyList<Contact>> rows = null!;
    private DnetAssistanceService guide = null!;
    private Session session = null!;
    private string T(string es, string en) => session.English ? en : es;
    private string Kind(bool isCustomer) => isCustomer ? T("Cliente", "Customer") : T("Prospecto", "Lead");

    partial void OnInit()
    {
        session = Inject<Session>();
        guide = Inject<DnetAssistanceService>();
        DnetAssistance.ProvideScope(session.AppId);
        rows = new Computed<IReadOnlyList<Contact>>(() =>
        {
            var term = search.Value.Trim();
            var tab = filter.Value;
            return contacts.Value.Where(c => (tab switch
            {
                "customers" => c.Customer, "leads" => !c.Customer, "stars" => c.Star, _ => true
            }) && $"{c.Name} {c.Email} {c.Company}".Contains(term, StringComparison.OrdinalIgnoreCase)).ToList();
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

    private void Edit(Contact? c)
    {
        if (session.Reader) return;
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
        var row = new Contact(id == 0 ? all.Count + 1 : id, name.Value.Trim(), email.Value.Trim(),
            company.Value.Trim(), customer.Value, all.FirstOrDefault(c => c.Id == id)?.Star ?? false);
        contacts.Value = [row, .. all.Where(c => c.Id != id)];
        Filter("all");
        editing.Value = -1;
        notice.Value = T("Contacto guardado", "Contact saved");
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
        if (!session.Reader)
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
        Attributes = [Id(id), Attr("aria-label", label), Attr("autocomplete", "off")],
        Assistance = guided ? new() { Id = id, Label = () => label } : null
    }.Render();

    private Node Control(string id, string label, Action click, string style, bool guided = false) => new DnetButton
    {
        Attributes = [Id(id), Class(style), Attr("aria-label", label), Attr("title", label)],
        Assistance = guided ? new() { Id = id, Label = () => label } : null,
        OnClick = click, ChildContent = new Slot(() => Text(label))
    }.Render();

    private Node Suggest(string icon, string label) =>
        Control("suggest-" + icon, label, () => _ = Ask(label), "option " + icon);
}
