
from db_connection import get_db_connection, close_db_connection


def test_connection():

    print("Testing MySQL Database Connection...")

    connection = get_db_connection()

    if connection:

        cursor = connection.cursor()

        cursor.execute("SELECT VERSION()")

        result = cursor.fetchone()

        print("Database connection successful!")
        print("MySQL Version:", result[0])

        cursor.close()
        close_db_connection(connection)

    else:
        print("Database connection failed!")


if __name__ == "__main__":
    test_connection()
