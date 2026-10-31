
from flask import Blueprint, render_template

# Create Dashboard Blueprint
dashboard_bp = Blueprint("dashboard", __name__)


# Dashboard Home Page
@dashboard_bp.route("/")
def dashboard():

    return render_template("dashboard.html")
