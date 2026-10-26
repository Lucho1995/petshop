"""Promotions engine: promotion kinds/scope/limits, personal & public coupons,
redemptions, and the applied discount breakdown on checkouts and orders

Revision ID: 9b4c2e7d1a6f
Revises: 7d3e9a1f5b2c
Create Date: 2026-10-20 12:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = '9b4c2e7d1a6f'
down_revision = '7d3e9a1f5b2c'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('promotions', schema=None) as b:
        b.add_column(sa.Column('buy_quantity', sa.Integer(), nullable=True))
        b.add_column(sa.Column('pay_quantity', sa.Integer(), nullable=True))
        b.add_column(sa.Column('tiers', sa.JSON(), nullable=True))
        b.add_column(sa.Column('same_product_only', sa.Boolean(), nullable=False, server_default=sa.false()))
        b.add_column(sa.Column('applies_to', sa.String(length=20), nullable=False, server_default='all'))
        b.add_column(sa.Column('target_ids', sa.JSON(), nullable=True))
        b.add_column(sa.Column('min_quantity', sa.Integer(), nullable=False, server_default='0'))
        b.add_column(sa.Column('first_purchase_only', sa.Boolean(), nullable=False, server_default=sa.false()))
        b.add_column(sa.Column('requires_coupon', sa.Boolean(), nullable=False, server_default=sa.false()))
        b.add_column(sa.Column('stackable', sa.Boolean(), nullable=False, server_default=sa.false()))
        b.add_column(sa.Column('priority', sa.Integer(), nullable=False, server_default='0'))
        b.add_column(sa.Column('usage_limit', sa.Integer(), nullable=False, server_default='0'))
        b.add_column(sa.Column('per_user_limit', sa.Integer(), nullable=False, server_default='0'))

    # Promotions that already had coupons were coupon-only
    op.execute(
        "UPDATE promotions SET requires_coupon = TRUE "
        "WHERE id IN (SELECT DISTINCT promotion_id FROM coupons)"
    )

    with op.batch_alter_table('coupons', schema=None) as b:
        b.add_column(sa.Column('per_user_limit', sa.Integer(), nullable=False, server_default='1'))
        b.add_column(sa.Column('is_public', sa.Boolean(), nullable=False, server_default=sa.false()))
        b.add_column(sa.Column('user_id', sa.String(length=36), nullable=True))
        b.add_column(sa.Column('expires_at', sa.DateTime(timezone=True), nullable=True))
        b.create_index('ix_coupons_user_id', ['user_id'])
        b.create_foreign_key('fk_coupons_user_id_users', 'users', ['user_id'], ['id'])

    op.create_table(
        'promotion_redemptions',
        sa.Column('promotion_id', sa.String(length=36), nullable=False),
        sa.Column('coupon_id', sa.String(length=36), nullable=True),
        sa.Column('user_id', sa.String(length=36), nullable=False),
        sa.Column('order_id', sa.String(length=36), nullable=False),
        sa.Column('amount', sa.Numeric(12, 2), nullable=False),
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.ForeignKeyConstraint(['promotion_id'], ['promotions.id']),
        sa.ForeignKeyConstraint(['coupon_id'], ['coupons.id']),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.ForeignKeyConstraint(['order_id'], ['orders.id']),
    )
    for col in ('promotion_id', 'coupon_id', 'user_id', 'order_id'):
        op.create_index(f'ix_promotion_redemptions_{col}', 'promotion_redemptions', [col])

    with op.batch_alter_table('checkouts', schema=None) as b:
        b.add_column(sa.Column('applied_promotions', sa.JSON(), nullable=True))
    with op.batch_alter_table('orders', schema=None) as b:
        b.add_column(sa.Column('applied_promotions', sa.JSON(), nullable=True))


def downgrade():
    with op.batch_alter_table('orders', schema=None) as b:
        b.drop_column('applied_promotions')
    with op.batch_alter_table('checkouts', schema=None) as b:
        b.drop_column('applied_promotions')

    for col in ('promotion_id', 'coupon_id', 'user_id', 'order_id'):
        op.drop_index(f'ix_promotion_redemptions_{col}', table_name='promotion_redemptions')
    op.drop_table('promotion_redemptions')

    with op.batch_alter_table('coupons', schema=None) as b:
        b.drop_constraint('fk_coupons_user_id_users', type_='foreignkey')
        b.drop_index('ix_coupons_user_id')
        for col in ('expires_at', 'user_id', 'is_public', 'per_user_limit'):
            b.drop_column(col)

    with op.batch_alter_table('promotions', schema=None) as b:
        for col in (
            'per_user_limit', 'usage_limit', 'priority', 'stackable', 'requires_coupon',
            'first_purchase_only', 'min_quantity', 'target_ids', 'applies_to',
            'same_product_only', 'tiers', 'pay_quantity', 'buy_quantity',
        ):
            b.drop_column(col)
