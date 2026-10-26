"""Pets: a profile per animal in a customer's care, linked from appointments

Revision ID: 4e8a1c9d2b7f
Revises: 9b4c2e7d1a6f
Create Date: 2026-10-25 20:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = '4e8a1c9d2b7f'
down_revision = '9b4c2e7d1a6f'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'pets',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('owner_id', sa.String(length=36), nullable=False),
        sa.Column('name', sa.String(length=60), nullable=False),
        sa.Column('species', sa.String(length=20), nullable=False),
        sa.Column('breed', sa.String(length=100), nullable=True),
        sa.Column('sex', sa.String(length=10), nullable=False, server_default='unknown'),
        sa.Column('birth_date', sa.Date(), nullable=True),
        sa.Column('birth_date_estimated', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('weight_kg', sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column('color', sa.String(length=60), nullable=True),
        sa.Column('neutered', sa.Boolean(), nullable=True),
        sa.Column('microchip', sa.String(length=30), nullable=True),
        sa.Column('allergies', sa.Text(), nullable=True),
        sa.Column('conditions', sa.Text(), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('photo_key', sa.String(length=255), nullable=True),
        sa.Column('status', sa.String(length=20), nullable=False, server_default='active'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['owner_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('pets', schema=None) as b:
        b.create_index(b.f('ix_pets_owner_id'), ['owner_id'], unique=False)
        b.create_index(b.f('ix_pets_status'), ['status'], unique=False)

    with op.batch_alter_table('appointments', schema=None) as b:
        b.add_column(sa.Column('pet_id', sa.String(length=36), nullable=True))
        b.create_index(b.f('ix_appointments_pet_id'), ['pet_id'], unique=False)
        b.create_foreign_key('fk_appointments_pet_id', 'pets', ['pet_id'], ['id'], ondelete='SET NULL')


def downgrade():
    with op.batch_alter_table('appointments', schema=None) as b:
        b.drop_constraint('fk_appointments_pet_id', type_='foreignkey')
        b.drop_index(b.f('ix_appointments_pet_id'))
        b.drop_column('pet_id')

    with op.batch_alter_table('pets', schema=None) as b:
        b.drop_index(b.f('ix_pets_status'))
        b.drop_index(b.f('ix_pets_owner_id'))
    op.drop_table('pets')
