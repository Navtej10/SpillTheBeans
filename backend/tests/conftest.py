import os
import tempfile

os.environ["MOCK_LLM"] = "1"
os.environ["DB_PATH"] = os.path.join(tempfile.mkdtemp(), "test.db")
