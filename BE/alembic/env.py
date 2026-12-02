import os
from pathlib import Path
from alembic import context
from dotenv import load_dotenv
from sqlalchemy import engine_from_config, pool
from Models.Base import Base
from Models.Users import User
from Models.AuthToken import RefreshToken,PasswordResetToken
from Models.Algorithms import Category,Algorithm,CodeSample,Tag,AlgorithmTag,AlgorithmExample,AlgorithmDiagram,VisualizationConfig,HomeBanner
from Models.Interaction import Comment,Rating,Favorite,LearningProgress,QuizAttempt

config=context.config
load_dotenv(Path(__file__).resolve().parents[1]/'.env')
url=os.getenv('DATABASE_URL')
if not url:raise RuntimeError('Chưa có DATABASE_URL trong BE/.env')
config.set_main_option('sqlalchemy.url',url.replace('%','%%'))
target_metadata=Base.metadata

def run_migrations_offline():
    context.configure(url=url,target_metadata=target_metadata,literal_binds=True,dialect_opts={'paramstyle':'named'})
    with context.begin_transaction():context.run_migrations()

def run_migrations_online():
    connectable=engine_from_config(config.get_section(config.config_ini_section,{}),prefix='sqlalchemy.',poolclass=pool.NullPool)
    with connectable.connect() as conn:
        context.configure(connection=conn,target_metadata=target_metadata,render_as_batch=True)
        with context.begin_transaction():context.run_migrations()

if context.is_offline_mode():run_migrations_offline()
else:run_migrations_online()
