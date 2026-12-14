from rest_framework.permissions import BasePermission


def get_user_role(user) -> str:
    """
    Normaliza el rol del usuario Django hacia 'COORDINADOR' o 'FUNCIONARIO'.
    Ajusta los atributos según tu modelo de Usuario / Perfil en SGR.
    """
    raw_role = (
        getattr(user, "rol", None)
        or getattr(user, "role", None)
        or getattr(getattr(user, "perfil", None), "rol", None)
        or ""
    )
    normalized = str(raw_role).strip().upper()
    if (
        "COORDINADOR" in normalized
        or "COORDINATOR" in normalized
        or "SUPERVISOR" in normalized
        or "JEFE" in normalized
        or user.groups.filter(name__icontains="coordinador").exists()
    ):
        return "COORDINADOR"
    return "FUNCIONARIO"


def get_user_delegation_id(user):
    """
    Obtiene el ID de la delegación municipal del usuario.
    Ajusta si la delegación vive en user.perfil.delegacion_id.
    """
    delegation_id = getattr(user, "delegacion_id", None)
    if delegation_id is None and hasattr(user, "perfil"):
        delegation_id = getattr(user.perfil, "delegacion_id", None)
    return delegation_id


class IsCoordinator(BasePermission):
    message = (
        "Permiso denegado: esta acción está reservada exclusivamente para "
        "Coordinadores de Delegación."
    )

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and get_user_role(request.user) == "COORDINADOR"
        )


class IsSameDelegation(BasePermission):
    message = (
        "Permiso denegado por delegación: no puedes consultar ni modificar "
        "registros fuera de tu delegación municipal asignada."
    )

    def has_object_permission(self, request, view, obj):
        user_delegation_id = get_user_delegation_id(request.user)
        obj_delegation_id = getattr(obj, "delegacion_id", None)
        if obj_delegation_id is None and hasattr(obj, "compromiso"):
            obj_delegation_id = getattr(obj.compromiso, "delegacion_id", None)

        if user_delegation_id is None or obj_delegation_id is None:
            return False
        return str(user_delegation_id) == str(obj_delegation_id)
