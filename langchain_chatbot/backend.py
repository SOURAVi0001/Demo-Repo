import os
from dotenv import load_dotenv
from google import genai
from google.genai import types
from typing import TypedDict, Literal, Optional
from langgraph.graph import StateGraph, START, END
from langgraph.checkpoint.memory import MemorySaver

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Load environment variables
load_dotenv()

# Initialize Gemini Client
client = genai.Client()

def call_gemini(prompt: str) -> str:
    response = client.models.generate_content(
        model="gemini-3.5-flash",
        contents=prompt,
    )
    return response.text

# Define LangGraph State
class JokeState(TypedDict):
    topic: str
    joke: str
    explanation: str

# Define nodes
def generate_joke(state: JokeState):
    prompt = f'generate a joke on the topic {state["topic"]}'
    response = call_gemini(prompt)
    return {'joke': response}

def explain_joke(state: JokeState):
    prompt = f'write an explanation for the joke - {state["joke"]}'
    response = call_gemini(prompt)
    return {'explanation': response}

# Define and compile graph
graph = StateGraph(JokeState)
graph.add_node('generate_joke', generate_joke)
graph.add_node('explain_joke', explain_joke)

graph.add_edge(START, 'generate_joke')
graph.add_edge('generate_joke', 'explain_joke')
graph.add_edge('explain_joke', END)

checkpointer = MemorySaver()
workflow = graph.compile(checkpointer=checkpointer)

# Setup FastAPI App
app = FastAPI(title="LangGraph Joke & Explanation API")

# Enable CORS for React Frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class GenerateRequest(BaseModel):
    topic: str
    thread_id: str

@app.post("/api/generate")
async def generate(req: GenerateRequest):
    try:
        config = {"configurable": {"thread_id": req.thread_id}}
        initial_state = {"topic": req.topic}
        
        # Invoke the LangGraph workflow
        result = workflow.invoke(initial_state, config=config)
        
        return {
            "joke": result.get("joke"),
            "explanation": result.get("explanation")
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/history/{thread_id}")
async def get_history(thread_id: str):
    try:
        config = {"configurable": {"thread_id": thread_id}}
        history = []
        
        # Walk through state history to extract previous jokes
        states = list(workflow.get_state_history(config))
        
        # Filter and extract distinct joke checkpoints
        seen_jokes = set()
        for state in states:
            val = state.values
            if val and "joke" in val and "explanation" in val:
                joke = val["joke"]
                if joke not in seen_jokes:
                    seen_jokes.add(joke)
                    history.append({
                        "topic": val.get("topic", ""),
                        "joke": joke,
                        "explanation": val.get("explanation", "")
                    })
        return {"history": history}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
