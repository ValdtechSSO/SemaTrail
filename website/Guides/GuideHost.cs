using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using FunctionalMap;
using InteractiveAssistance.Agent;
using InteractiveAssistance.Host;
using InteractiveAssistance.Transport;
using Microsoft.AspNetCore.Http;

public sealed class GuideHost
{
    readonly GuideDeployment deployment;
    readonly GuidePublication publication;
    readonly AssistanceHost host;
    readonly string origin;

    public GuideHost(GuideDeployment expected, string appOrigin, string folder)
    {
        deployment = expected;
        origin = appOrigin;
        var bytes = File.ReadAllBytes(Path.Combine(folder, "map.json"));
        var map = MapSerializer.Read(Encoding.UTF8.GetString(bytes));
        MapValidator.ThrowIfInvalid(map);
        var controls = File.ReadAllBytes(Path.Combine(folder, "controls.json"));
        var digest = Convert.ToHexStringLower(SHA256.HashData(controls));
        if (map.Build.AppId != expected.AppId ||
            map.Build.AppVersion != expected.AppVersion ||
            map.Controls?.Locale != expected.Locale ||
            map.Controls?.Sha256 != digest || expected.ControlsRevision != digest)
            throw new InvalidDataException("Incompatible guide");

        var revision = Convert.ToHexStringLower(SHA256.HashData(bytes));
        var knowledge = new InMemoryKnowledge(expected.AppId, expected.AppVersion,
            [.. map.Features.Select(f => f.Feature)]);
        var interpreter = new LexicalInterpreter(knowledge);
        var edition = new GuideEdition(expected, revision, knowledge, interpreter)
        {
            Catalog = GuideCatalogCompiler.Compile(map, revision, expected.Locale)
        };
        if (edition.Catalog.Unverified.Count > 0)
            throw new InvalidDataException("Unverified steps");
        publication = new(expected, (_, _) => new(edition));
        var policy = new AllowlistPolicy(new Dictionary<string, HostAction>(),
            new Dictionary<SemaTrail.Contracts.Target, string>(),
            new Dictionary<string, string?>());
        host = new(new ProcedureAgent(), knowledge, interpreter, policy,
            new HostLimits(), TimeProvider.System);
    }

    public async Task ConnectAsync(HttpContext http, AuthorizedSession user,
        CancellationToken revoked)
    {
        if (http.User.Identity?.IsAuthenticated != true ||
            !http.Request.IsHttps || http.Request.Headers.Origin != origin ||
            user.TenantId != deployment.TenantId || user.DemonstrationAllowed ||
            !revoked.CanBeCanceled || revoked.IsCancellationRequested ||
            !http.WebSockets.IsWebSocketRequest ||
            host.CheckUpgrade(http.WebSockets.WebSocketRequestedProtocols, true, null) != 0)
        {
            http.Response.StatusCode = StatusCodes.Status403Forbidden;
            return;
        }
        var surface = new SemaTrailSurface { Publication = publication };
        using var lifetime = CancellationTokenSource.CreateLinkedTokenSource(
            http.RequestAborted, revoked);
        using var socket = await http.WebSockets.AcceptWebSocketAsync();
        await host.RunSurfaceAsync(new WebSocketChannel(socket), user, surface,
            lifetime.Token);
    }
}
