using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.TimeTracking;

namespace TaskFlow.Api.Features.Reports;

public sealed class TimeReportQuery : ReportQuery
{
    /// <summary><c>project</c> (default), <c>user</c>, <c>task</c> or <c>day</c>.</summary>
    [RegularExpression("^(?i)(project|user|task|day)$")] public string? GroupBy { get; set; }
    public bool? IsBillable { get; set; }
}
