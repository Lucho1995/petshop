"""Carrier and payment gateway accounts (encrypted credentials), payment events, shipping engine:
per-store methods, shipping origin, package sizes and per-group selections

Revision ID: 8d1e4b7c2a9f
Revises: 6c2f8e1a9d3b
Create Date: 2026-10-26 10:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = '8d1e4b7c2a9f'
down_revision = '6c2f8e1a9d3b'
branch_labels = None
depends_on = None


def upgrade():
    # Connections are domain-specific: carriers and payment gateways don't share a table
    for table, key_col in (("carrier_accounts", "carrier"), ("payment_gateway_accounts", "gateway")):
        op.create_table(
            table,
            sa.Column('id', sa.String(length=36), nullable=False),
            sa.Column(key_col, sa.String(length=50), nullable=False),
            sa.Column('name', sa.String(length=120), nullable=False),
            sa.Column('environment', sa.String(length=20), nullable=False, server_default='sandbox'),
            sa.Column('store_id', sa.String(length=36), nullable=True),
            sa.Column('settings', sa.JSON(), nullable=True),
            sa.Column('credentials_encrypted', sa.LargeBinary(), nullable=True),
            sa.Column('is_active', sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column('last_check_at', sa.DateTime(timezone=True), nullable=True),
            sa.Column('last_check_ok', sa.Boolean(), nullable=True),
            sa.Column('last_error', sa.String(length=500), nullable=True),
            sa.Column('updated_by', sa.String(length=36), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
            sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(['store_id'], ['stores.id']),
            sa.ForeignKeyConstraint(['updated_by'], ['users.id']),
            sa.PrimaryKeyConstraint('id'),
        )
        with op.batch_alter_table(table, schema=None) as b:
            b.create_index(b.f(f'ix_{table}_{key_col}'), [key_col], unique=False)
            b.create_index(b.f(f'ix_{table}_store_id'), ['store_id'], unique=False)

    op.create_table(
        'payment_events',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('provider', sa.String(length=50), nullable=False),
        sa.Column('event_id', sa.String(length=255), nullable=False),
        sa.Column('external_id', sa.String(length=255), nullable=True),
        sa.Column('status', sa.String(length=30), nullable=True),
        sa.Column('outcome', sa.String(length=50), nullable=True),
        sa.Column('payload', sa.JSON(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('provider', 'event_id', name='uq_payment_events_provider_event'),
    )
    with op.batch_alter_table('payment_events', schema=None) as b:
        b.create_index(b.f('ix_payment_events_external_id'), ['external_id'], unique=False)

    with op.batch_alter_table('payment_methods', schema=None) as b:
        b.add_column(sa.Column('account_id', sa.String(length=36), nullable=True))
        b.create_index(b.f('ix_payment_methods_account_id'), ['account_id'], unique=False)
        b.create_foreign_key('fk_payment_methods_account', 'payment_gateway_accounts', ['account_id'], ['id'])

    with op.batch_alter_table('shipping_methods', schema=None) as b:
        b.add_column(sa.Column('provider', sa.String(length=50), nullable=False, server_default='flat_rate'))
        b.add_column(sa.Column('account_id', sa.String(length=36), nullable=True))
        b.add_column(sa.Column('delivery_type', sa.String(length=10), nullable=False, server_default='home'))
        b.add_column(sa.Column('service_code', sa.String(length=50), nullable=True))
        b.add_column(sa.Column('markup_percent', sa.Numeric(5, 2), nullable=False, server_default='0'))
        b.add_column(sa.Column('markup_fixed', sa.Numeric(12, 2), nullable=False, server_default='0'))
        b.add_column(sa.Column('round_to', sa.Integer(), nullable=False, server_default='0'))
        b.add_column(sa.Column('zones_only', sa.Boolean(), nullable=False, server_default=sa.false()))
        b.create_index(b.f('ix_shipping_methods_account_id'), ['account_id'], unique=False)
        b.create_foreign_key('fk_shipping_methods_account', 'carrier_accounts', ['account_id'], ['id'])
    # Existing carrier methods keep their price: without a connection they quote the estimate (base_cost)
    op.execute("UPDATE shipping_methods SET provider = carrier WHERE carrier IN ('andreani', 'correo_argentino', 'oca')")

    op.create_table(
        'store_shipping_methods',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('store_id', sa.String(length=36), nullable=False),
        sa.Column('shipping_method_id', sa.String(length=36), nullable=False),
        sa.Column('account_id', sa.String(length=36), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['store_id'], ['stores.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['shipping_method_id'], ['shipping_methods.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['account_id'], ['carrier_accounts.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('store_id', 'shipping_method_id', name='uq_store_shipping_method'),
    )
    with op.batch_alter_table('store_shipping_methods', schema=None) as b:
        b.create_index(b.f('ix_store_shipping_methods_store_id'), ['store_id'], unique=False)

    with op.batch_alter_table('checkouts', schema=None) as b:
        b.add_column(sa.Column('shipping_selections', sa.JSON(), nullable=True))

    with op.batch_alter_table('orders', schema=None) as b:
        b.add_column(sa.Column('payment_method_id', sa.String(length=36), nullable=True))
        b.add_column(sa.Column('surcharge_amount', sa.Numeric(12, 2), nullable=True, server_default='0'))
        b.add_column(sa.Column('shipping_breakdown', sa.JSON(), nullable=True))
        b.create_foreign_key('fk_orders_payment_method', 'payment_methods', ['payment_method_id'], ['id'])

    with op.batch_alter_table('stores', schema=None) as b:
        b.add_column(sa.Column('postal_code', sa.String(length=10), nullable=True))
        b.add_column(sa.Column('province', sa.String(length=100), nullable=True))
        b.add_column(sa.Column('city', sa.String(length=100), nullable=True))

    with op.batch_alter_table('products', schema=None) as b:
        b.add_column(sa.Column('length_cm', sa.Float(), nullable=True))
        b.add_column(sa.Column('width_cm', sa.Float(), nullable=True))
        b.add_column(sa.Column('height_cm', sa.Float(), nullable=True))


def downgrade():
    with op.batch_alter_table('products', schema=None) as b:
        for col in ('height_cm', 'width_cm', 'length_cm'):
            b.drop_column(col)
    with op.batch_alter_table('stores', schema=None) as b:
        for col in ('city', 'province', 'postal_code'):
            b.drop_column(col)
    with op.batch_alter_table('orders', schema=None) as b:
        b.drop_constraint('fk_orders_payment_method', type_='foreignkey')
        for col in ('shipping_breakdown', 'surcharge_amount', 'payment_method_id'):
            b.drop_column(col)
    with op.batch_alter_table('checkouts', schema=None) as b:
        b.drop_column('shipping_selections')
    op.drop_table('store_shipping_methods')
    with op.batch_alter_table('shipping_methods', schema=None) as b:
        b.drop_constraint('fk_shipping_methods_account', type_='foreignkey')
        b.drop_index(b.f('ix_shipping_methods_account_id'))
        for col in ('zones_only', 'round_to', 'markup_fixed', 'markup_percent', 'service_code', 'delivery_type', 'account_id', 'provider'):
            b.drop_column(col)
    with op.batch_alter_table('payment_methods', schema=None) as b:
        b.drop_constraint('fk_payment_methods_account', type_='foreignkey')
        b.drop_index(b.f('ix_payment_methods_account_id'))
        b.drop_column('account_id')
    op.drop_table('payment_events')
    op.drop_table('payment_gateway_accounts')
    op.drop_table('carrier_accounts')
