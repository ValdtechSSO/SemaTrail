using Dnet.NetWasm.Components.FloatingPanel.Infrastructure.Enums;
using Dnet.NetWasm.Components.FloatingPanel.Infrastructure.Interfaces;
using Dnet.NetWasm.Components.FloatingPanel.Infrastructure.Models;
using Dnet.NetWasm.Components.Grid;
using Dnet.NetWasm.Components.Grid.Infrastructure.Entities;
using Dnet.NetWasm.Components.Overlay.Infrastructure.Models;
using Dnet.NetWasm.Components.Overlay.Infrastructure.Services;
using NetWasm.UI;
using NetWasm.UI.Reactive;
using static NetWasm.UI.Html;

namespace Live;

// Dnet owns focus, backdrop, Escape, placement, and removal of the editor.
// Keeping the form in a slot lets it use the same signals as the list.
public sealed class RecordPanel : Component
{
    public Slot? ChildContent { get; set; }
    public Action? OnDismiss { get; set; }

    protected override Node Build()
    {
        var panels = Inject<IFloatingPanelService>();
        OverlayReference? reference = null;
        void Closed(OverlayResult result)
        {
            reference = null;
            OnDismiss?.Invoke();
        }
        OnMount(() =>
        {
            reference = panels.Show(_ => Div(Class("drawer"), ChildContent!), new FloatingPanelConfig
            {
                Postion = FloatingPanelPostion.TopRight,
                Width = 440, PanelClass = "record-pane", FloatingPanelClass = "record-sheet",
                PanelStyle = "max-width:100vw;",
                HasBackdrop = true, HasTransparentBackdrop = false, Role = "dialog",
                AriaLabelledBy = "drawer-title", TrapFocus = true, InitialFocusSelector = "#name"
            });
            reference.Close += Closed;
        });
        OnCleanup(() =>
        {
            if (reference is null) return;
            reference.Close -= Closed;
            reference.Dispose();
        });
        return Span(Attr("hidden", "hidden"));
    }
}

public sealed partial class App
{
    private readonly Signal<string> role = new("editor");
    private Node RolePicker() => new Dnet.NetWasm.Components.Select.DnetSelect<string, string>
    {
        Value = role, Items = new List<string> { "editor", "reader" },
        AriaLabel = T("Rol de prueba", "Test role"),
        DisplayValueConverter = key => key == "reader" ? T("Lector", "Reader") : "Editor",
        ValueConverter = key => key,
        ValueChanged = key =>
        {
            var initial = session.Reader ? "reader" : "editor";
            if (initial != key && !SelectRole(key)) role.Value = initial;
        }
    }.Render();

    [System.Runtime.InteropServices.JavaScript.JSImport("selectRole", "live.events")]
    private static partial bool SelectRole(string role);

    // One grid per set of visible columns. The grid subscribes to the filtered
    // data signal and retains the user's sort while records change.
    internal static readonly Signal<int> WidthClass = new(3);

    private Node DirectoryGrid(int size)
    {
        var columns = new List<GridColumn<Entry>>();
        void Column(string title, string field, int width, int grow, Func<Entry, object> value, Func<Entry, Content> cell)
        {
            columns.Add(new GridColumn<Entry>
            {
                ColumnId = columns.Count + 1, ColumnOrder = columns.Count + 1,
                HeaderName = title, DataField = field, Width = width, Height = 68,
                CanGrow = grow > 0 ? 1 : 0, Sortable = grow > 0,
                CellDataFn = x => value(x.RowData!),
                CellTemplateFn = x => cell(x.RowData!)
            });
        }
        Column(T("Nombre", "Name"), "Name", size == 0 ? 164 : 213, 1, r => r.Name,
            r => Div(Class("identity"), Span(Class("avatar shade" + r.Id % 6), Text(r.Initials)),
                Div(El("strong", Text(r.Name)), El("small", Text(r.Email)))));
        if (size >= 2)
            Column(DetailLabel(), "Company", 116, 1, r => r.Company,
                r => Span(Class("company"), Text(r.Company.Length == 0 ? "—" : r.Company)));
        if (size >= 3)
            Column(NumberLabel(), "Phone", 151, 1, r => r.Phone,
                r => Span(Class("number"), Text(r.Phone.Length == 0 ? "—" : r.Phone + (IsItem ? " €" : ""))));
        if (size >= 1)
            Column(IsContact ? T("Tipo", "Type") : T("Estado", "Status"), "Customer", 110, 1, r => Kind(r.Customer),
                r => Span(Class("category"), Span(Class(r.Customer ? "client" : "lead"), Text(Kind(r.Customer)))));
        Column("", "Actions", session.Reader ? 54 : 97, 0, r => r.Star, Actions);
        return new BlgGrid<Entry>
        {
            GridData = new(() => rows.Value),
            GridColumns = new(columns),
            GridOptions = new(new GridOptions<Entry>
            {
                HeaderHeight = 46, RowHeight = 68, UseVirtualization = true,
                EnableSorting = true, EnableFilter = false, SuppressFilterRow = true,
                Pagination = false, SuppressPaginationPanel = true,
                EnableGrouping = false, EnableMaximize = false, SuppressRowClickSelection = true,
                RowKeySelector = r => r.Id
            })
        }.Render();
    }

    private Content Actions(Entry row)
    {
        if (session.Reader) return Span(Class("actions"), row.Star ? El("i", Class("starred")) : Span());
        return Div(Class("actions"),
            Control("star-" + row.Id,
                (row.Star ? T("Quitar de favoritos a ", "Unstar ") : T("Añadir a favoritos a ", "Star ")) + row.Name,
                () => Star(row.Id), row.Star ? "icon starred" : "icon star"),
            Control("edit-" + row.Id, T("Editar ", "Edit ") + row.Name, () => Edit(row), "icon pencil"));
    }
}
