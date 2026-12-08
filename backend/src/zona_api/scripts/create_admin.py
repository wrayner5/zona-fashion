from getpass import getpass
import re

from sqlalchemy import select

from zona_api.core.security import hash_password
from zona_api.db.session import SessionLocal
from zona_api.features.auth.models import User, UserRole


def main() -> None:
    print("\n=== Crear primer administrador de ZONA FASHION ===")
    db = SessionLocal()
    try:
        existing_user = db.scalar(select(User.id).limit(1))
        if existing_user is not None:
            print("Ya existen usuarios. Por seguridad, este asistente solo crea el primer usuario.")
            return

        username = input("Nombre de usuario (sin espacios): ").strip().lower()
        if not re.fullmatch(r"[a-z0-9._-]{3,50}", username):
            print("El usuario debe tener 3-50 caracteres: letras minúsculas, números, punto, guion o guion bajo.")
            return

        full_name = input("Nombre completo: ").strip()
        if not full_name or len(full_name) > 120:
            print("Escribe un nombre completo válido (máximo 120 caracteres).")
            return

        password = getpass("Contraseña (mínimo 12 caracteres): ")
        confirmation = getpass("Repite la contraseña: ")
        if len(password) < 12:
            print("La contraseña debe tener al menos 12 caracteres.")
            return
        if password != confirmation:
            print("Las contraseñas no coinciden.")
            return

        admin = User(
            username=username,
            full_name=full_name,
            password_hash=hash_password(password),
            role=UserRole.ADMIN.value,
            is_active=True,
        )
        db.add(admin)
        db.commit()
        print(f"Administrador '{username}' creado correctamente.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
