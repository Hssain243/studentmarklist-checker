from pathlib import Path

from student_assistant import AssistantServiceError, StudentAssistant


def main() -> None:
    assistant = StudentAssistant(Path(__file__).resolve().parent / "student_marks.csv")
    print(f"Student records loaded: {len(assistant.documents)}")
    print("Ask about student performance. Type 'exit' to quit.")

    while True:
        question = input("\nYou: ").strip()
        if question.lower() == "exit":
            print("Chatbot: Goodbye!")
            return
        if not question:
            continue
        try:
            print(f"\nChatbot: {assistant.answer_question(question)}")
        except AssistantServiceError as error:
            print(f"\nChatbot: {error}")


if __name__ == "__main__":
    main()
