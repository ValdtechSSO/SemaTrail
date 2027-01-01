using System.IO.Compression;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using InteractiveAssistance.Host;
using static Catalog;

internal sealed class DeliveryError(string code) : Exception(code)
{
    internal static string Describe(Exception error) => error switch
    {
        DeliveryError e => e.Message switch
        {
            "app" => "Aplicación distinta. Exporta el proyecto de este host.",
            "tenant" => "Organización incompatible. Comprueba el perfil y la organización de Studio.",
            "build" => "Compilación distinta. Importa las fuentes de la revisión instalada.",
            "surface" => "Controles incompatibles. Restaura la superficie y los destinos originales.",
            "policy" => "Permiso incompatible. Restaura la política de la tarea.",
            "order" => "Secuencia incompatible. Intercambia solo los dos campos del formulario.",
            "task" => "Tareas distintas. Restaura las tareas del ejemplo.",
            "config" => "Revisa el directorio, la URL de Studio y la cuenta de servicio.",
            "version" => "Edición sin comprobar. Prepara la candidata para esta aplicación.",
            _ => "Integridad incorrecta. Vuelve a exportar la edición."
        },
        HttpRequestException { StatusCode: System.Net.HttpStatusCode.Conflict } => "Contrato incompatible. Comprueba la revisión, el destino y las huellas en Studio.",
        HttpRequestException { StatusCode: System.Net.HttpStatusCode.Forbidden or System.Net.HttpStatusCode.Unauthorized } => "Acceso denegado. Revisa la cuenta y sus permisos en Studio.",
        HttpRequestException or OperationCanceledException => "Studio no disponible. Revisa la conexión, los permisos y la publicación.",
        _ => "Entrega ilegible. Comprueba los archivos y vuelve a preparar la edición."
    };
}

// Single-host sample. One trusted, non-public directory per environment.
public sealed class StudioBridge
{
    static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { PropertyNameCaseInsensitive = false };
    static string? Env(string name) => Environment.GetEnvironmentVariable(name);
    static string Setting(string name) => Env(name) ?? throw new DeliveryError("config");
    readonly Catalog catalog = new(Env("TRAIL_APP") ?? "contacts");
    public string AppId => catalog.App;
    public string Tenant { get; } = Env("TRAIL_TENANT") ?? "demo";
    readonly string? root = Env("TRAIL_STATE");
    readonly bool shared = Env("TRAIL_SHARED") == "1";
    readonly SemaphoreSlim gate = new(1);
    readonly Dictionary<string, AssistanceHost> defaults;
    readonly Action<string> warn;
    HttpClient? runtime;
    string? current;
    Dictionary<string, AssistanceHost>? active;
    string Folder
    {
        get
        {
            Require(root != null && Path.IsPathFullyQualified(root) &&
                System.Text.RegularExpressions.Regex.IsMatch(Tenant, @"\A[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}\z"), "config");
            var path = Path.GetFullPath(root!);
            Require(!path.Split(Path.DirectorySeparatorChar).Contains("wwwroot", StringComparer.OrdinalIgnoreCase), "config");
            return Path.Combine(path, Tenant, catalog.App, catalog.Build);
        }
    }

    public StudioBridge(Action<string> warn)
    {
        this.warn = warn;
        defaults = Locales.ToDictionary(x => x, x => catalog.Create(x));
        if (shared || root != null) _ = Folder;
    }

    record Manifest(int Schema, string Id, string App, string Build, string Revision, Language[] Languages);
    record Language(string Locale, string Map, string Controls, string Catalog);
    record Delivery(string Tenant, Manifest Release, Dictionary<string, string> Maps);
    record Published(int Schema, string Release, Artifact Artifact);
    record Artifact(string Locale, string Map, string Controls);

