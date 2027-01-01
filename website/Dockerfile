FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS site
WORKDIR /app
COPY out/site/ ./
# The server derives each ETag from the file date and size. Release archives use a fixed 1970 date, so a changed
# file of equal size would keep its ETag and browsers would mix two releases. Stamp every new build instead.
RUN find wwwroot -type f -exec touch {} +

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=site /app/ ./
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet","Server.dll"]
