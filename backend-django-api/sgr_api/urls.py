from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    ApproveEvidenceView,
    CommitmentDetailView,
    CommitmentListView,
    CommitmentSubmitEvidenceView,
    DelegationSummaryView,
    EvidenceDetailView,
    MobileLoginView,
    MobileLogoutView,
    MobileMeView,
    MobilePasswordResetView,
    PendingEvidencesListView,
    RejectEvidenceView,
)

urlpatterns = [
    # Autenticación JWT
    path("auth/login/", MobileLoginView.as_view(), name="sgr_api_login"),
    path("auth/token/refresh/", TokenRefreshView.as_view(), name="sgr_api_token_refresh"),
    path("auth/logout/", MobileLogoutView.as_view(), name="sgr_api_logout"),
    path("auth/me/", MobileMeView.as_view(), name="sgr_api_me"),
    path("auth/password-reset/", MobilePasswordResetView.as_view(), name="sgr_api_password_reset"),

    # Compromisos (Funcionario / Coordinador)
    path("compromisos/", CommitmentListView.as_view(), name="sgr_api_commitments_list"),
    path("compromisos/<str:commitment_id>/", CommitmentDetailView.as_view(), name="sgr_api_commitment_detail"),
    path(
        "compromisos/<str:commitment_id>/evidencias/",
        CommitmentSubmitEvidenceView.as_view(),
        name="sgr_api_commitment_submit_evidence",
    ),

    # Bandeja de Revisión y Resumen (Coordinador de Delegación)
    path("evidencias/pendientes/", PendingEvidencesListView.as_view(), name="sgr_api_pending_evidences"),
    path("evidencias/<str:evidence_id>/", EvidenceDetailView.as_view(), name="sgr_api_evidence_detail"),
    path("evidencias/<str:evidence_id>/aprobar/", ApproveEvidenceView.as_view(), name="sgr_api_evidence_approve"),
    path("evidencias/<str:evidence_id>/rechazar/", RejectEvidenceView.as_view(), name="sgr_api_evidence_reject"),
    path("delegacion/resumen/", DelegationSummaryView.as_view(), name="sgr_api_delegation_summary"),
]
