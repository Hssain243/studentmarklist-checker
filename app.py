from pathlib import Path

from flask import Flask, current_app, jsonify, request, send_from_directory

from student_assistant import AssistantServiceError, StudentAssistant


BASE_DIR = Path(__file__).resolve().parent
CSV_PATH = BASE_DIR / "student_marks.csv"


def create_app(assistant: StudentAssistant | None = None) -> Flask:
    app = Flask(__name__, static_folder=str(BASE_DIR / "frontend"), static_url_path="/static")
    app.config["student_assistant"] = assistant or StudentAssistant(CSV_PATH)

    @app.get("/")
    def index():
        return send_from_directory(app.static_folder, "index.html")

    @app.get("/api/dashboard")
    def dashboard():
        return jsonify(app.config["student_assistant"].dashboard())

    @app.get("/api/students")
    def students():
        data_assistant = app.config["student_assistant"]
        subject = request.args.get("subject", "").strip()
        sort = request.args.get("sort", "").strip().lower()

        if subject and subject not in data_assistant.subject_columns:
            return jsonify({"error": "Select a valid subject."}), 400
        if sort not in {"", "asc", "desc"}:
            return jsonify({"error": "Sort must be 'asc' or 'desc'."}), 400

        return jsonify({
            "subjects": data_assistant.subject_columns,
            "students": data_assistant.student_records(
                search=request.args.get("search", ""),
                subject=subject,
                sort=sort,
            ),
        })

    @app.post("/api/chat")
    def chat():
        payload = request.get_json(silent=True)
        question = payload.get("question", "").strip() if isinstance(payload, dict) else ""
        if not question:
            return jsonify({"error": "Enter a question to start chatting."}), 400
        if len(question) > 1000:
            return jsonify({"error": "Questions must be 1,000 characters or fewer."}), 400

        try:
            answer = app.config["student_assistant"].answer_question(question)
        except AssistantServiceError as error:
            current_app.logger.warning("Student assistant service is unavailable.")
            return jsonify({"error": str(error)}), 503
        return jsonify({"answer": answer})

    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
