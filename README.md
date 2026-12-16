# Classwise Student Performance Assistant

A local academic dashboard and AI chatbot for exploring `student_marks.csv`. The API reads the CSV, builds summary statistics and student records from its columns, and answers chat questions with the existing Ollama + LangChain retrieval flow (Nomic embeddings, cosine similarity, and the top five matching records).

## Run locally

1. Install Python 3.10+ and [Ollama](https://ollama.com/).
2. From this project folder, install the Python packages:

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```

3. Make sure Ollama is running and download both models:

   ```bash
   ollama pull nomic-embed-text
   ollama pull llama3.2
   ```

4. Start the dashboard:

   ```bash
   python app.py
   ```

5. Open <http://127.0.0.1:5000>.

The dashboard and records page work independently of Ollama. Chat requests show an actionable error if Ollama or either model is unavailable. The original terminal chatbot is also available with `python studentmarklist.py`.

## Data and privacy

The app loads the CSV beside `app.py`. Subject columns are identified as columns other than `Student_ID`, `Student_Name`, and `Attendance_Percentage`. The table only returns student ID, name, subject, marks, grade, and performance status; attendance is not displayed. Grades and status labels are presentation bands, not official institutional grading rules.

The Flask server binds to `127.0.0.1` and has no authentication. Keep it on a trusted local machine; do not expose it to a public or shared network without adding appropriate access controls. Chat uses the local Ollama service and does not send records to a hosted AI API.
