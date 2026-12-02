"""Store quiz results per learner and algorithm.

Revision ID: 20261202_quiz_attempts
Revises: 20261116_content_modules
"""
from alembic import op
import sqlalchemy as sa


revision = '20261202_quiz_attempts'
down_revision = '20261116_content_modules'
branch_labels = None
depends_on = None


def upgrade():
    if 'quiz_attempts' not in sa.inspect(op.get_bind()).get_table_names():
        op.create_table(
            'quiz_attempts',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
            sa.Column('algorithm_id', sa.Integer(), sa.ForeignKey('algorithms.id', ondelete='CASCADE'), nullable=False),
            sa.Column('score', sa.Integer(), nullable=False),
            sa.Column('total_questions', sa.Integer(), nullable=False),
            sa.Column('created_at', sa.DateTime(), nullable=False),
            sa.CheckConstraint('total_questions BETWEEN 1 AND 20', name='ck_quiz_attempt_total'),
            sa.CheckConstraint('score BETWEEN 0 AND total_questions', name='ck_quiz_attempt_score'),
        )
        op.create_index('ix_quiz_attempts_user_id', 'quiz_attempts', ['user_id'])
        op.create_index('ix_quiz_attempts_algorithm_id', 'quiz_attempts', ['algorithm_id'])
        op.create_index(
            'ix_quiz_attempts_user_algorithm_created',
            'quiz_attempts',
            ['user_id', 'algorithm_id', 'created_at'],
        )


def downgrade():
    if 'quiz_attempts' in sa.inspect(op.get_bind()).get_table_names():
        op.drop_index('ix_quiz_attempts_user_algorithm_created', table_name='quiz_attempts')
        op.drop_index('ix_quiz_attempts_algorithm_id', table_name='quiz_attempts')
        op.drop_index('ix_quiz_attempts_user_id', table_name='quiz_attempts')
        op.drop_table('quiz_attempts')
