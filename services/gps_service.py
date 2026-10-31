from database.db_connection import get_connection


def execute_procedure(procedure_name, parameters=None):

    connection = None
    cursor = None

    result_sets = []

    try:

        connection = get_connection()

        cursor = connection.cursor(dictionary=True)

        if parameters is None:
            parameters = ()

        cursor.callproc(procedure_name, parameters)

        for result in cursor.stored_results():

            rows = result.fetchall()

            result_sets.append(rows)

        return result_sets

    except Exception as error:

        print(
            f"Stored Procedure Error ({procedure_name}):",
            error
        )

        raise

    finally:

        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()


def get_dashboard_counts():

    result_sets = execute_procedure(
        "get_countAvltData_108"
    )

    total = 0
    greater_than_3 = 0
    less_than_3 = 0

    if len(result_sets) > 0 and result_sets[0]:

        total = result_sets[0][0].get("Total", 0)

    if len(result_sets) > 1 and result_sets[1]:

        greater_than_3 = result_sets[1][0].get(
            "vehiclegreaterthan3", 0
        )

    if len(result_sets) > 2 and result_sets[2]:

        less_than_3 = result_sets[2][0].get(
            "vehiclelessthan3", 0
        )

    return {
        "total": total,
        "greater_than_3": greater_than_3,
        "less_than_3": less_than_3
    }


def get_all_vehicles():

    result_sets = execute_procedure(
        "get_totalvehicle_108"
    )

    if result_sets:
        return result_sets[0]

    return []


def get_vehicle_details(vehicle_number):

    result_sets = execute_procedure(
        "get_vehicledetails_108",
        (vehicle_number,)
    )

    if result_sets and result_sets[0]:

        return result_sets[0][0]

    return None

    # ==========================================================
# REPORT: TOTAL VEHICLES
# ==========================================================

def get_all_vehicles():

    result_sets = execute_procedure("get_totalvehicle_108")

    return result_sets[0] if result_sets else []


# ==========================================================
# REPORT: CONTINUOUS VEHICLES
# ==========================================================

def get_continuous_vehicles():

    result_sets = execute_procedure("get_vehiclelessthan3_108")

    return result_sets[0] if result_sets else []


# ==========================================================
# REPORT: INTERMITTENT VEHICLES
# ==========================================================

def get_intermittent_vehicles():

    result_sets = execute_procedure("get_vehiclegreaterthan3_108")

    return result_sets[0] if result_sets else []