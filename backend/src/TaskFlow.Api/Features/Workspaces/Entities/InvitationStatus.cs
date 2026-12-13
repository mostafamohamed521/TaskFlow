using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;

namespace TaskFlow.Api.Features.Workspaces;

public enum InvitationStatus { Pending = 0, Accepted = 1, Rejected = 2, Revoked = 3, Expired = 4 }
