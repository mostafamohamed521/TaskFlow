namespace TaskFlow.Api.Domain;

public sealed class DomainRuleViolationException(string message) : Exception(message);
