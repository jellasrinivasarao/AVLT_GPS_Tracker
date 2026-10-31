
# from flask import Flask
# from config import Config


# def create_app():

#     app = Flask(__name__)

#     # Load application configuration
#     app.config.from_object(Config)

#     # Register dashboard routes
#     from routes.dashboard import dashboard_bp
#     app.register_blueprint(dashboard_bp)

#     # Register GPS API routes
#     from routes.gps_api import gps_api_bp
#     app.register_blueprint(gps_api_bp)

#     return app


# app = create_app()


# if __name__ == "__main__":
#     app.run(
#         host="127.0.0.1",
#         port=5000,
#         debug=True
#     )
from flask import Flask

from config import Config

from routes.dashboard import dashboard_bp
from routes.gps_api import gps_api_bp


def create_app():

    app = Flask(__name__)

    # Load all settings from config.py
    app.config.from_object(Config)

    # Register Blueprints
    app.register_blueprint(dashboard_bp)

    app.register_blueprint(gps_api_bp)

    return app


app = create_app()


if __name__ == "__main__":

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )