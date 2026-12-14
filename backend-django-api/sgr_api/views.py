"""
Vistas REST + JWT para la app móvil SGR (Ilustre Municipalidad de La Serena).

IMPORTANTE:
Reemplaza las funciones adaptadoras de modelos (`_get_commitment_model`,
`_get_evidence_model` y los serializers de salida) por tus modelos reales de Django
(ej. `from compromisos.models import Compromiso, Evidencia`).
"""

from django.contrib.auth import get_user_model
from django.contrib.auth.forms import PasswordResetForm
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .permissions import (
    IsCoordinator,
    IsSameDelegation,
    get_user_delegation_id,
    get_user_role,
)
from .serializers import (
    EvidenceRejectSerializer,
    EvidenceUploadSerializer,
    MobileLoginSerializer,
    serialize_user_profile,
)

User = get_user_model()

# ---------------------------------------------------------------------------
# ADAPTA ESTOS IMPORTS A TUS MODELOS REALES EN DJANGO
# ---------------------------------------------------------------------------
# from tu_app.models import Compromiso, Evidencia
Compromiso = None  # <-- Reemplazar por tu modelo Compromiso
Evidencia = None   # <-- Reemplazar por tu modelo Evidencia


def _require_models():
    if Compromiso is None or Evidencia is None:
        raise NotImplementedError(
            "Configura los imports reales de Compromiso y Evidencia en sgr_api/views.py."
        )


def _build_file_url(request, file_field) -> str:
    if not file_field:
        return ""
    try:
        return request.build_absolute_uri(file_field.url)
    except Exception:
        return ""


def _serialize_history_item(request, ev) -> dict:
    archivo_url = _build_file_url(request, getattr(ev, "archivo", None))
    archivo_nombre = getattr(getattr(ev, "archivo", None), "name", "")
    if archivo_nombre:
        archivo_nombre = archivo_nombre.split("/")[-1]
    actor = getattr(ev, "usuario", None) or getattr(ev, "funcionario", None)
    return {
        "id": str(ev.pk),
        "fecha": getattr(ev, "created_at", getattr(ev, "fecha_envio", "")).isoformat()
        if getattr(ev, "created_at", getattr(ev, "fecha_envio", None))
        else "",
        "accion": getattr(ev, "accion", "Evidencia registrada"),
        "usuario_nombre": actor.get_full_name() or actor.username if actor else "Funcionario",
        "rol": get_user_role(actor) if actor else None,
        "descripcion": getattr(ev, "descripcion", "") or getattr(ev, "observacion", ""),
        "avance": float(getattr(ev, "avance", getattr(ev, "cantidad", 0)) or 0),
        "estado": getattr(ev, "estado", "EN_REVISION"),
        "archivo_url": archivo_url,
        "archivo_nombre": archivo_nombre,
    }


def _serialize_commitment(request, comp, include_history=True) -> dict:
    delegation = getattr(comp, "delegacion", None)
    responsible = getattr(comp, "responsable", None)
    history = []
    if include_history and hasattr(comp, "evidencias"):
        history = [
            _serialize_history_item(request, ev)
            for ev in comp.evidencias.all().order_by("-id")
        ]

    due_date = getattr(comp, "fecha_limite", None)
    updated_at = getattr(comp, "updated_at", None) or getattr(comp, "fecha_actualizacion", None)

    return {
        "id": str(comp.pk),
        "codigo": getattr(comp, "codigo", f"SGR-{comp.pk}"),
        "titulo": getattr(comp, "titulo", str(comp)),
        "descripcion": getattr(comp, "descripcion", ""),
        "delegacion_id": str(getattr(comp, "delegacion_id", "")),
        "delegacion_nombre": getattr(delegation, "nombre", str(delegation or "")),
        "responsable_id": str(getattr(comp, "responsable_id", "")),
        "responsable_nombre": (
            responsible.get_full_name() or responsible.username
            if responsible
            else "Sin responsable"
        ),
        "fecha_limite": due_date.isoformat() if due_date else "",
        "avance_actual": float(getattr(comp, "avance_actual", 0) or 0),
        "meta": float(getattr(comp, "meta", 100) or 100),
        "unidad": getattr(comp, "unidad", "unidades"),
        "estado": getattr(comp, "estado", "EN_PROGRESO"),
        "fecha_actualizacion": updated_at.isoformat() if updated_at else "",
        "historial": history,
    }


