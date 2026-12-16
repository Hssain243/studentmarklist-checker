import pandas as pd

from langchain_ollama import ChatOllama, OllamaEmbeddings
from sklearn.metrics.pairwise import cosine_similarity

df = pd.read_csv("student_marks.csv")

documents = df.astype(str).apply(
lambda row: " | ".join(
f"{col}: {row[col]}" for col in df.columns
),
axis=1
).tolist()

print("Student records loaded:", len(documents))

embeddings_model = OllamaEmbeddings(
model="nomic-embed-text"
)

document_embeddings = embeddings_model.embed_documents(
documents
)

print("Embeddings created successfully!")

llm = ChatOllama(
model="llama3.2",
temperature=0
)

while True:

    question = input("\nYou: ").strip()

    if question.lower() == "exit":
        print("Chatbot: Goodbye!")
        break

    if not question:
        continue

    question_embedding = embeddings_model.embed_query(
    question
    )

    scores = cosine_similarity(
    [question_embedding],
    document_embeddings
    )[0]

    top_indices = scores.argsort()[-5:][::-1]

    context = "\n".join(
    documents[i] for i in top_indices
    )

prompt = f"""
You are a college student performance assistant.

Answer using only the following student records.

Student Records:
{context}

Question:
{question}

Instructions:
- Do not invent marks or student names.
- Give clear and simple answers.
- If the information is unavailable, say so.

Answer:
"""

response = llm.invoke(prompt)

print("\nChatbot:", response.content)
