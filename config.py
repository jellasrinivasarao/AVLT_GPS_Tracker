
import os

class Config:

    # Flask configuration
    SECRET_KEY = os.environ.get(
        "SECRET_KEY",
        "avlt-gps-tracker-secret"
    )

    DEBUG = True

    #version check
    version = "1.0.0"

    # MySQL database configuration
    # MYSQL_HOST = "192.168.10.14"
    # MYSQL_PORT = 3306
    # MYSQL_USER = "achala"
    # MYSQL_PASSWORD = "Ach@L@123%"
    # MYSQL_DATABASE = "AVLT"

    # MySQL database configuration
    MYSQL_HOST = "192.168.39.19"
    MYSQL_PORT = 3306
    MYSQL_USER = "gps"
    MYSQL_PASSWORD = "Gps@12345#2026"
    MYSQL_DATABASE = "AVLT"

    

    # GPS refresh interval (30 seconds)
    GPS_REFRESH_INTERVAL = 30000

    # LocationIQ Configuration
    LOCATIONIQ_API_KEY = "pk.09346edbab9fd5f1c57c687956a6a202"
    LOCATIONIQ_API_URL = "https://us1.locationiq.com/v1/reverse"
    LOCATIONIQ_FORMAT = "json"
    LOCATIONIQ_ADDRESS_DETAILS = 1
    LOCATIONIQ_LANGUAGE = "en"
    LOCATIONIQ_ZOOM = 18

    # OpenStreetMap Configuration
    OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png"

    OSM_ATTRIBUTION = (
        '&copy; <a href="https://www.openstreetmap.org/copyright">'
        'OpenStreetMap</a> contributors'
    )

    # Leaflet Configuration
    LEAFLET_CSS_URL = (
        "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
    )

    LEAFLET_JS_URL = (
        "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
    )