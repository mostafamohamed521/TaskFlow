using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;

namespace TaskFlow.Api.Features.Notifications;

public sealed class UpdateNotificationPreferencesRequest
{
    [Required] public bool? NotifyTaskAssigned { get; set; }
    [Required] public bool? NotifyTaskComments { get; set; }
    [Required] public bool? NotifyInvitations { get; set; }
    [Required] public bool? NotifyDeliverables { get; set; }
    [Required] public bool? NotifyProjectMembership { get; set; }
}
