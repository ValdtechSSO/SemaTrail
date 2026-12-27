namespace SemaTrail.Contracts.Runtime;

/// <summary>Qué admite cada modo. Cliente y servidor aplican la misma regla; ninguno puede ampliarla, solo denegar más.</summary>
public static class ModePolicy
{
    /// <summary>Comandos que cambian la interfaz o la aplicación.</summary>
    public static bool IsOperational(string action) =>
        action is CommandNames.Navigate or CommandNames.Activate or CommandNames.FillField or CommandNames.InvokeAction;

    /// <summary>Devuelve el motivo de la denegación, o <see langword="null"/> si se permite.</summary>
    public static ErrorCode? Evaluate(AssistanceMode mode, string action, ActionImpact impact) =>
        !IsOperational(action) ? null
        : mode != AssistanceMode.Demonstration ? ErrorCode.UnsupportedMode
        : impact is ActionImpact.Sensitive ? ErrorCode.NotAuthorized
        : null;
}