def _serialize_pending_evidence(request, ev) -> dict:
    comp = ev.compromiso
    user = getattr(ev, "usuario", None) or getattr(ev, "funcionario", None)
    delegation = getattr(comp, "delegacion", None)
    archivo_url = _build_file_url(request, getattr(ev, "archivo", None))
    archivo_nombre = getattr(getattr(ev, "archivo", None), "name", "").split("/")[-1]
    created_at = getattr(ev, "created_at", None) or getattr(ev, "fecha_envio", None)

    return {
        "id": str(ev.pk),
        "compromiso_id": str(comp.pk),
        "compromiso_codigo": getattr(comp, "codigo", f"SGR-{comp.pk}"),
        "compromiso_titulo": getattr(comp, "titulo", str(comp)),
        "delegacion_id": str(getattr(comp, "delegacion_id", "")),
        "delegacion_nombre": getattr(delegation, "nombre", str(delegation or "")),
        "funcionario_id": str(user.pk) if user else "",
        "funcionario_nombre": (
            user.get_full_name() or user.username if user else "Funcionario"
        ),
        "fecha_envio": created_at.isoformat() if created_at else "",
        "avance_reportado": float(getattr(ev, "avance", getattr(ev, "cantidad", 0)) or 0),
        "current_commitment_progress": float(getattr(comp, "avance_actual", 0) or 0),
        "commitment_target_goal": float(getattr(comp, "meta", 100) or 100),
        "unit_label": getattr(comp, "unidad", "unidades"),
        "descripcion": getattr(ev, "descripcion", ""),
        "archivo_url": archivo_url,
        "archivo_nombre": archivo_nombre or "evidencia",
        "estado": getattr(ev, "estado", "PENDIENTE"),
        "observacion": getattr(ev, "observacion", "") or None,
    }


# ===========================================================================
# 1. AUTENTICACIÓN JWT (/api/auth/*)
# ===========================================================================
class MobileLoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = MobileLoginSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]

        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": serialize_user_profile(user),
            },
            status=status.HTTP_200_OK,
        )


class MobileMeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(serialize_user_profile(request.user), status=status.HTTP_200_OK)


class MobileLogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except Exception:
                # Si token_blacklist no está instalado, igualmente cerramos OK
                pass
        return Response({"detail": "Sesión cerrada correctamente."}, status=status.HTTP_200_OK)


class MobilePasswordResetView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        identifier = (
            request.data.get("email")
            or request.data.get("username")
            or request.data.get("identifier")
            or ""
        ).strip()

        email = identifier
        if identifier and "@" not in identifier:
            user = User.objects.filter(username__iexact=identifier).first()
            email = user.email if user else ""

        if email:
            form = PasswordResetForm({"email": email})
            if form.is_valid():
                form.save(request=request)

        # Respuesta genérica para no revelar existencia de cuentas
        return Response(
            {
                "detail": (
                    "Si la cuenta existe en el sistema municipal, recibirás un correo "
                    "con las instrucciones para restablecer tu contraseña."
                )
            },
            status=status.HTTP_200_OK,
        )


# ===========================================================================
# 2. COMPROMISOS Y CARGA DE EVIDENCIAS (/api/compromisos/*)
# ===========================================================================
class CommitmentListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        _require_models()
        delegation_id = get_user_delegation_id(request.user)
        if delegation_id is None:
            return Response(
                {"detail": "Tu usuario no tiene una delegación municipal asignada."},
                status=status.HTTP_403_FORBIDDEN,
            )

        qs = Compromiso.objects.filter(delegacion_id=delegation_id)
        if get_user_role(request.user) != "COORDINADOR":
            qs = qs.filter(responsable=request.user)

        estado = request.query_params.get("estado")
        if estado:
            qs = qs.filter(estado__iexact=estado)

        search = (request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(titulo__icontains=search)
                | Q(codigo__icontains=search)
                | Q(descripcion__icontains=search)
            )

        data = [_serialize_commitment(request, c, include_history=False) for c in qs]
        return Response({"results": data}, status=status.HTTP_200_OK)


class CommitmentDetailView(APIView):
    permission_classes = [IsAuthenticated, IsSameDelegation]

    def get(self, request, commitment_id):
        _require_models()
        comp = get_object_or_404(Compromiso, pk=commitment_id)
        self.check_object_permissions(request, comp)

        if (
            get_user_role(request.user) != "COORDINADOR"
            and str(getattr(comp, "responsable_id", "")) != str(request.user.pk)
        ):
            return Response(
                {"detail": "No tienes permisos para ver un compromiso asignado a otro funcionario."},
                status=status.HTTP_403_FORBIDDEN,
            )

        return Response(_serialize_commitment(request, comp, include_history=True))


