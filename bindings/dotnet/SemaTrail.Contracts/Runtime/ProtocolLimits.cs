namespace SemaTrail.Contracts.Runtime;

/// <summary>Versión y límites del protocolo SemaTrail. Un mensaje que los supera se rechaza entero.</summary>
public static class ProtocolLimits
{
    /// <summary>Versión de esquema que este ensamblado escribe y acepta.</summary>
    public const string SchemaVersion = SemaTrailJson.Version;
    /// <summary>Tamaño máximo de un mensaje en bytes UTF-8.</summary>
    public const int MaxMessageBytes = SemaTrailJson.MaxMessageBytes;
    /// <summary>Profundidad JSON máxima.</summary>
    public const int MaxDepth = 12;
    /// <summary>Longitud máxima de un identificador.</summary>
    public const int MaxIdLength = 128;
    /// <summary>Longitud máxima de un texto mostrado al usuario.</summary>
    public const int MaxTextLength = 2000;
    /// <summary>Elementos máximos de un snapshot; por encima se marca como parcial.</summary>
    public const int MaxElements = 500;
    /// <summary>Entradas máximas de una lista auxiliar.</summary>
    public const int MaxListItems = 200;
    /// <summary>Tiempo máximo de un comando, en milisegundos.</summary>
    public const int MaxTimeoutMs = 300_000;
    /// <summary>Duración máxima de un efecto visual, en milisegundos.</summary>
    public const int MaxDurationMs = 30_000;

    /// <summary>
    /// Identificador admitido: letras y dígitos ASCII más <c>. - _</c>, sin empezar ni acabar en signo. Excluye de raíz URLs,
    /// selectores CSS y cualquier texto ejecutable.
    /// </summary>
    public static bool IsValidId(string? value)
    {
        if (string.IsNullOrEmpty(value) || value.Length > MaxIdLength) return false;
        if (!char.IsAsciiLetterOrDigit(value[0]) || !char.IsAsciiLetterOrDigit(value[^1])) return false;
        foreach (var c in value)
            if (!char.IsAsciiLetterOrDigit(c) && c is not ('.' or '-' or '_')) return false;
        return true;
    }
}
