import os
import re
from django.contrib.auth import authenticate, get_user_model
from django.db.models import Q
from rest_framework import serializers

from .permissions import get_user_delegation_id, get_user_role

User = get_user_model()

MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".pdf"}
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/jpg", "image/png", "application/pdf"}


def normalize_rut(raw: str) -> str:
    return re.sub(r"[^0-9kK]", "", raw or "").upper()


def serialize_user_profile(user) -> dict:
    role = get_user_role(user)
    delegation_id = get_user_delegation_id(user)
    delegation = getattr(user, "delegacion", None) or getattr(
        getattr(user, "perfil", None), "delegacion", None
    )
    delegation_name = (
        getattr(delegation, "nombre", None)
        or getattr(delegation, "name", None)
        or (str(delegation) if delegation else "Ilustre Municipalidad de La Serena")
    )
    rut = (
        getattr(user, "rut", None)
        or getattr(getattr(user, "perfil", None), "rut", None)
        or "No registrado"
    )
    full_name = user.get_full_name().strip() or getattr(user, "nombre_completo", "") or user.username

    return {
        "id": str(user.pk),
        "username": user.username,
        "full_name": full_name,
        "email": user.email or "",
        "rut": str(rut),
        "role": role,
        "role_label": (
            "Coordinador de Delegación"
            if role == "COORDINADOR"
            else "Funcionario / Gestor"
        ),
        "delegacion_id": str(delegation_id or "0"),
        "delegacion_nombre": delegation_name,
    }


class MobileLoginSerializer(serializers.Serializer):
    """
    Acepta `username` o `identifier` (usuario, correo electrónico o RUT) + `password`.
    """

    username = serializers.CharField(required=False, allow_blank=True)
    identifier = serializers.CharField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        raw_identifier = (attrs.get("identifier") or attrs.get("username") or "").strip()
        password = attrs.get("password") or ""

        if not raw_identifier:
            raise serializers.ValidationError(
                {"username": "Ingresa tu usuario, correo electrónico o RUT."}
            )
        if not password:
            raise serializers.ValidationError({"password": "Ingresa tu contraseña."})

        # 1. Intentar autenticación directa con backends configurados en Django
        user = authenticate(
            request=self.context.get("request"),
            username=raw_identifier,
            password=password,
        )

        # 2. Fallback: resolver usuario por username, correo o RUT (si existe campo `rut`)
        if user is None:
            query = Q(username__iexact=raw_identifier) | Q(email__iexact=raw_identifier)
            user_field_names = {f.name for f in User._meta.get_fields()}
            if "rut" in user_field_names:
                clean_rut = normalize_rut(raw_identifier)
                query |= Q(rut__iexact=raw_identifier)
                if clean_rut:
                    query |= Q(rut__iexact=clean_rut)

            candidate = User.objects.filter(query).first()
            if candidate and candidate.check_password(password) and candidate.is_active:
                user = candidate

        if user is None:
            raise serializers.ValidationError(
                {"detail": "Usuario, correo/RUT o contraseña incorrectos."}
            )

        if not user.is_active:
            raise serializers.ValidationError(
                {"detail": "Tu cuenta se encuentra desactivada. Contacta a soporte@laserena.cl."}
            )

        attrs["user"] = user
        return attrs


class EvidenceUploadSerializer(serializers.Serializer):
    avance = serializers.FloatField(min_value=0.01)
    descripcion = serializers.CharField(min_length=5, max_length=2000)
    archivo = serializers.FileField()

    def validate_archivo(self, uploaded_file):
        ext = os.path.splitext(uploaded_file.name)[1].lower()
        content_type = (getattr(uploaded_file, "content_type", "") or "").lower()

        if ext not in ALLOWED_EXTENSIONS and content_type not in ALLOWED_CONTENT_TYPES:
            raise serializers.ValidationError(
                "Formato no permitido. Adjunta únicamente archivos JPG, PNG o PDF."
            )
        if uploaded_file.size > MAX_UPLOAD_SIZE_BYTES:
            raise serializers.ValidationError(
                "El archivo excede el tamaño máximo permitido de 10 MB."
            )
        return uploaded_file


class EvidenceRejectSerializer(serializers.Serializer):
    motivo = serializers.CharField(required=False, allow_blank=True, max_length=1500)
    observacion = serializers.CharField(required=False, allow_blank=True, max_length=1500)

    def validate(self, attrs):
        reason = (attrs.get("motivo") or attrs.get("observacion") or "").strip()
        if len(reason) < 8:
            raise serializers.ValidationError(
                {
                    "motivo": (
                        "Debes indicar un motivo u observación detallada "
                        "(mínimo 8 caracteres) al rechazar la evidencia."
                    )
                }
            )
        attrs["reason"] = reason
        return attrs
