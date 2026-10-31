
# from flask import Blueprint, jsonify, request

# from services.gps_service import (
#     get_live_gps_data,
#     get_vehicle_details
# )

# gps_api_bp = Blueprint(
#     "gps_api",
#     __name__,
#     url_prefix="/api/gps"
# )


# @gps_api_bp.route("/live", methods=["GET"])
# def live_gps():

#     try:
#         data = get_live_gps_data()

#         return jsonify({
#             "success": True,
#             "data": data
#         })

#     except Exception as e:
#         return jsonify({
#             "success": False,
#             "message": str(e)
#         }), 500


# @gps_api_bp.route("/vehicle/<vehicle_number>", methods=["GET"])
# def vehicle_details(vehicle_number):

#     try:
#         data = get_vehicle_details(vehicle_number)

#         return jsonify({
#             "success": True,
#             "data": data
#         })

#     except Exception as e:
#         return jsonify({
#             "success": False,
#             "message": str(e)
#         }), 500
import requests

from flask import (
    Blueprint,
    jsonify,
    request,
    current_app
)

from services.gps_service import (
    get_dashboard_counts,
    get_all_vehicles,
    get_vehicle_details,
     get_continuous_vehicles,
    get_intermittent_vehicles
)



gps_api_bp = Blueprint(
    "gps_api",
    __name__,
    url_prefix="/api/gps"
)


# @gps_api_bp.route("/live", methods=["GET"])
# def live_vehicles():

#     try:

#         vehicles = get_all_vehicles()

#         counts = get_dashboard_counts()

#         return jsonify({
#             "success": True,
#             "counts": counts,
#             "vehicles": vehicles
#         })

#     except Exception as error:

#         current_app.logger.exception(
#             "Error loading live GPS data"
#         )

#         return jsonify({
#             "success": False,
#             "message": "Unable to load live GPS data"
#         }), 500


# ==========================================================
# LIVE GPS DATA API
# ==========================================================

@gps_api_bp.route("/live", methods=["GET"])
def live_vehicles():

    try:
        # Get dashboard counts
        counts = get_dashboard_counts()

        # Get vehicle records for the live map
        vehicles = get_all_vehicles()

        return jsonify({
            "success": True,
            "counts": counts,
            "vehicles": vehicles
        })

    except Exception as e:

        current_app.logger.exception("Live GPS error")

        return jsonify({
            "success": False,
            "message": str(e)
        }), 500




@gps_api_bp.route(
    "/vehicle/<string:vehicle_number>",
    methods=["GET"]
)
def vehicle_details(vehicle_number):

    try:

        vehicle = get_vehicle_details(
            vehicle_number
        )

        if not vehicle:

            return jsonify({
                "success": False,
                "message": "Vehicle not found"
            }), 404

        return jsonify({
            "success": True,
            "vehicle": vehicle
        })

    except Exception:

        current_app.logger.exception(
            "Error loading vehicle details"
        )

        return jsonify({
            "success": False,
            "message": "Unable to load vehicle details"
        }), 500


@gps_api_bp.route(
    "/reverse-geocode",
    methods=["GET"]
)
def reverse_geocode():

    try:

        latitude = request.args.get("lat")
        longitude = request.args.get("lon")

        if latitude is None or longitude is None:

            return jsonify({
                "success": False,
                "message": "Latitude and longitude are required"
            }), 400

        latitude = float(latitude)
        longitude = float(longitude)

        if not (-90 <= latitude <= 90):

            return jsonify({
                "success": False,
                "message": "Invalid latitude"
            }), 400

        if not (-180 <= longitude <= 180):

            return jsonify({
                "success": False,
                "message": "Invalid longitude"
            }), 400

        # Read API key from config.py through Flask configuration
        api_key = current_app.config["LOCATIONIQ_API_KEY"]

        api_url = current_app.config[
            "LOCATIONIQ_API_URL"
        ]

        params = {

            "key": api_key,

            "lat": latitude,

            "lon": longitude,

            "format": current_app.config[
                "LOCATIONIQ_FORMAT"
            ],

            "addressdetails": current_app.config[
                "LOCATIONIQ_ADDRESS_DETAILS"
            ],

            "accept-language": current_app.config[
                "LOCATIONIQ_LANGUAGE"
            ],

            "zoom": current_app.config[
                "LOCATIONIQ_ZOOM"
            ]
        }

        response = requests.get(
            api_url,
            params=params,
            timeout=10
        )

        response.raise_for_status()

        data = response.json()

        return jsonify({
            "success": True,
            "address": data.get(
                "display_name",
                "Address not available"
            )
        })

    except ValueError:

        return jsonify({
            "success": False,
            "message": "Invalid latitude or longitude"
        }), 400

    except requests.RequestException:

        current_app.logger.exception(
            "LocationIQ reverse geocoding failed"
        )

        return jsonify({
            "success": False,
            "message": "Unable to retrieve address"
        }), 502

    except Exception:

        current_app.logger.exception(
            "Reverse geocoding error"
        )

        return jsonify({
            "success": False,
            "message": "Address lookup failed"
        }), 500

# ==========================================================
# TOTAL VEHICLES REPORT
# ==========================================================

@gps_api_bp.route("/report/total", methods=["GET"])
def total_gps_report():

    try:
        records = get_all_vehicles()

        return jsonify({
            "success": True,
            "title": "Total GPS Records",
            "total_records": len(records),
            "records": records
        })

    except Exception as e:
        current_app.logger.exception("Total GPS report error")

        return jsonify({
            "success": False,
            "message": str(e),
            "records": []
        }), 500


# ==========================================================
# CONTINUOUS VEHICLES REPORT
# ==========================================================

@gps_api_bp.route("/report/continuous", methods=["GET"])
def continuous_gps_report():

    try:
        records = get_continuous_vehicles()

        return jsonify({
            "success": True,
            "title": "Continuous Data",
            "total_records": len(records),
            "records": records
        })

    except Exception as e:
        current_app.logger.exception("Continuous GPS report error")

        return jsonify({
            "success": False,
            "message": str(e),
            "records": []
        }), 500


# ==========================================================
# INTERMITTENT VEHICLES REPORT
# ==========================================================

@gps_api_bp.route("/report/intermittent", methods=["GET"])
def intermittent_gps_report():

    try:
        records = get_intermittent_vehicles()

        return jsonify({
            "success": True,
            "title": "Intermittent Data",
            "total_records": len(records),
            "records": records
        })

    except Exception as e:
        current_app.logger.exception("Intermittent GPS report error")

        return jsonify({
            "success": False,
            "message": str(e),
            "records": []
        }), 500