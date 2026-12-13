using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Deliverables;

public enum DeliverableStatus { Draft, InReview, ChangesRequested, Approved, Archived }
