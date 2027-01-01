using Dnet.NetWasm.Assistance;
using Dnet.NetWasm.Components.Button;
using Dnet.NetWasm.Components.Form;
using Dnet.NetWasm.Infrastructure.Assistance;
using NetWasm.UI;
using NetWasm.UI.Reactive;
using static NetWasm.UI.Html;

namespace Live;

public sealed partial class ProjectBoard
{
    private Session session = null!;
    private readonly Signal<string> name = new(""), code = new("");
    private readonly Signal<bool> opened = new(false);
    private readonly Signal<string[]> projects = new(["P01 · Atlas", "P02 · Delta"]);
    private string T(string es, string en) => session.English ? en : es;
    partial void OnInit() => session = Inject<Session>();

    private void Close()
    {
        opened.Value = false;
        name.Value = code.Value = "";
    }

    private void Save()
    {
        projects.Value = [code.Value + " · " + name.Value, .. projects.Value];
        Close();
    }

    private Node Field(string id, Signal<string> value, string label) => new DnetInputText
    {
        Value = value, PlaceHolder = label, Attributes = [Id(id)],
        Assistance = new() { Id = id, Label = () => label }
    }.Render();

    private Node Button(string id, string label, Action click) => new DnetButton
    {
        Attributes = [Id(id), Class(id == "cancel" ? "text" : "primary")],
        Assistance = id == "cancel" ? null : new() { Id = id, Label = () => label },
        OnClick = click, ChildContent = new Slot(() => Text(label))
    }.Render();
}
