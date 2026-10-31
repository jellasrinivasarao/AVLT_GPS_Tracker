
from services.gps_service import get_live_gps_data, get_vehicle_details

print("Testing GPS Service...")

try:
    data = get_live_gps_data()

    print("\nDashboard Counts:")
    print(data["counts"])

    print("\nTotal Vehicles:")
    print(len(data["total_vehicles"]))

    print("\nVehicles Greater Than 3 Minutes:")
    print(len(data["greater_than_3"]))

    print("\nVehicles Less Than 3 Minutes:")
    print(len(data["less_than_3"]))

    print("\nGPS Service Test Successful!")

except Exception as e:
    print("GPS Service Test Failed:", e)