class CommitmentSubmitEvidenceView(APIView):
    permission_classes = [IsAuthenticated, IsSameDelegation]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    @transaction.atomic
    def post(self, request, commitment_id):
        _require_models()
        comp = get_object_or_404(Compromiso, pk=commitment_id)
        self.check_object_permissions(request, comp)

        serializer = EvidenceUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        Evidencia.objects.create(
            compromiso=comp,
            usuario=request.user,
            avance=serializer.validated_data["avance"],
            descripcion=serializer.validated_data["descripcion"],
            archivo=serializer.validated_data["archivo"],
            estado="PENDIENTE",
        )

        comp.estado = "EN_REVISION"
        comp.save(update_fields=["estado"])

        return Response(
            {"compromiso": _serialize_commitment(request, comp, include_history=True)},
            status=status.HTTP_201_CREATED,
        )


# ===========================================================================
# 3. REVISIÓN DEL COORDINADOR (/api/evidencias/* y /api/delegacion/resumen/)
# ===========================================================================
class PendingEvidencesListView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def get(self, request):
        _require_models()
        delegation_id = get_user_delegation_id(request.user)
        qs = (
            Evidencia.objects.select_related("compromiso", "usuario")
            .filter(compromiso__delegacion_id=delegation_id, estado="PENDIENTE")
            .order_by("-id")
        )
        return Response({"results": [_serialize_pending_evidence(request, ev) for ev in qs]})


class EvidenceDetailView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator, IsSameDelegation]

    def get(self, request, evidence_id):
        _require_models()
        ev = get_object_or_404(Evidencia.objects.select_related("compromiso", "usuario"), pk=evidence_id)
        self.check_object_permissions(request, ev)
        return Response(_serialize_pending_evidence(request, ev))


class ApproveEvidenceView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator, IsSameDelegation]

    @transaction.atomic
    def post(self, request, evidence_id):
        _require_models()
        ev = get_object_or_404(Evidencia.objects.select_related("compromiso"), pk=evidence_id)
        self.check_object_permissions(request, ev)

        if ev.estado != "PENDIENTE":
            return Response(
                {"detail": "Esta evidencia ya fue revisada anteriormente."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ev.estado = "APROBADO"
        ev.save(update_fields=["estado"])

        comp = ev.compromiso
        comp.avance_actual = min(float(comp.meta), float(comp.avance_actual) + float(ev.avance))
        comp.estado = "CUMPLIDO" if comp.avance_actual >= float(comp.meta) else "EN_PROGRESO"
        comp.save(update_fields=["avance_actual", "estado"])

        return Response(_serialize_pending_evidence(request, ev), status=status.HTTP_200_OK)


class RejectEvidenceView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator, IsSameDelegation]

    @transaction.atomic
    def post(self, request, evidence_id):
        _require_models()
        ev = get_object_or_404(Evidencia.objects.select_related("compromiso"), pk=evidence_id)
        self.check_object_permissions(request, ev)

        serializer = EvidenceRejectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        ev.estado = "RECHAZADO"
        ev.observacion = serializer.validated_data["reason"]
        ev.save(update_fields=["estado", "observacion"])

        comp = ev.compromiso
        comp.estado = "OBSERVADO"
        comp.save(update_fields=["estado"])

        return Response(_serialize_pending_evidence(request, ev), status=status.HTTP_200_OK)


class DelegationSummaryView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def get(self, request):
        _require_models()
        delegation_id = get_user_delegation_id(request.user)
        commitments = list(Compromiso.objects.filter(delegacion_id=delegation_id))
        pending_count = Evidencia.objects.filter(
            compromiso__delegacion_id=delegation_id, estado="PENDIENTE"
        ).count()

        total = len(commitments)
        completed = sum(1 for c in commitments if c.estado in ("CUMPLIDO", "APROBADO"))
        in_progress = sum(1 for c in commitments if c.estado == "EN_PROGRESO")
        in_review = sum(1 for c in commitments if c.estado == "EN_REVISION")
        observed_delayed = sum(
            1 for c in commitments if c.estado in ("OBSERVADO", "RECHAZADO", "ATRASADO")
        )

        ratios = [
            min(1.0, float(c.avance_actual or 0) / max(1.0, float(c.meta or 1)))
            for c in commitments
        ]
        compliance_pct = round((sum(ratios) / len(ratios)) * 100) if ratios else 0

        profile = serialize_user_profile(request.user)
        return Response(
            {
                "delegacion_id": profile["delegacion_id"],
                "delegacion_nombre": profile["delegacion_nombre"],
                "porcentaje_cumplimiento": compliance_pct,
                "total": total,
                "cumplidos": completed,
                "en_progreso": in_progress,
                "en_revision": in_review,
                "observados_atrasados": observed_delayed,
                "evidencias_pendientes": pending_count,
                "compromisos": [
                    _serialize_commitment(request, c, include_history=False)
                    for c in commitments
                ],
            },
            status=status.HTTP_200_OK,
        )
