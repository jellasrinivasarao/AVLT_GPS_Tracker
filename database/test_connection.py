
from database.db_connection import get_connection


def test_connection():

    print("Testing MySQL Database Connection...")

    connection = None
    cursor = None

    try:
        connection = get_connection()

        if connection and connection.is_connected():

            cursor = connection.cursor()

            cursor.execute("SELECT VERSION()")

            result = cursor.fetchone()

            print("Database connection successful!")
            print("MySQL Version:", result[0])

        else:
            print("Database connection failed!")

    except Exception as error:
        print("Database Test Error:", error)

    finally:

        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()
            print("Database connection closed.")


if __name__ == "__main__":
    test_connection()
