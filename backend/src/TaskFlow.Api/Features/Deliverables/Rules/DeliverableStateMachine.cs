using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Deliverables;

/// <summary>Pure, unit-tested state rules for deliverables and change requests.</summary>
public static class DeliverableStateMachine
{
    public static bool CanUploadVersion(DeliverableStatus s) => s != DeliverableStatus.Archived;

    public static bool CanPublish(DeliverableStatus s) => s != DeliverableStatus.Archived;

    /// <summary>Reviews are accepted only while a published version awaits review.</summary>
    public static bool CanReview(DeliverableStatus s) => s == DeliverableStatus.InReview;

    public static DeliverableStatus AfterReview(ReviewDecision d) =>
        d == ReviewDecision.Approved ? DeliverableStatus.Approved : DeliverableStatus.ChangesRequested;

    public static bool CanArchive(DeliverableStatus s) => s != DeliverableStatus.Archived;

    public static bool CanTransition(ChangeRequestStatus from, ChangeRequestStatus to) => (from, to) switch
    {
        (ChangeRequestStatus.Open, ChangeRequestStatus.InProgress or ChangeRequestStatus.Resolved or ChangeRequestStatus.Rejected) => true,
        (ChangeRequestStatus.InProgress, ChangeRequestStatus.Open or ChangeRequestStatus.Resolved or ChangeRequestStatus.Rejected) => true,
        (ChangeRequestStatus.Resolved or ChangeRequestStatus.Rejected, ChangeRequestStatus.Open) => true,
        _ => false
    };
}
