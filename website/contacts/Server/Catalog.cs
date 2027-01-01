using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using FunctionalMap;
using InteractiveAssistance.Agent;
using InteractiveAssistance.Host;
using SemaTrail.Contracts.Runtime;
using Target = SemaTrail.Contracts.Target;

// The same editable Studio project is both the offline default and the deployment contract.
internal sealed class Catalog
{
    internal static readonly string[] Locales = ["es-ES", "en-US"];
    internal readonly string App, Build, Revision;
    internal readonly Dictionary<string, string> Surfaces = [], Controls = [];
    readonly Dictionary<string, string> fingerprints = [];
    readonly Dictionary<string, IReadOnlyList<MapFeature>> baseline = [];

    internal Catalog(string app)
    {
        Require(app is "contacts" or "projects", "app");
        using var file = typeof(Catalog).Assembly.GetManifestResourceStream(app + ".json")!;
        using var document = JsonDocument.Parse(file);
        var source = document.RootElement;
        App = source.GetProperty("app").GetString()!;
        Build = source.GetProperty("build").GetString()!;
        Revision = source.GetProperty("revision").GetString()!;
        Require(app == App, "app");
        foreach (var language in source.GetProperty("languages").EnumerateArray())
        {
            var surface = SurfaceSerializer.Read(language.GetProperty("surface").GetRawText());
            var guide = GuideSerializer.Read(language.GetProperty("guide").GetRawText());
            var compiled = GuideCompiler.Compile(guide, surface);
            Require(surface.AppId == App && guide.AppId == App && surface.SourceRevision == Revision &&
                Locales.Contains(guide.Locale) && compiled.Unreachable.Count == 0, "surface " + string.Join(",", compiled.Unreachable));
            Surfaces.Add(guide.Locale, Hash(SurfaceSerializer.Write(surface)));
            fingerprints.Add(guide.Locale, surface.Fingerprint);
            Controls.Add(guide.Locale, Hash(compiled.WriteTargets()));
            baseline.Add(guide.Locale, compiled.Features);
        }
    }

    internal static string Hash(string value) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
    internal static void Require(bool condition, string code)
    {
        if (!condition) throw new DeliveryError(code);
    }

    internal AssistanceHost Create(string locale, string? json = null)
    {
        var expected = baseline[locale];
        var features = expected;
        if (json != null)
        {
            var map = MapSerializer.Read(json);
            Require(map.Build.AppId == App, "app");
            Require(map.Build.AppVersion == Build && map.Build.SourceRevision == Revision, "build");
            Require(map.Build.Fingerprint == fingerprints[locale] && map.Controls == new ControlManifest(locale, Controls[locale]), "surface");
            MapValidator.ThrowIfInvalid(map);
            features = map.Features;
            Require(features.Count == expected.Count, "task");
        }

        // Import only editorial fields. The host owns privileges and observed completion.
        var tasks = new List<ProductFeature>();
        foreach (var item in expected)
        {
            var original = item.Feature;
            var edit = features.Single(f => f.Feature.Id == original.Id).Feature;
            Require(edit.RequiredCapability == original.RequiredCapability, "policy");
            var ids = edit.Steps.Select(s => s.Id).ToArray();
            var order = original.Steps.Select(s => s.Id).ToArray();
            if (original.Id == "create" && ids.Length == 4 && ids[1] == order[2])
                (order[1], order[2]) = (order[2], order[1]);
            Require(ids.SequenceEqual(order), "order");
            var creates = original.Id == "create" || original.Id.StartsWith("create-", StringComparison.Ordinal);
            var steps = edit.Steps.Select((s, i) =>
            {
                var known = original.Steps.Single(x => x.Id == s.Id);
                Require(s.Target == known.Target && !s.Optional && s.Condition == null && s.Blocked == null &&
                    !s.Approach && !s.CanIntroduce && s.DropOn == null && s.RepeatFrom == null, "surface");
                return new ProcedureStep
                {
                    Id = s.Id, Target = known.Target, Explanation = s.Explanation, Status = EvidenceStatus.Declared,
                    Completion = (creates, i) switch
                    {
                        (true, 0) => new() { ScopeActive = App + ".form" },
                        (true, var index) when index == edit.Steps.Count - 2 => new() { Visible = new Target(App + ".form", "save") },
                        _ => new() { Activated = known.Target }
                    }
                };
            }).ToArray();
            // The product owns routing, even when Studio changes the instructions.
            // A section that is already active skips the menu step.
            if (App == "contacts")
            {
                var section = original.Id switch
                {
                    "create-customers" => ("customers", "Clientes", "Customers"),
                    "create-employees" => ("employees", "Empleados", "Employees"),
                    "create-items" => ("items", "Artículos", "Items"),
                    _ => ("contacts", "Contactos", "Contacts")
                };
                steps = [new ProcedureStep
                {
                    Id = "navigate", Target = new Target(App, "nav-" + section.Item1),
                    Explanation = locale == "es-ES" ? $"Abre «{section.Item2}» en el menú." : $"Open {section.Item3} in the menu.",
                    Status = EvidenceStatus.Declared, Completion = new() { ScopeActive = "contacts.list-" + section.Item1 }
                }, .. steps];
            }
            tasks.Add(new ProductFeature
            {
                Id = original.Id, Title = edit.Title, Aliases = edit.Aliases, Closing = edit.Closing,
                RequiredCapability = creates ? "write" : null, Steps = steps
            });
        }
        var knowledge = new InMemoryKnowledge(App, Build, tasks);
        var scopes = new Dictionary<string, string?> { [App] = null, [App + ".form"] = "write" };
        if (App == "contacts")
            foreach (var section in new[] { "contacts", "customers", "employees", "items" })
                scopes.Add("contacts.list-" + section, null);
        var policy = new AllowlistPolicy(new Dictionary<string, HostAction>(),
            new Dictionary<Target, string>(), scopes);
        return new AssistanceHost(new ProcedureAgent(), knowledge, new LexicalInterpreter(knowledge),
            policy, new HostLimits(), TimeProvider.System);
    }
}
