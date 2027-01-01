using Microsoft.AspNetCore.StaticFiles;

if (args.Length != 0) return await StudioBridge.RunAsync(args);
var app = WebApplication.CreateBuilder(new WebApplicationOptions { ContentRootPath = AppContext.BaseDirectory }).Build();
LiveDemo.Map(app, textOnly: true);
var types = new FileExtensionContentTypeProvider();
types.Mappings[".type-symbols"] = "application/octet-stream";
app.UseStaticFiles(new StaticFileOptions { ContentTypeProvider = types });
await app.RunAsync();
return 0;
