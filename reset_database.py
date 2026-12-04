from backend.app import database
database.delete_all_tokens()
print("All QueueFlow tokens deleted successfully!")