using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Clients;
using TaskFlow.Api.Features.Deliverables;

namespace TaskFlow.Api.Features.ClientPortal;

public sealed record PortalProjectDetailDto(PortalProjectDto Project, IReadOnlyList<DeliverableSummaryDto> Deliverables);
