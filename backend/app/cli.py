import click
from flask import Flask

from app.extensions import db


def register_cli(app: Flask) -> None:
    @app.cli.command("create-admin")
    @click.option("--email", prompt=True, help="Admin email (login).")
    @click.option("--first-name", default="Admin", show_default=True)
    @click.option("--last-name", default="PetShop", show_default=True)
    @click.password_option(help="Prompted (hidden) if omitted.")
    def create_admin(email: str, first_name: str, last_name: str, password: str):
        """Create an admin user, or promote an existing one and reset its password.

        Safe way to bootstrap production (never run seed.py there):
            flask create-admin --email ops@example.com
        """
        from app.auth.models import Role, User

        email = email.strip().lower()
        if len(password) < 10:
            raise click.ClickException("Use a password of at least 10 characters.")

        role = Role.query.filter_by(name="admin").first()
        if not role:
            role = Role(name="admin", description="Administrator")
            db.session.add(role)
            db.session.flush()

        user = User.query.filter_by(email=email).first()
        if user:
            user.role_id = role.id
            user.is_active = True
            action = "promoted to admin"
        else:
            user = User(email=email, first_name=first_name, last_name=last_name, role_id=role.id)
            db.session.add(user)
            action = "created"
        user.set_password(password)
        db.session.commit()
        click.echo(f"Admin {email} {action}.")
