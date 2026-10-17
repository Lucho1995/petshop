"""Add vet appointments (veterinarians, schedules, time off, appointments)

Revision ID: 7d3e9a1f5b2c
Revises: c24385025d18
Create Date: 2026-10-17 10:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '7d3e9a1f5b2c'
down_revision = 'c24385025d18'
branch_labels = None
depends_on = None


def _base_columns():
    return [
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    ]


def upgrade():
    op.create_table(
        'veterinarians',
        sa.Column('first_name', sa.String(length=100), nullable=False),
        sa.Column('last_name', sa.String(length=100), nullable=False),
        sa.Column('license_number', sa.String(length=50), nullable=False),
        sa.Column('specialty', sa.String(length=100), nullable=True),
        sa.Column('bio', sa.Text(), nullable=True),
        sa.Column('photo_url', sa.String(length=500), nullable=True),
        sa.Column('slot_minutes', sa.Integer(), nullable=False),
        sa.Column('is_active', sa.Boolean(), nullable=False),
        *_base_columns(),
        sa.UniqueConstraint('license_number'),
    )

    op.create_table(
        'vet_schedules',
        sa.Column('vet_id', sa.String(length=36), nullable=False),
        sa.Column('weekday', sa.Integer(), nullable=False),
        sa.Column('start_time', sa.Time(), nullable=False),
        sa.Column('end_time', sa.Time(), nullable=False),
        *_base_columns(),
        sa.ForeignKeyConstraint(['vet_id'], ['veterinarians.id']),
        sa.CheckConstraint('weekday BETWEEN 0 AND 6', name='ck_vet_schedule_weekday'),
        sa.CheckConstraint('end_time > start_time', name='ck_vet_schedule_range'),
    )
    op.create_index('ix_vet_schedules_vet_id', 'vet_schedules', ['vet_id'])

    op.create_table(
        'vet_time_off',
        sa.Column('vet_id', sa.String(length=36), nullable=False),
        sa.Column('start_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('end_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('reason', sa.String(length=200), nullable=True),
        *_base_columns(),
        sa.ForeignKeyConstraint(['vet_id'], ['veterinarians.id']),
        sa.CheckConstraint('end_at > start_at', name='ck_vet_time_off_range'),
    )
    op.create_index('ix_vet_time_off_vet_id', 'vet_time_off', ['vet_id'])

    op.create_table(
        'appointments',
        sa.Column('code', sa.String(length=12), nullable=False),
        sa.Column('vet_id', sa.String(length=36), nullable=False),
        sa.Column('user_id', sa.String(length=36), nullable=False),
        sa.Column('start_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('end_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('status', sa.String(length=20), nullable=False),
        sa.Column('owner_name', sa.String(length=200), nullable=False),
        sa.Column('owner_phone', sa.String(length=30), nullable=False),
        sa.Column('owner_email', sa.String(length=255), nullable=False),
        sa.Column('pet_name', sa.String(length=100), nullable=False),
        sa.Column('pet_type', sa.String(length=20), nullable=False),
        sa.Column('pet_breed', sa.String(length=100), nullable=True),
        sa.Column('pet_age_years', sa.Integer(), nullable=True),
        sa.Column('reason', sa.Text(), nullable=True),
        sa.Column('cancelled_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('cancelled_by', sa.String(length=20), nullable=True),
        sa.Column('cancel_reason', sa.String(length=300), nullable=True),
        sa.Column('reminder_sent_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('admin_notes', sa.Text(), nullable=True),
        *_base_columns(),
        sa.ForeignKeyConstraint(['vet_id'], ['veterinarians.id']),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.UniqueConstraint('code'),
        sa.CheckConstraint('end_at > start_at', name='ck_appointment_range'),
    )
    op.create_index('ix_appointments_vet_id', 'appointments', ['vet_id'])
    op.create_index('ix_appointments_user_id', 'appointments', ['user_id'])
    op.create_index('ix_appointments_start_at', 'appointments', ['start_at'])
    # Blocks a slot once taken: one non-cancelled appointment per vet and start time
    op.create_index(
        'uq_appointments_vet_slot_active',
        'appointments',
        ['vet_id', 'start_at'],
        unique=True,
        postgresql_where=sa.text("status <> 'cancelled'"),
        sqlite_where=sa.text("status <> 'cancelled'"),
    )


def downgrade():
    op.drop_index('uq_appointments_vet_slot_active', table_name='appointments')
    op.drop_index('ix_appointments_start_at', table_name='appointments')
    op.drop_index('ix_appointments_user_id', table_name='appointments')
    op.drop_index('ix_appointments_vet_id', table_name='appointments')
    op.drop_table('appointments')
    op.drop_index('ix_vet_time_off_vet_id', table_name='vet_time_off')
    op.drop_table('vet_time_off')
    op.drop_index('ix_vet_schedules_vet_id', table_name='vet_schedules')
    op.drop_table('vet_schedules')
    op.drop_table('veterinarians')
