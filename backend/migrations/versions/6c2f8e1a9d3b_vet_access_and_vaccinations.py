"""Vet panel: link a veterinarian to a user login; pet vaccinations

Revision ID: 6c2f8e1a9d3b
Revises: 4e8a1c9d2b7f
Create Date: 2026-10-25 22:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = '6c2f8e1a9d3b'
down_revision = '4e8a1c9d2b7f'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('veterinarians', schema=None) as b:
        b.add_column(sa.Column('user_id', sa.String(length=36), nullable=True))
        b.create_index(b.f('ix_veterinarians_user_id'), ['user_id'], unique=True)
        b.create_foreign_key('fk_veterinarians_user_id', 'users', ['user_id'], ['id'])

    op.create_table(
        'pet_vaccinations',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('pet_id', sa.String(length=36), nullable=False),
        sa.Column('kind', sa.String(length=30), nullable=False, server_default='vaccine'),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('applied_on', sa.Date(), nullable=False),
        sa.Column('next_due_on', sa.Date(), nullable=True),
        sa.Column('batch', sa.String(length=50), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('veterinarian_id', sa.String(length=36), nullable=False),
        sa.Column('appointment_id', sa.String(length=36), nullable=True),
        sa.Column('recorded_by', sa.String(length=36), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['pet_id'], ['pets.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['veterinarian_id'], ['veterinarians.id']),
        sa.ForeignKeyConstraint(['appointment_id'], ['appointments.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['recorded_by'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('pet_vaccinations', schema=None) as b:
        b.create_index(b.f('ix_pet_vaccinations_pet_id'), ['pet_id'], unique=False)
        b.create_index(b.f('ix_pet_vaccinations_veterinarian_id'), ['veterinarian_id'], unique=False)
        b.create_index(b.f('ix_pet_vaccinations_next_due_on'), ['next_due_on'], unique=False)


def downgrade():
    with op.batch_alter_table('pet_vaccinations', schema=None) as b:
        b.drop_index(b.f('ix_pet_vaccinations_next_due_on'))
        b.drop_index(b.f('ix_pet_vaccinations_veterinarian_id'))
        b.drop_index(b.f('ix_pet_vaccinations_pet_id'))
    op.drop_table('pet_vaccinations')

    with op.batch_alter_table('veterinarians', schema=None) as b:
        b.drop_constraint('fk_veterinarians_user_id', type_='foreignkey')
        b.drop_index(b.f('ix_veterinarians_user_id'))
        b.drop_column('user_id')
