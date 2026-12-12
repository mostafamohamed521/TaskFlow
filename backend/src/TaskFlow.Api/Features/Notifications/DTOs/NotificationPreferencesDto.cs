using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;

namespace TaskFlow.Api.Features.Notifications;

public sealed record NotificationPreferencesDto(
    bool NotifyTaskAssigned, bool NotifyTaskComments, bool NotifyInvitations, bool NotifyDeliverables, bool NotifyProjectMembership);
