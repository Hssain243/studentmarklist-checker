import unittest
from unittest.mock import patch

from app import app
from student_assistant import AssistantServiceError


class StudentPerformanceApiTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_dashboard_returns_summary_and_subject_averages(self):
        response = self.client.get("/api/dashboard")
        data = response.get_json()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(data["total_students"], 50)
        self.assertEqual(
            [item["subject"] for item in data["subject_averages"]],
            ["Python", "Java", "DBMS", "AI"],
        )
        self.assertGreaterEqual(data["highest_marks"], data["average_marks"])
        self.assertLessEqual(data["lowest_marks"], data["average_marks"])

    def test_student_search_subject_filter_and_sort_use_csv_records(self):
        response = self.client.get(
            "/api/students?search=STU001&subject=Python&sort=desc"
        )
        data = response.get_json()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(data["students"]), 1)
        self.assertEqual(
            data["students"][0],
            {
                "student_id": "STU001",
                "student_name": "Anu",
                "subject": "Python",
                "marks": 54.0,
                "grade": "E",
                "status": "At risk",
            },
        )

    def test_invalid_student_filters_return_a_client_error(self):
        response = self.client.get("/api/students?subject=Unknown")
        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.get_json())

    def test_chat_validates_input_and_surfaces_local_model_failure(self):
        empty_response = self.client.post("/api/chat", json={"question": " "})
        self.assertEqual(empty_response.status_code, 400)

        assistant = app.config["student_assistant"]
        with patch.object(
            assistant,
            "answer_question",
            side_effect=AssistantServiceError("Ollama could not answer this question."),
        ):
            error_response = self.client.post(
                "/api/chat", json={"question": "Who scored highest?"}
            )
        self.assertEqual(error_response.status_code, 503)
        self.assertIn("Ollama", error_response.get_json()["error"])


if __name__ == "__main__":
    unittest.main()
