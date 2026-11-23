import os
from flask import Flask
from config import Config
from app.extensions import db, migrate, login_manager, csrf

def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Ensure upload directory exists
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
    os.makedirs(os.path.join(app.root_path, '..', 'instance'), exist_ok=True)

    # Import models so tables and the Flask-Login user_loader get registered
    from app.models import portfolio  # noqa: F401

    # Initialize extensions
    db.init_app(app)
    migrate.init_app(app, db)
    login_manager.init_app(app)
    csrf.init_app(app)

    # Register blueprints if present
    # from app.routes.public import public_bp
    # from app.routes.admin import admin_bp
    # app.register_blueprint(public_bp)
    # app.register_blueprint(admin_bp, url_prefix='/admin')

    return app
