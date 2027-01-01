using System.Diagnostics;
using System.Net;
using Microsoft.Extensions.Logging;
using System.Net.WebSockets;
using InteractiveAssistance.Host;
using InteractiveAssistance.Transport;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;

public static class LiveDemo
{
    public static void Map(WebApplication app, bool textOnly = false)
    {
        var catalog = new StudioBridge(message => app.Logger.LogWarning("{GuideError}", message));
        var slots = new SemaphoreSlim(64);
        app.UseWebSockets();
        app.Use(async (http, next) =>
        {
            if (http.Request.Path.StartsWithSegments("/live"))
            {
                var h = http.Response.Headers;
                h["Permissions-Policy"] = "microphone=(self), camera=(), geolocation=()";
                h.ContentSecurityPolicy = "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; " +
                    "script-src 'self' blob: 'wasm-unsafe-eval'; form-action 'none'; img-src 'self' data:; " +
                    "style-src 'self' 'unsafe-inline'; connect-src 'self' wss://sematrail.com";
            }
            await next();
        });
        var index = Path.Combine(app.Environment.WebRootPath, "live", "index.html");
        app.MapGet("/live/", (HttpRequest request) =>
        {
            // The published file date is 1970. Without this header browsers reuse an old page with new styles.
            request.HttpContext.Response.Headers.CacheControl = "no-cache";
            return request.Path.Value!.EndsWith('/')
                ? textOnly
                    ? Results.Content(File.ReadAllText(index).Replace("<html ", $"<html data-app='{catalog.AppId}' data-text-only "), "text/html; charset=utf-8")
                    : Results.File(index, "text/html; charset=utf-8")
                : Results.LocalRedirect("/live/" + request.QueryString);
        });

        app.Map("/live/assistance", async (HttpContext http) =>
        {
            var request = http.Request;
            var origin = request.Headers.Origin;
            var local = IPAddress.TryParse(request.Host.Host, out var address) && IPAddress.IsLoopback(address)
                && http.Connection.RemoteIpAddress is { } remote && IPAddress.IsLoopback(remote)
                && origin == $"{request.Scheme}://{request.Host}";
            if (!http.WebSockets.IsWebSocketRequest || !(local || origin == "https://sematrail.com"))
            {
                http.Response.StatusCode = 403;
                return;
            }
            var refusal = catalog.CheckUpgrade(http.WebSockets.WebSocketRequestedProtocols);
            if (refusal != 0) { http.Response.StatusCode = refusal; return; }
            if (!slots.Wait(0)) { http.Response.StatusCode = 503; return; }
            try
            {
                var host = await catalog.OpenAsync(request.Query["lang"] == "en", http.RequestAborted);
                // Both roles are fictional. There is no business API or persistent identity.
                var capabilities = new HashSet<string>();
                if (request.Query["role"] == "editor") capabilities.Add("write");
                var session = new AuthorizedSession(Guid.NewGuid().ToString("N"), catalog.Tenant, capabilities);
                using var lifetime = CancellationTokenSource.CreateLinkedTokenSource(http.RequestAborted);
                lifetime.CancelAfter(TimeSpan.FromMinutes(30));
                // WebSocket control frames do not enter the SemaTrail message stream.
                using var socket = await http.WebSockets.AcceptWebSocketAsync(new WebSocketAcceptContext
                {
                    KeepAliveInterval = TimeSpan.FromSeconds(25),
                    KeepAliveTimeout = TimeSpan.FromSeconds(20)
                });
                var started = Stopwatch.GetTimestamp();
                try { await host.RunAsync(new WebSocketChannel(socket), session, lifetime.Token); }
                catch (OperationCanceledException) when (lifetime.IsCancellationRequested) { }
                catch (WebSocketException) when (socket.State is WebSocketState.Aborted or WebSocketState.Closed) { }
                finally
                {
                    // Do not log client-provided close descriptions, messages or identities.
                    var elapsed = Stopwatch.GetElapsedTime(started);
                    var cause = socket.CloseStatus.HasValue ? "close-frame"
                        : lifetime.IsCancellationRequested && elapsed >= TimeSpan.FromMinutes(30) ? "session-limit"
                        : http.RequestAborted.IsCancellationRequested ? "request-aborted" : "transport-lost";
                    app.Logger.LogInformation("SemaTrail live socket closed cause={Cause} code={Code} durationMs={DurationMs}",
                        cause, (int?)socket.CloseStatus, (long)elapsed.TotalMilliseconds);
                }
            }
            finally { slots.Release(); }
        });
    }
}
