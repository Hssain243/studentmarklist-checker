from pathlib import Path
from typing import Any

import pandas as pd
from langchain_ollama import ChatOllama, OllamaEmbeddings
from sklearn.metrics.pairwise import cosine_similarity


IDENTIFIER_COLUMNS = {"Student_ID", "Student_Name", "Attendance_Percentage"}
GRADE_BANDS = ((90, "A"), (80, "B"), (70, "C"), (60, "D"), (50, "E"))


class AssistantServiceError(Exception):
    """Raised when the local Ollama service cannot answer a question."""


class StudentAssistant:
    def __init__(self, csv_path: Path | str) -> None:
        self.data = pd.read_csv(csv_path)
        required = {"Student_ID", "Student_Name"}
        missing = required.difference(self.data.columns)
        if missing:
            raise ValueError(f"CSV is missing required columns: {', '.join(sorted(missing))}")

        self.subject_columns = [
            column for column in self.data.columns if column not in IDENTIFIER_COLUMNS
        ]
        if not self.subject_columns:
            raise ValueError("CSV must contain at least one subject marks column.")

        for subject in self.subject_columns:
            self.data[subject] = pd.to_numeric(self.data[subject], errors="coerce")

        self.documents = self.data.astype(str).apply(
            lambda row: " | ".join(f"{column}: {row[column]}" for column in self.data.columns),
            axis=1,
        ).tolist()
        self._embeddings_model: OllamaEmbeddings | None = None
        self._document_embeddings: list[list[float]] | None = None
        self._llm: ChatOllama | None = None

    @property
    def embeddings_model(self) -> OllamaEmbeddings:
        if self._embeddings_model is None:
            self._embeddings_model = OllamaEmbeddings(model="nomic-embed-text")
        return self._embeddings_model

    @property
    def document_embeddings(self) -> list[list[float]]:
        if self._document_embeddings is None:
            self._document_embeddings = self.embeddings_model.embed_documents(self.documents)
        return self._document_embeddings

    @property
    def llm(self) -> ChatOllama:
        if self._llm is None:
            self._llm = ChatOllama(model="llama3.2", temperature=0)
        return self._llm

    @staticmethod
    def _grade(mark: float) -> str:
        for threshold, grade in GRADE_BANDS:
            if mark >= threshold:
                return grade
        return "F"

    @staticmethod
    def _status(mark: float) -> str:
        if mark >= 85:
            return "Excellent"
        if mark >= 70:
            return "On track"
        if mark >= 40:
            return "At risk"
        return "Critical"

    def student_records(
        self, search: str = "", subject: str = "", sort: str = ""
    ) -> list[dict[str, Any]]:
        search = search.strip().casefold()
        records: list[dict[str, Any]] = []
        for _, student in self.data.iterrows():
            student_id = str(student["Student_ID"])
            name = str(student["Student_Name"])
            if search and search not in student_id.casefold() and search not in name.casefold():
                continue
            subjects = [subject] if subject else self.subject_columns
            for subject_name in subjects:
                mark = student[subject_name]
                if pd.isna(mark):
                    continue
                score = float(mark)
                records.append({
                    "student_id": student_id,
                    "student_name": name,
                    "subject": subject_name,
                    "marks": score,
                    "grade": self._grade(score),
                    "status": self._status(score),
                })
        if sort == "asc":
            records.sort(key=lambda record: record["marks"])
        elif sort == "desc":
            records.sort(key=lambda record: record["marks"], reverse=True)
        return records

    def dashboard(self) -> dict[str, Any]:
        scores = self.data[self.subject_columns].stack().dropna()
        subject_averages = [
            {
                "subject": subject,
                "average": round(float(self.data[subject].mean()), 1),
            }
            for subject in self.subject_columns
        ]
        return {
            "total_students": int(self.data["Student_ID"].nunique()),
            "average_marks": round(float(scores.mean()), 1),
            "highest_marks": float(scores.max()),
            "lowest_marks": float(scores.min()),
            "subject_averages": subject_averages,
        }

    def answer_question(self, question: str) -> str:
        try:
            query_embedding = self.embeddings_model.embed_query(question)
            scores = cosine_similarity(
                [query_embedding], self.document_embeddings
            )[0]
            top_indices = scores.argsort()[-5:][::-1]
            context = "\n".join(self.documents[index] for index in top_indices)

            prompt = f"""You are a college student performance assistant.

Answer using only the following student records.

Student Records:
{context}

Question:
{question}

Instructions:
- Do not invent marks or student names.
- Give clear and simple answers.
- If the information is unavailable, say so.

Answer:"""
            response = self.llm.invoke(prompt)
            return str(response.content)
        except Exception as error:
            raise AssistantServiceError(
                "Ollama could not answer this question. Check that Ollama is running "
                "and that the nomic-embed-text and llama3.2 models are available."
            ) from error
