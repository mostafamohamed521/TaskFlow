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

/// <summary>Chart-ready data: <c>labels[i]</c> pairs with <c>series[k].data[i]</c>. Always same length; zero-filled.</summary>
public sealed record ChartDto(IReadOnlyList<string> Labels, IReadOnlyList<ChartSeriesDto> Series);