    static HttpClient Connect()
    {
        var url = new Uri(Setting("STUDIO_URL"));
        Require((url.Scheme == "https" || url.Scheme == "http" && url.IsLoopback) && url.UserInfo == "" &&
            url.PathAndQuery == "/" && url.Fragment == "", "config");
        var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false })
        {
            BaseAddress = url, Timeout = TimeSpan.FromSeconds(5), MaxResponseContentBufferSize = 8_000_000
        };
        var login = Setting("STUDIO_USER") + ":" + Setting("STUDIO_PASSWORD");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Basic", Convert.ToBase64String(Encoding.UTF8.GetBytes(login)));
        client.DefaultRequestHeaders.Add("X-Studio", "1");
        return client;
    }

    void Check(Manifest r, string id)
    {
        Require(r.App == catalog.App, "app");
        Require(r.Build == catalog.Build && r.Revision == catalog.Revision, "build");
        Require(r.Schema == 1 && r.Id == id && r.Languages.Length == Locales.Length, "version");
        foreach (var locale in Locales)
            Require(r.Languages.Single(l => l.Locale == locale).Controls == catalog.Controls[locale], "surface");
    }

    Dictionary<string, AssistanceHost> Validate(Delivery d, string id)
    {
        Require(d.Tenant == Tenant, "tenant");
        Check(d.Release, id);
        return d.Release.Languages.ToDictionary(l => l.Locale, l =>
        {
            Require(Hash(d.Maps[l.Locale]) == l.Map, "hash");
            return catalog.Create(l.Locale, d.Maps[l.Locale]);
        });
    }

    static void CheckId(string id) => Require(Guid.TryParseExact(id, "N", out _), "version");
    string Edition(string id)
    {
        CheckId(id);
        return Path.Combine(Folder, id + ".json");
    }
    Delivery Read(string id) => JsonSerializer.Deserialize<Delivery>(File.ReadAllText(Edition(id)), Json)!;
    string Pointer => Path.Combine(Folder, shared ? "last-shared" : "local");
    static void Atomic(string dest, string value)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(dest)!);
        var temp = dest + "." + Guid.NewGuid().ToString("N");
        try { File.WriteAllText(temp, value); File.Move(temp, dest, true); }
        finally { File.Delete(temp); }
    }

    async Task Stage(string id)
    {
        CheckId(id);
        using var client = Connect();
        using var response = await client.GetAsync($"/api/{catalog.App}/bundle/{id}");
        response.EnsureSuccessStatusCode();
        // The text bundle has no tenant field. Bind it to the authenticated Studio profile.
        var profile = Hash(JsonSerializer.Serialize(new { tenant = Tenant, name = Setting("STUDIO_USER") }, Json));
        Require(response.Headers.TryGetValues("X-Studio-Profile", out var profiles) && profiles.Single() == profile, "tenant");
        using var zip = new ZipArchive(await response.Content.ReadAsStreamAsync());
        string Entry(string name)
        {
            var entry = zip.Entries.Single(e => e.FullName == name);
            Require(entry.Length <= 2_000_000, "hash");
            using var reader = new StreamReader(entry.Open(), new UTF8Encoding(false, true));
            return reader.ReadToEnd();
        }
        var release = JsonSerializer.Deserialize<Manifest>(Entry("release.json"), Json)!;
        Check(release, id);
        Dictionary<string, string> maps = [];
        foreach (var l in release.Languages)
        {
            Require(Hash(Entry(l.Locale + "/controls.json")) == l.Controls &&
                Hash(Entry(l.Locale + "/catalog.json")) == l.Catalog, "hash");
            maps.Add(l.Locale, Entry(l.Locale + "/map.json"));
        }
        var d = new Delivery(Tenant, release, maps);
        Validate(d, id);
        Atomic(Edition(id), JsonSerializer.Serialize(d, Json));
    }

    async Task Verify(string id)
    {
        Require(!shared && File.Exists(Pointer) && File.ReadAllText(Pointer) == id, "version");
        var d = Read(id);
        Validate(d, id);
        using var client = Connect();
        using var response = await client.PostAsJsonAsync($"/runtime/{catalog.App}/verify/{id}",
            new { catalog.Build, catalog.Revision, catalog.Controls, maps = Locales.ToDictionary(x => x, x => Hash(d.Maps[x])) });
        response.EnsureSuccessStatusCode();
    }

    public static async Task<int> RunAsync(string[] args)
    {
        try
        {
            var bridge = new StudioBridge(Console.Error.WriteLine);
            switch (args)
            {
                case ["contract"]:
                    foreach (var (key, value) in bridge.catalog.Surfaces.Append(new("Revision", bridge.catalog.Revision)))
                        Console.WriteLine($"Destinations__{bridge.Tenant}__{bridge.catalog.App}__{bridge.catalog.Build}__{key}={value}");
                    break;
                case ["stage", var id]: await bridge.Stage(id); break;
                case ["select", var id] when !bridge.shared:
                    bridge.Validate(bridge.Read(id), id);
                    Atomic(bridge.Pointer, id);
                    break;
                case ["verify", var id]: await bridge.Verify(id); break;
                default: Console.Error.WriteLine("contract | stage ID | select ID | verify ID"); return 2;
            }
            return 0;
        }
        catch (Exception e) { Console.Error.WriteLine(DeliveryError.Describe(e)); return 1; }
    }

    void Load(string id, Published? published = null)
    {
        var d = Read(id);
        var hosts = Validate(d, id);
        if (published != null)
        {
            var a = published.Artifact;
            Require(published.Schema == 1 && a.Map == d.Maps[a.Locale] && Hash(a.Controls) == catalog.Controls[a.Locale], "hash");
            Atomic(Pointer, id);
        }
        Volatile.Write(ref active, hosts);
        current = id;
    }

    public int CheckUpgrade(IList<string> offers) =>
        defaults["es-ES"].CheckUpgrade(offers, authenticatedUi: true, consumer: null);

    // Resolve only at connection time. An open socket keeps its own immutable host.
    public async Task<AssistanceHost> OpenAsync(bool english, CancellationToken token)
    {
        string locale = english ? "en-US" : "es-ES";
        if (root == null) return defaults[locale];
        // Bound time in the queue as well as network time if Studio is down.
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(token);
        limit.CancelAfter(TimeSpan.FromSeconds(5));
        if (!await gate.WaitAsync(TimeSpan.FromSeconds(5), token))
        {
            warn("Studio no responde. Se conserva la última guía válida.");
            return (Volatile.Read(ref active) ?? defaults)[locale];
        }
        try
        {
            if (shared && active == null && File.Exists(Pointer))
            {
                try { Load(File.ReadAllText(Pointer)); }
                catch (Exception e) { warn(DeliveryError.Describe(e)); }
            }
            if (!shared && File.Exists(Pointer))
            {
                var id = File.ReadAllText(Pointer);
                if (id != current) Load(id);
            }
            if (shared)
            {
                runtime ??= Connect();
                var url = $"/runtime/{catalog.App}/{catalog.Build}/{locale}?controls={catalog.Controls[locale]}";
                using var response = await runtime.GetAsync(url, limit.Token);
                response.EnsureSuccessStatusCode();
                var published = (await response.Content.ReadFromJsonAsync<Published>(Json, limit.Token))!;
                Require(published.Artifact.Locale == locale, "surface");
                if (published.Release != current) Load(published.Release, published);
            }
            return (active ?? defaults)[locale];
        }
        catch (Exception e) when (!token.IsCancellationRequested)
        {
            warn(DeliveryError.Describe(e) + " Se conserva la última guía válida.");
            return (active ?? defaults)[locale];
        }
        finally { gate.Release(); }
    }
}
